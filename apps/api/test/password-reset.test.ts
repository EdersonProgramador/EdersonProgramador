import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { env } from "../src/env.js";
import { prisma } from "../src/prisma.js";
import { verifyPassword } from "../src/auth.js";
import { registerAuthRoutes } from "../src/modules/auth.routes.js";

// Nenhum teste pode disparar e-mail real.
env.MESSAGING_EMAIL_PROVIDER = "none";
env.RESEND_API_KEY = undefined;
env.BREVO_API_KEY = undefined;

type ResetCreateData = {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
};

test("forgot password stores only a hash and always returns a generic message", async () => {
  const originalFindUser = prisma.user.findUnique;
  const originalFindToken = prisma.passwordResetToken.findFirst;
  const originalDelete = prisma.passwordResetToken.deleteMany;
  const originalCreate = prisma.passwordResetToken.create;

  const created: ResetCreateData[] = [];
  prisma.user.findUnique = (async () => ({
    id: "user-1",
    email: "user@example.invalid",
    name: "User",
    status: "ACTIVE",
    role: "CLIENT"
  })) as typeof originalFindUser;
  prisma.passwordResetToken.findFirst = (async () => null) as typeof originalFindToken;
  prisma.passwordResetToken.deleteMany = (async () => ({ count: 0 })) as typeof originalDelete;
  prisma.passwordResetToken.create = (async (args: { data: ResetCreateData }) => {
    created.push(args.data);
    return { id: "token-1", ...args.data };
  }) as typeof originalCreate;

  const app = Fastify();
  try {
    await registerAuthRoutes(app);
    const response = await app.inject({
      method: "POST",
      url: "/auth/password/forgot",
      payload: { email: "User@Example.invalid" }
    });

    assert.equal(response.statusCode, 200);
    assert.match(response.json().message, /Se este e-mail estiver cadastrado/);
    assert.equal(created.length, 1);
    assert.equal(created[0].userId, "user-1");
    assert.match(created[0].tokenHash, /^[a-f0-9]{64}$/);
    assert.ok(created[0].expiresAt.getTime() > Date.now() + 50 * 60 * 1000);
  } finally {
    prisma.user.findUnique = originalFindUser;
    prisma.passwordResetToken.findFirst = originalFindToken;
    prisma.passwordResetToken.deleteMany = originalDelete;
    prisma.passwordResetToken.create = originalCreate;
    await app.close();
  }
});

test("forgot password does not reveal an unknown e-mail", async () => {
  const originalFindUser = prisma.user.findUnique;
  const originalCreate = prisma.passwordResetToken.create;
  let created = false;

  prisma.user.findUnique = (async () => null) as typeof originalFindUser;
  prisma.passwordResetToken.create = (async () => {
    created = true;
    throw new Error("should not be called");
  }) as typeof originalCreate;

  const app = Fastify();
  try {
    await registerAuthRoutes(app);
    const response = await app.inject({
      method: "POST",
      url: "/auth/password/forgot",
      payload: { email: "missing@example.invalid" }
    });

    assert.equal(response.statusCode, 200);
    assert.match(response.json().message, /Se este e-mail estiver cadastrado/);
    assert.equal(created, false);
  } finally {
    prisma.user.findUnique = originalFindUser;
    prisma.passwordResetToken.create = originalCreate;
    await app.close();
  }
});

test("reset password rejects an invalid token", async () => {
  const originalFindToken = prisma.passwordResetToken.findUnique;
  prisma.passwordResetToken.findUnique = (async () => null) as typeof originalFindToken;

  const app = Fastify();
  try {
    await registerAuthRoutes(app);
    const response = await app.inject({
      method: "POST",
      url: "/auth/password/reset",
      payload: { token: "a".repeat(43), password: "nova-senha-123" }
    });

    assert.equal(response.statusCode, 400);
    assert.match(response.json().message, /inválido ou expirado/);
  } finally {
    prisma.passwordResetToken.findUnique = originalFindToken;
    await app.close();
  }
});

test("reset password updates the hash, marks the token used and removes the others", async () => {
  const originalFindToken = prisma.passwordResetToken.findUnique;
  const originalUpdateUser = prisma.user.update;
  const originalUpdateToken = prisma.passwordResetToken.update;
  const originalDelete = prisma.passwordResetToken.deleteMany;

  let savedHash = "";
  let usedAt: Date | null = null;
  let deleteFilter: unknown = null;

  prisma.passwordResetToken.findUnique = (async () => ({
    id: "token-1",
    userId: "user-1",
    tokenHash: "hash",
    usedAt: null,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    user: { id: "user-1", status: "ACTIVE" }
  })) as typeof originalFindToken;
  prisma.user.update = (async (args: { data: { passwordHash: string } }) => {
    savedHash = args.data.passwordHash;
    return { id: "user-1" };
  }) as typeof originalUpdateUser;
  prisma.passwordResetToken.update = (async (args: { data: { usedAt: Date } }) => {
    usedAt = args.data.usedAt;
    return { id: "token-1" };
  }) as typeof originalUpdateToken;
  prisma.passwordResetToken.deleteMany = (async (args: unknown) => {
    deleteFilter = args;
    return { count: 0 };
  }) as typeof originalDelete;

  const app = Fastify();
  try {
    await registerAuthRoutes(app);
    const response = await app.inject({
      method: "POST",
      url: "/auth/password/reset",
      payload: { token: "a".repeat(43), password: "nova-senha-123" }
    });

    assert.equal(response.statusCode, 200);
    assert.match(response.json().message, /Senha redefinida/);
    assert.ok(usedAt instanceof Date);
    assert.equal(await verifyPassword("nova-senha-123", savedHash), true);
    assert.deepEqual(deleteFilter, {
      where: { userId: "user-1", id: { not: "token-1" } }
    });
  } finally {
    prisma.passwordResetToken.findUnique = originalFindToken;
    prisma.user.update = originalUpdateUser;
    prisma.passwordResetToken.update = originalUpdateToken;
    prisma.passwordResetToken.deleteMany = originalDelete;
    await app.close();
  }
});
