import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  createMercadoPagoPreference,
  getMercadoPagoPayment,
  verifyMercadoPagoWebhookSignature
} from "../src/integrations/mercadopago.js";

const SECRET = "test-webhook-secret";

function signature(secret: string, dataId: string, requestId: string, ts: string) {
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", secret).update(manifest).digest("hex");
  return `ts=${ts},v1=${v1}`;
}

test("webhook signature: valid, invalid secret, tampered id and stale timestamp", () => {
  const nowMs = Date.now();
  const ts = Math.floor(nowMs / 1000).toString();
  const valid = signature(SECRET, "123456", "req-1", ts);
  assert.equal(verifyMercadoPagoWebhookSignature({ secret: SECRET, xSignature: valid, xRequestId: "req-1", dataId: "123456", nowMs }), true);
  assert.equal(verifyMercadoPagoWebhookSignature({ secret: "outro-segredo", xSignature: valid, xRequestId: "req-1", dataId: "123456", nowMs }), false);
  assert.equal(verifyMercadoPagoWebhookSignature({ secret: SECRET, xSignature: valid, xRequestId: "req-1", dataId: "999999", nowMs }), false);
  assert.equal(verifyMercadoPagoWebhookSignature({ secret: SECRET, xSignature: undefined, xRequestId: "req-1", dataId: "123456", nowMs }), false);
  const staleTs = Math.floor((nowMs - 60 * 60 * 1000) / 1000).toString();
  const stale = signature(SECRET, "123456", "req-1", staleTs);
  assert.equal(verifyMercadoPagoWebhookSignature({ secret: SECRET, xSignature: stale, xRequestId: "req-1", dataId: "123456", nowMs }), false);
});

const preferenceInput = {
  accessToken: "fake-token",
  externalReference: "agency:project-1",
  notificationUrl: "https://api.example.invalid/public/agency/mercadopago/webhook",
  backUrls: {
    success: "https://www.example.invalid/agencia?payment=approved",
    pending: "https://www.example.invalid/agencia?payment=pending",
    failure: "https://www.example.invalid/agencia?payment=failure"
  },
  items: [{ title: "Entrada do projeto", quantity: 1, unitPriceCents: 150000 }]
};

test("preference: sends BRL amount in reais and validates init_point host", async () => {
  let sentBody: any = null;
  let sentAuth = "";
  const url = await createMercadoPagoPreference(preferenceInput, async (_url, options) => {
    sentBody = JSON.parse(String(options?.body));
    sentAuth = String((options?.headers as Record<string, string>).Authorization);
    return new Response(JSON.stringify({ init_point: "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=x" }));
  });
  assert.match(url, /^https:\/\/www\.mercadopago\.com\.br\//);
  assert.equal(sentBody.items[0].unit_price, 1500);
  assert.equal(sentBody.items[0].currency_id, "BRL");
  assert.equal(sentBody.external_reference, "agency:project-1");
  assert.equal(sentBody.auto_return, "approved");
  assert.equal(sentAuth, "Bearer fake-token");

  await assert.rejects(createMercadoPagoPreference(preferenceInput, async () =>
    new Response(JSON.stringify({ init_point: "https://attacker.invalid/checkout" }))));
  await assert.rejects(createMercadoPagoPreference(preferenceInput, async () =>
    new Response(JSON.stringify({ init_point: "http://www.mercadopago.com.br/checkout" }))));
  await assert.rejects(createMercadoPagoPreference({ ...preferenceInput, items: [{ title: "X", quantity: 1, unitPriceCents: 0 }] }, async () => {
    throw new Error("unexpected");
  }));
  await assert.rejects(createMercadoPagoPreference(preferenceInput, async () => new Response("error", { status: 503 })));
});

test("payment lookup: approved, rejected and amount conversion to cents", async () => {
  const fake = (body: unknown) => async () => new Response(JSON.stringify(body));
  const approved = await getMercadoPagoPayment(
    { accessToken: "fake-token", paymentId: "123456" },
    fake({ id: 123456, status: "approved", external_reference: "agency:project-1", transaction_amount: 1500.0, currency_id: "BRL" })
  );
  assert.equal(approved.status, "approved");
  assert.equal(approved.amountCents, 150000);
  assert.equal(approved.externalReference, "agency:project-1");

  const rejected = await getMercadoPagoPayment(
    { accessToken: "fake-token", paymentId: "123457" },
    fake({ id: 123457, status: "rejected", external_reference: "agency:project-1", transaction_amount: 1500.0, currency_id: "BRL" })
  );
  assert.equal(rejected.status, "rejected");

  const divergent = await getMercadoPagoPayment(
    { accessToken: "fake-token", paymentId: "123458" },
    fake({ id: 123458, status: "approved", external_reference: "agency:project-1", transaction_amount: 1499.99, currency_id: "BRL" })
  );
  assert.equal(divergent.amountCents, 149999);
  assert.notEqual(divergent.amountCents, 150000);

  await assert.rejects(getMercadoPagoPayment({ accessToken: "fake-token", paymentId: "abc" }, async () => {
    throw new Error("unexpected");
  }));
  await assert.rejects(getMercadoPagoPayment({ accessToken: "fake-token", paymentId: "123456" }, async () =>
    new Response("error", { status: 404 })));
});
