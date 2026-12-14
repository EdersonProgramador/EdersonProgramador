import type { FastifyBaseLogger } from "fastify";
import { hashPassword } from "./auth.js";
import { prisma } from "./prisma.js";

export const ACADEMY_STORE_CUSTOMER_MARKER = "__academy_store__";

const TEST_EMAIL = "aluno@gmail.com";
const TEST_NAME = "Aluno Teste";

/**
 * Conta de teste da Academia — somente para desenvolvimento.
 * Exige flag explícita (ACADEMY_SYNC_TEST_ALUNO=true) E senha forte via
 * ACADEMY_TEST_ALUNO_PASSWORD. Sem senha configurada, não cria nem altera nada.
 * Nunca deve ser chamada a partir de rota pública.
 */
export async function ensureAcademyTestUser(
  log: FastifyBaseLogger,
  password: string | undefined
): Promise<void> {
  if (!password || password.trim().length < 12) {
    log.warn(
      "ACADEMY_SYNC_TEST_ALUNO ativo, mas ACADEMY_TEST_ALUNO_PASSWORD ausente ou fraca (mín. 12 caracteres) — conta de teste não sincronizada."
    );
    return;
  }

  const email = TEST_EMAIL.toLowerCase();
  const passwordHash = await hashPassword(password.trim());

  const user = await prisma.user.upsert({
    where: { email },
    create: {
      name: TEST_NAME,
      email,
      passwordHash,
      role: "CLIENT",
      status: "ACTIVE",
      company: ACADEMY_STORE_CUSTOMER_MARKER
    },
    update: {
      name: TEST_NAME,
      passwordHash,
      status: "ACTIVE",
      company: ACADEMY_STORE_CUSTOMER_MARKER,
      // Revoga tokens emitidos com a senha anterior.
      tokenVersion: { increment: 1 }
    }
  });

  log.info({ userId: user.id, email: user.email }, "Conta de teste Academia sincronizada");
}
