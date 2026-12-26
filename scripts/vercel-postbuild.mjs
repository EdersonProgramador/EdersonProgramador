import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Espelha apps/web/dist → ./dist na raiz (outputDirectory da Vercel na raiz do repo). */
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const webDist = resolve(repoRoot, "apps/web/dist");
const rootDist = resolve(repoRoot, "dist");

if (!existsSync(webDist)) {
  console.error("vercel-postbuild: apps/web/dist não encontrado.");
  process.exit(1);
}

/**
 * Assets binários versionados como base64 (o push pelo conector GitHub só
 * aceita arquivos UTF-8, sem binário). Ficam fora de public/ para o .b64 não
 * ir ao dist público; aqui são decodificados para o dist após a cópia.
 * Qualquer falha de leitura/decode/validação quebra o build: nunca publicar
 * a página sem o vídeo.
 */
const BINARY_ASSETS = [
  {
    // Em partes porque o request do conector GitHub tem limite de tamanho
    // (um .b64 único de 5,3 MB retornou HTTP 413).
    partsDir: "apps/web/assets/ia-no-trabalho-vsl",
    partsPrefix: "vsl.mp4.b64.part",
    expectedParts: 2,
    dest: "ia-no-trabalho/vsl.mp4",
    // MP4: caixa "ftyp" nos bytes 4-8.
    isValid: (buf) => buf.length > 8 && buf.toString("ascii", 4, 8) === "ftyp"
  },
  {
    source: "apps/web/assets/ia-no-trabalho-vsl/vsl-poster.jpg.b64",
    dest: "ia-no-trabalho/vsl-poster.jpg",
    // JPEG: SOI FF D8 FF.
    isValid: (buf) => buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  }
];

function assetSources({ source, partsDir, partsPrefix, expectedParts }) {
  if (source) return [source];
  let parts = [];
  try {
    parts = readdirSync(resolve(repoRoot, partsDir))
      .filter((name) => name.startsWith(partsPrefix))
      .sort();
  } catch {
    parts = [];
  }
  // Partes sequenciais part01..partNN, sem buraco: buraco = vídeo truncado.
  const expected = parts.map((_, i) => `${partsPrefix}${String(i + 1).padStart(2, "0")}`);
  if (parts.length !== expectedParts || parts.join() !== expected.join()) {
    console.error(`vercel-postbuild: partes base64 ausentes/fora de sequência em ${partsDir}`);
    process.exit(1);
  }
  return parts.map((name) => `${partsDir}/${name}`);
}

function decodeAsset(asset) {
  const sources = assetSources(asset);
  const source = sources.join(" + ");
  let raw = "";
  for (const part of sources) {
    try {
      raw += readFileSync(resolve(repoRoot, part), "utf8");
    } catch {
      console.error(`vercel-postbuild: asset base64 não encontrado: ${part}`);
      process.exit(1);
    }
  }
  const compact = raw.replace(/\s+/g, "");
  if (!compact || compact.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) {
    console.error(`vercel-postbuild: base64 inválido em ${source}`);
    process.exit(1);
  }
  const buf = Buffer.from(compact, "base64");
  // Round-trip: garante que o decode reproduz exatamente o base64 versionado.
  if (buf.toString("base64") !== compact || !asset.isValid(buf)) {
    console.error(`vercel-postbuild: decode/validação falhou para ${source}`);
    process.exit(1);
  }
  return buf;
}

// Decodifica e valida tudo ANTES de mexer no dist: falha aqui não apaga o
// dist anterior nem publica página sem vídeo.
const decoded = BINARY_ASSETS.map((asset) => ({ ...asset, buf: decodeAsset(asset) }));

rmSync(rootDist, { recursive: true, force: true });
cpSync(webDist, rootDist, { recursive: true });

for (const { dest, buf } of decoded) {
  for (const base of [rootDist, webDist]) {
    const target = resolve(base, dest);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, buf);
  }
  console.log(`vercel-postbuild: ${dest} decodificado (${buf.length} bytes).`);
}

console.log("vercel-postbuild: dist publicado em ./dist (cópia de apps/web/dist).");
