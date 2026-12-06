import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { registerPublicRoutes } from "../src/modules/public.routes.js";

test("public purchase cannot grant access while payment integration is unavailable", async () => {
  const app = Fastify();
  await registerPublicRoutes(app);
  const response = await app.inject({ method: "POST", url: "/public/academy/purchase", payload: {
    courseSlug: "example", name: "Example", email: "test@example.invalid", paymentMethod: "PIX", acceptTerms: true
  }});
  assert.equal(response.statusCode, 503);
  assert.match(response.json().message, /indispon/);
  await app.close();
});

test("signup refuses to replace an existing account password", async () => {
  const { prisma } = await import("../src/prisma.js");
  const originalFind = prisma.user.findUnique;
  const originalUpdate = prisma.user.update;
  let updated = false;
  prisma.user.findUnique = (async () => ({ id: "existing", email: "test@example.invalid" })) as typeof originalFind;
  prisma.user.update = (async () => { updated = true; throw new Error("password overwritten"); }) as typeof originalUpdate;
  const app = Fastify();
  try {
    await registerPublicRoutes(app);
    const response = await app.inject({ method: "POST", url: "/public/academy/signup", payload: {
      name: "Example", email: "test@example.invalid", password: "new-password", acceptTerms: true
    }});
    assert.equal(response.statusCode, 409);
    assert.equal(updated, false);
  } finally {
    prisma.user.findUnique = originalFind;
    prisma.user.update = originalUpdate;
    await app.close();
  }
});
