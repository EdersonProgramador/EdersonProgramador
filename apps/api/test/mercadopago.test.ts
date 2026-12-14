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

import { createMercadoPagoPayment } from "../src/integrations/mercadopago.js";

test("transparent pix: fixed server amount, idempotency key and QR data", async () => {
  let sentBody: any = null;
  let sentHeaders: Record<string, string> = {};
  const created = await createMercadoPagoPayment(
    {
      accessToken: "fake-token",
      idempotencyKey: "order-1",
      amountCents: 39700,
      description: "Pacote de Agentes",
      externalReference: "order-1",
      notificationUrl: "https://api.example.invalid/public/product/mercadopago/webhook",
      payerEmail: "comprador@example.invalid",
      identification: { type: "CPF", number: "12345678909" },
      payment: { method: "pix" }
    },
    async (_url, options) => {
      sentBody = JSON.parse(String(options?.body));
      sentHeaders = options?.headers as Record<string, string>;
      return new Response(JSON.stringify({
        id: 999, status: "pending", status_detail: "pending_waiting_payment",
        point_of_interaction: { transaction_data: { qr_code: "pix-copia-e-cola", qr_code_base64: "aGVsbG8=", ticket_url: "https://www.mercadopago.com.br/ticket" } }
      }));
    }
  );
  assert.equal(sentBody.transaction_amount, 397);
  assert.equal(sentBody.payment_method_id, "pix");
  assert.equal(sentBody.external_reference, "order-1");
  assert.equal(sentHeaders["X-Idempotency-Key"], "order-1");
  assert.equal(created.pixQrCode, "pix-copia-e-cola");
  assert.equal(created.status, "pending");
});

test("transparent card: sends only Brick token, never card data", async () => {
  let sentBody: any = null;
  const created = await createMercadoPagoPayment(
    {
      accessToken: "fake-token",
      idempotencyKey: "order-2",
      amountCents: 397,
      description: "Pacote de Agentes (teste)",
      externalReference: "order-2",
      notificationUrl: "https://api.example.invalid/public/product/mercadopago/webhook",
      payerEmail: "comprador@example.invalid",
      payment: { method: "card", token: "card-token", paymentMethodId: "visa", issuerId: "25", installments: 1 }
    },
    async (_url, options) => {
      sentBody = JSON.parse(String(options?.body));
      return new Response(JSON.stringify({ id: 1000, status: "approved", status_detail: "accredited" }));
    }
  );
  assert.equal(sentBody.transaction_amount, 3.97);
  assert.equal(sentBody.token, "card-token");
  assert.equal(sentBody.card_number, undefined);
  assert.equal(created.status, "approved");
  await assert.rejects(createMercadoPagoPayment(
    {
      accessToken: "fake-token", idempotencyKey: "x", amountCents: 50, description: "x",
      externalReference: "x", notificationUrl: "https://api.example.invalid/hook",
      payerEmail: "a@example.invalid", payment: { method: "pix" }
    },
    async () => { throw new Error("unexpected"); }
  ));
});
