import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { FastifyRequest } from "fastify";
import type { AgencyRole, AuthContext, AuthUser } from "@ederson-agencia/shared";
import { prisma } from "./prisma.js";

const scrypt = promisify(scryptCallback);
const keyLength = 64;

export type AuthTokenPayload = AuthUser & {
  authContext?: AuthContext;
  /** Versão de revogação no momento da emissão; conferida contra o banco. */
  tokenVersion?: number;
  /** Claims padrão do JWT (preenchidas pelo @fastify/jwt na emissão). */
  iat?: number;
  exp?: number;
};

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = (await scrypt(password, salt, keyLength)) as Buffer;
  return `${salt}:${derivedKey.toString("hex")}`;
}

export async function verifyPassword(password: string, passwordHash: string | null | undefined): Promise<boolean> {
  if (!passwordHash) return false;
  const [salt, storedKey] = passwordHash.split(":");
  if (!salt || !storedKey) return false;
  const storedBuffer = Buffer.from(storedKey, "hex");
  const derivedKey = (await scrypt(password, salt, storedBuffer.length)) as Buffer;
  return timingSafeEqual(storedBuffer, derivedKey);
}

export function toAuthUser(
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    company?: string | null;
    github?: string | null;
    phone?: string | null;
    avatarUrl?: string | null;
    tokenVersion?: number | null;
  },
  authContext: AuthContext
): AuthTokenPayload {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as AgencyRole,
    company: user.company,
    github: user.github,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    tokenVersion: user.tokenVersion ?? 0,
    authContext: authContext
  };
}

/**
 * Verifica o JWT e recarrega o usuário do banco em toda autenticação:
 * rejeita token legado sem expiração, usuário desativado/inexistente e
 * token emitido antes de troca/reset de senha (tokenVersion divergente).
 * Papel/e-mail/empresa retornados são sempre os atuais do banco, nunca os
 * congelados no token — vale para agência, academia e admin de cursos.
 */
export async function getAuthUser(request: FastifyRequest): Promise<AuthTokenPayload | null> {
  let payload: AuthTokenPayload;
  try {
    await request.jwtVerify();
    payload = request.user as AuthTokenPayload;
  } catch {
    return null;
  }
  // Tokens antigos não tinham exp nem tokenVersion: forçar novo login.
  if (!payload?.id || typeof payload.exp !== "number" || typeof payload.tokenVersion !== "number") {
    return null;
  }
  const dbUser = await prisma.user.findUnique({ where: { id: payload.id } });
  if (!dbUser || dbUser.status !== "ACTIVE") return null;
  if ((dbUser.tokenVersion ?? 0) !== payload.tokenVersion) return null;
  return toAuthUser(dbUser, payload.authContext ?? "agency");
}

export function requireRole(user: AuthTokenPayload | null, roles: AgencyRole[]): asserts user is AuthTokenPayload {
  if (!user || !roles.includes(user.role)) {
    throw Object.assign(new Error("Acesso negado."), { statusCode: 403 });
  }
}

export function requireClientRole(user: AuthTokenPayload | null): asserts user is AuthTokenPayload {
  if (!user) {
    throw Object.assign(new Error("Faça login na Agência para continuar."), { statusCode: 401 });
  }
  if (user.role !== "CLIENT") {
    throw Object.assign(
      new Error(
        "O funil de contratação é exclusivo para clientes. Entre com a conta criada no lançamento ou use /login como cliente."
      ),
      { statusCode: 403 }
    );
  }
}
