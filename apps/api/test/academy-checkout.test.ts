import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import Fastify from "fastify";
import { registerAcademyCheckoutRoutes } from "../src/modules/academy-checkout.routes.js";
import { prisma } from "../src/prisma.js";

const WEBHOOK_SECRET = "test-webhook-secret";

function signedHeaders(dataId: string) {
  const ts = Math.floor(Date.now() / 1000).toString();
  const requestId = "req-test-1";
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", WEBHOOK_SECRET).update(manifest).digest("hex");
  return { "x-signature": `ts=${ts},v1=${v1}`, "x-request-id": requestId };
}

test("checkout grants courses only after a verified Mercado Pago payment and webhook is idempotent", async () => {
  const keys = ["MERCADOPAGO_ACCESS_TOKEN", "MERCADOPAGO_WEBHOOK_SECRET", "API_PUBLIC_URL", "WEB_ORIGIN"] as const;
  const oldEnv = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  Object.assign(process.env, {
    MERCADOPAGO_ACCESS_TOKEN: "fake-token",
    MERCADOPAGO_WEBHOOK_SECRET: WEBHOOK_SECRET,
    API_PUBLIC_URL: "https://api.example.invalid",
    WEB_ORIGIN: "https://www.example.invalid"
  });
  const oldFetch = globalThis.fetch;
  const originals = { findCourses: prisma.course.findMany, count: prisma.courseEnrollment.count, createOrders: prisma.courseOrder.createMany, findOrders: prisma.courseOrder.findMany, transaction: prisma.$transaction, findUser: prisma.user.findUnique };
  const orders: any[] = [];
  const enrollments: string[] = [];
  let paymentStatus = "pending";
  let providerAmount = 10;
  (prisma.course as any).findMany = async () => [{ id: "c1", slug: "course", title: "Course", currency: "BRL", priceCents: 1000 }];
  (prisma.courseEnrollment as any).count = async () => 0;
  (prisma.courseOrder as any).createMany = async ({ data }: any) => { orders.push(...data.map((x: any) => ({ ...x, id: "o1" }))); return { count: data.length }; };
  (prisma.courseOrder as any).findMany = async ({ where }: any) => orders.filter((o) => o.provider === where.provider && o.providerRef === where.providerRef);
  (prisma as any).$transaction = async (fn: any) => fn({
    courseOrder: { updateMany: async ({ where, data }: any) => { const row = orders.find((o) => o.id === where.id && o.status === where.status); if (!row) return { count: 0 }; Object.assign(row, data); return { count: 1 }; } },
    courseEnrollment: { upsert: async ({ create }: any) => { enrollments.push(create.courseId); } }
  });
  globalThis.fetch = async (url) => String(url).endsWith("/checkout/preferences")
    ? new Response(JSON.stringify({ init_point: "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=x" }))
    : new Response(JSON.stringify({
        id: 123456,
        status: paymentStatus,
        external_reference: orders[0]?.providerRef,
        transaction_amount: providerAmount,
        currency_id: "BRL"
      }));
  const app = Fastify();
  app.decorateRequest("user", null);
  (prisma.user as any).findUnique = async () => ({ id: "u1", name: "Test", role: "CLIENT", email: "test@example.invalid", status: "ACTIVE", company: null, github: null, phone: null, avatarUrl: null, tokenVersion: 0 });
  app.decorateRequest("jwtVerify", async function (this: any) { this.user = { id: "u1", role: "CLIENT", email: "test@example.invalid", authContext: "academy", tokenVersion: 0, exp: Math.floor(Date.now() / 1000) + 3600 }; });
  try {
    await registerAcademyCheckoutRoutes(app);
    const coupon = await app.inject({ method: "POST", url: "/courses/checkout/mercadopago", payload: { courseSlugs: ["course"], couponCode: "ACADEMIA10", expectedCents: 900, acceptTerms: true } });
    assert.equal(coupon.statusCode, 400);
    assert.equal(orders.length, 0);
    const mismatch = await app.inject({ method: "POST", url: "/courses/checkout/mercadopago", payload: { courseSlugs: ["course"], expectedCents: 500, acceptTerms: true } });
    assert.equal(mismatch.statusCode, 409);
    assert.equal(orders.length, 0);
    const start = await app.inject({ method: "POST", url: "/courses/checkout/mercadopago", payload: { courseSlugs: ["course"], expectedCents: 1000, acceptTerms: true } });
    assert.equal(start.statusCode, 200, start.body);
    assert.match(start.body, /mercadopago\.com\.br/);
    assert.equal(orders[0].status, "PENDING");
    assert.equal(orders[0].provider, "MERCADOPAGO");
    assert.equal(enrollments.length, 0);

    const webhookUrl = "/public/academy/mercadopago/webhook?data.id=123456&type=payment";
    const payload = { type: "payment", data: { id: "123456" } };
    // Assinatura inválida: rejeita sem liberar.
    assert.equal((await app.inject({ method: "POST", url: webhookUrl, payload, headers: { "x-signature": "ts=1,v1=00", "x-request-id": "req-test-1" } })).statusCode, 401);
    assert.equal(enrollments.length, 0);
    // Pagamento pendente: ignora sem liberar.
    assert.equal((await app.inject({ method: "POST", url: webhookUrl, payload, headers: signedHeaders("123456") })).statusCode, 200);
    assert.equal(enrollments.length, 0);
    // Aprovado com valor divergente: não libera.
    paymentStatus = "approved";
    providerAmount = 9.99;
    assert.equal((await app.inject({ method: "POST", url: webhookUrl, payload, headers: signedHeaders("123456") })).statusCode, 400);
    assert.equal(enrollments.length, 0);
    // Aprovado com valor certo: libera uma vez (idempotente).
    providerAmount = 10;
    assert.equal((await app.inject({ method: "POST", url: webhookUrl, payload, headers: signedHeaders("123456") })).statusCode, 200);
    assert.equal((await app.inject({ method: "POST", url: webhookUrl, payload, headers: signedHeaders("123456") })).statusCode, 200);
    assert.deepEqual(enrollments, ["c1"]);
    assert.equal(orders[0].status, "PAID");
  } finally {
    await app.close();
    (prisma.course as any).findMany = originals.findCourses;
    (prisma.courseEnrollment as any).count = originals.count;
    (prisma.courseOrder as any).createMany = originals.createOrders;
    (prisma.courseOrder as any).findMany = originals.findOrders;
    (prisma as any).$transaction = originals.transaction;
    (prisma.user as any).findUnique = originals.findUser;
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (oldEnv[key] === undefined) delete process.env[key]; else process.env[key] = oldEnv[key]; }
  }
});
