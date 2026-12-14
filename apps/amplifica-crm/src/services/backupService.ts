import cron from 'node-cron';
import { execFile, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

// Destino local (disco do container, efêmero sem volume persistente).
// BACKUP_DIR pode apontar para um volume montado. Upload para storage externo
// (S3/R2/Supabase Storage) é o próximo passo e exige credencial do dono:
// plugar aqui, após o rename do arquivo final, sem SDK novo até lá.
const BACKUP_DIR = process.env.BACKUP_DIR
  ? path.resolve(process.env.BACKUP_DIR)
  : path.join(process.cwd(), 'backups');

const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
// Nunca apaga os backups mais recentes, mesmo vencidos: se o cron ficar
// parado por dias, a retenção não pode zerar o histórico ao voltar.
const MIN_KEEP = 7;

let running = false;

function redact(text: string, secrets: string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret) out = out.split(secret).join('[redacted]');
  }
  return out.trim();
}

/**
 * Converte DATABASE_URL em variáveis PG* para o pg_dump.
 * Assim a senha não aparece em linha de comando (visível em `ps`) nem em log.
 */
function pgEnvFromDatabaseUrl(dbUrl: string): Record<string, string> | null {
  let url: URL;
  try {
    url = new URL(dbUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    return null;
  }
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!url.hostname || !database) return null;

  const env: Record<string, string> = {
    PGHOST: url.hostname,
    PGPORT: url.port || '5432',
    PGDATABASE: database,
  };
  if (url.username) env.PGUSER = decodeURIComponent(url.username);
  if (url.password) env.PGPASSWORD = decodeURIComponent(url.password);
  const sslmode = url.searchParams.get('sslmode');
  if (sslmode) env.PGSSLMODE = sslmode;
  // Parâmetros comuns de pooler (ex.: pgbouncer=true) não são do libpq e
  // fariam o pg_dump falhar; por isso só sslmode é repassado.
  return env;
}

function checkPgDumpAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    execFile('pg_dump', ['--version'], (error) => resolve(!error));
  });
}

/**
 * Roda um backup. Retorna true só se o arquivo final foi gravado e validado
 * (exit code 0 e tamanho > 0). Em falha, remove o parcial, mantém os backups
 * anteriores intactos e registra o erro — nunca finge sucesso.
 */
export async function runBackup(): Promise<boolean> {
  if (running) {
    console.warn('[BACKUP] Backup anterior ainda em execução. Pulando esta rodada.');
    return false;
  }

  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl || dbUrl === 'undefined') {
    console.error('[BACKUP] DATABASE_URL não definida. Backup NÃO realizado.');
    return false;
  }
  const pgEnv = pgEnvFromDatabaseUrl(dbUrl);
  if (!pgEnv) {
    console.error('[BACKUP] DATABASE_URL inválida ou não-Postgres. Backup NÃO realizado.');
    return false;
  }

  if (!(await checkPgDumpAvailable())) {
    console.error(
      '[BACKUP] pg_dump não encontrado no PATH. Backup NÃO realizado. ' +
        'Instale postgresql-client na imagem (ver Dockerfile).'
    );
    return false;
  }

  running = true;
  const timestamp = new Date().toISOString().replace(/:/g, '-').replace(/\..+/, '');
  const backupFile = path.join(BACKUP_DIR, `backup_${timestamp}.sql`);
  const partialFile = `${backupFile}.partial`;

  try {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });

    const ok = await new Promise<boolean>((resolve) => {
      const child = spawn('pg_dump', ['--no-password'], {
        env: { ...process.env, ...pgEnv },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const out = fs.createWriteStream(partialFile, { mode: 0o600 });
      let stderr = '';
      let settled = false;
      const finish = (value: boolean) => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };

      child.stdout.pipe(out);
      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
      });
      child.on('error', (error) => {
        console.error(`[BACKUP] Falha ao executar pg_dump: ${error.message}`);
        out.destroy();
        finish(false);
      });
      out.on('error', (error) => {
        console.error(`[BACKUP] Falha ao gravar arquivo de backup: ${error.message}`);
        child.kill();
        finish(false);
      });
      child.on('close', (code) => {
        out.end(() => {
          if (code !== 0) {
            const detail = redact(stderr, [dbUrl, pgEnv.PGPASSWORD ?? '']);
            console.error(
              `[BACKUP] pg_dump saiu com código ${code}. Backup NÃO realizado.` +
                (detail ? ` Detalhe: ${detail}` : '')
            );
            finish(false);
            return;
          }
          finish(true);
        });
      });
    });

    if (!ok) {
      fs.rmSync(partialFile, { force: true });
      return false;
    }

    const { size } = fs.statSync(partialFile);
    if (size === 0) {
      console.error('[BACKUP] pg_dump gerou arquivo vazio. Backup descartado.');
      fs.rmSync(partialFile, { force: true });
      return false;
    }

    // Só vira backup "de verdade" depois de completo; rename é atômico no
    // mesmo filesystem, então nenhum leitor vê arquivo pela metade.
    fs.renameSync(partialFile, backupFile);
    console.log(`[BACKUP] Backup criado com sucesso: ${backupFile} (${size} bytes)`);

    // Retenção só depois de um backup novo confirmado.
    cleanupOldBackups();
    return true;
  } catch (error) {
    console.error(
      `[BACKUP] Erro inesperado no backup: ${error instanceof Error ? error.message : String(error)}`
    );
    fs.rmSync(partialFile, { force: true });
    return false;
  } finally {
    running = false;
  }
}

export function startBackupScheduler() {
  // Cron: de hora em hora (0 * * * *)
  cron.schedule('0 * * * *', () => {
    console.log('[BACKUP] Iniciando rotina de backup');
    void runBackup();
  });
}

function cleanupOldBackups() {
  let entries: string[];
  try {
    entries = fs.readdirSync(BACKUP_DIR);
  } catch (error) {
    console.error(
      `[BACKUP] Não foi possível listar backups para retenção: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
    return;
  }

  const backups = entries
    .filter((file) => /^backup_.*\.sql$/.test(file))
    .map((file) => {
      const filePath = path.join(BACKUP_DIR, file);
      try {
        return { file, filePath, mtimeMs: fs.statSync(filePath).mtimeMs };
      } catch {
        return null;
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  const now = Date.now();
  backups.forEach((backup, index) => {
    if (index < MIN_KEEP) return;
    if (now - backup.mtimeMs > RETENTION_MS) {
      try {
        fs.unlinkSync(backup.filePath);
        console.log(`[BACKUP] Backup antigo removido: ${backup.file}`);
      } catch (error) {
        console.error(
          `[BACKUP] Falha ao remover backup antigo ${backup.file}: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      }
    }
  });
}
