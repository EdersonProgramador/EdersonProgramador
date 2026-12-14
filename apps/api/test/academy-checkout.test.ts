import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { registerAcademyCheckoutRoutes } from "../src/modules/academy-checkout.routes.js";
import { prisma } from "../src/prisma.js";

test("checkout grants courses only after a verified payment and webhook is idempotent", async () => {
  const keys = ["INFINITEPAY_API_KEY", "INFINITEPAY_HANDLE", "INFINITEPAY_WEBHOOK_URL", "INFINITEPAY_REDIRECT_URL"] as const;
  const oldEnv = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  Object.assign(process.env, { INFINITEPAY_API_KEY: "fake", INFINITEPAY_HANDLE: "fake", INFINITEPAY_WEBHOOK_URL: "https://example.invalid/webhook", INFINITEPAY_REDIRECT_URL: "https://example.invalid/return" });
  const oldFetch = globalThis.fetch;
  const originals = { findCourses: prisma.course.findMany, count: prisma.courseEnrollment.count, createOrders: prisma.courseOrder.createMany, findOrders: prisma.courseOrder.findMany, transaction: prisma.$transaction };
  const orders: any[] = [];
  const enrollments: string[] = [];
  let paid = false;
  let providerAmount = 1000;
  (prisma.course as any).findMany = async () => [{ id: "c1", slug: "course", title: "Course", currency: "BRL", priceCents: 1000 }];
  (prisma.courseEnrollment as any).count = async () => 0;
  (prisma.courseOrder as any).createMany = async ({ data }: any) => { orders.push(...data.map((x: any) => ({ ...x, id: "o1" }))); return { count: data.length }; };
  (prisma.courseOrder as any).findMany = async ({ where }: any) => orders.filter((o) => o.providerRef === where.providerRef);
  (prisma as any).$transaction = async (fn: any) => fn({
    courseOrder: { updateMany: async ({ where, data }: any) => { const row = orders.find((o) => o.id === where.id && o.status === where.status); if (!row) return { count: 0 }; Object.assign(row, data); return { count: 1 }; } },
    courseEnrollment: { upsert: async ({ create }: any) => { enrollments.push(create.courseId); } }
  });
  globalThis.fetch = async (url) => String(url).endsWith("/links")
    ? new Response(JSON.stringify({ url: "https://checkout.infinitepay.com.br/order" }))
    : new Response(JSON.stringify({ success: true, paid, amount: providerAmount }));
  const app = Fastify();
  app.decorateRequest("user", null);
  (prisma.user as any).findUnique = async () => ({ id: "u1", name: "Test", role: "CLIENT", email: "test@example.invalid", status: "ACTIVE", company: null, github: null, phone: null, avatarUrl: null, tokenVersion: 0 });
  app.decorateRequest("jwtVerify", async function (this: any) { this.user = { id: "u1", role: "CLIENT", email: "test@example.invalid", authContext: "academy", tokenVersion: 0, exp: Math.floor(Date.now() / 1000) + 3600 }; });
  try {
    await registerAcademyCheckoutRoutes(app);
    const coupon = await app.inject({ method: "POST", url: "/courses/checkout/infinitepay", payload: { courseSlugs: ["course"], couponCode: "ACADEMIA10", expectedCents: 900, acceptTerms: true } });
    assert.equal(coupon.statusCode, 400);
    assert.equal(orders.length, 0);
    const mismatch = await app.inject({ method: "POST", url: "/courses/checkout/infinitepay", payload: { courseSlugs: ["course"], expectedCents: 500, acceptTerms: true } });
    assert.equal(mismatch.statusCode, 409);
    assert.equal(orders.length, 0);
    const start = await app.inject({ method: "POST", url: "/courses/checkout/infinitepay", payload: { courseSlugs: ["course"], expectedCents: 1000, acceptTerms: true } });
    assert.equal(start.statusCode, 200, start.body);
    assert.equal(orders[0].status, "PENDING");
    assert.equal(enrollments.length, 0);
    const payload = { order_nsu: orders[0].providerRef, transaction_nsu: "tx", invoice_slug: "invoice" };
    assert.equal((await app.inject({ method: "POST", url: "/public/academy/infinitepay/webhook", payload })).statusCode, 400);
    assert.equal(enrollments.length, 0);
    paid = true;
    providerAmount = 999;
    assert.equal((await app.inject({ method: "POST", url: "/public/academy/infinitepay/webhook", payload })).statusCode, 400);
    assert.equal(enrollments.length, 0);
    providerAmount = 1000;
    assert.equal((await app.inject({ method: "POST", url: "/public/academy/infinitepay/webhook", payload })).statusCode, 200);
    assert.equal((await app.inject({ method: "POST", url: "/public/academy/infinitepay/webhook", payload })).statusCode, 200);
    assert.deepEqual(enrollments, ["c1"]);
    assert.equal(orders[0].status, "PAID");
  } finally {
    await app.close();
    (prisma.course as any).findMany = originals.findCourses;
    (prisma.courseEnrollment as any).count = originals.count;
    (prisma.courseOrder as any).createMany = originals.createOrders;
    (prisma.courseOrder as any).findMany = originals.findOrders;
    (prisma as any).$transaction = originals.transaction;
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (oldEnv[key] === undefined) delete process.env[key]; else process.env[key] = oldEnv[key]; }
  }
});
