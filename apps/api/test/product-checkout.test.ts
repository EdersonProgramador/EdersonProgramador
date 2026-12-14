import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import {
  AGENT_PACK_PRICE_CENTS,
  DOWNLOAD_MAX_USES,
  decidePaymentEffect,
  decryptProductFile,
  downloadAllowed,
  encryptProductFile,
  hashToken,
  newSecretToken,
  signTestCheckoutToken,
  tokenMatches,
  verifyTestCheckoutToken,
  AGENT_PACK_TEST_PRICE_CENTS
} from "../src/products/agent-pack.js";
import { verifyMercadoPagoWebhookSignature } from "../src/integrations/mercadopago.js";
import { createHmac } from "node:crypto";

test("preço fixo do pacote é R$ 397", () => {
  assert.equal(AGENT_PACK_PRICE_CENTS, 39700);
});

test("pagamento aprovado com valor e moeda certos libera", () => {
  assert.deepEqual(
    decidePaymentEffect({ paymentStatus: "approved", amountCents: 39700, currencyId: "BRL" }),
    { action: "release" }
  );
});

test("valor divergente ou moeda errada não libera", () => {
  assert.equal(
    decidePaymentEffect({ paymentStatus: "approved", amountCents: 100, currencyId: "BRL" }).action,
    "mismatch"
  );
  assert.equal(
    decidePaymentEffect({ paymentStatus: "approved", amountCents: 39700, currencyId: "USD" }).action,
    "mismatch"
  );
});

test("pendente/recusado ignora; reembolso e contestação revogam", () => {
  assert.equal(decidePaymentEffect({ paymentStatus: "pending", amountCents: 39700, currencyId: "BRL" }).action, "ignore");
  assert.equal(decidePaymentEffect({ paymentStatus: "rejected", amountCents: 39700, currencyId: "BRL" }).action, "ignore");
  assert.equal(decidePaymentEffect({ paymentStatus: "refunded", amountCents: 39700, currencyId: "BRL" }).action, "revoke");
  assert.equal(decidePaymentEffect({ paymentStatus: "charged_back", amountCents: 39700, currencyId: "BRL" }).action, "revoke");
});

test("token de download: hash confere e token errado não", () => {
  const token = newSecretToken();
  assert.equal(tokenMatches(token, hashToken(token)), true);
  assert.equal(tokenMatches(newSecretToken(), hashToken(token)), false);
  assert.equal(tokenMatches(token, null), false);
});

test("download só com pedido pago, dentro do prazo, sem revogação e com usos restantes", () => {
  const base = {
    status: "PAID",
    downloadExpiresAt: new Date(Date.now() + 60_000),
    downloadCount: 0,
    revokedAt: null
  };
  assert.equal(downloadAllowed(base), true);
  assert.equal(downloadAllowed({ ...base, status: "PENDING" }), false);
  assert.equal(downloadAllowed({ ...base, downloadExpiresAt: new Date(Date.now() - 1000) }), false);
  assert.equal(downloadAllowed({ ...base, revokedAt: new Date() }), false);
  assert.equal(downloadAllowed({ ...base, downloadCount: DOWNLOAD_MAX_USES }), false);
});

test("ZIP criptografado AES-256-GCM: ida e volta, chave errada falha", () => {
  const key = randomBytes(32).toString("base64");
  const plain = Buffer.from("conteúdo do pacote");
  const enc = encryptProductFile(plain, key);
  assert.equal(enc.includes(plain), false);
  assert.deepEqual(decryptProductFile(enc, key), plain);
  assert.throws(() => decryptProductFile(enc, randomBytes(32).toString("base64")));
});

test("assinatura do webhook: válida passa, adulterada não", () => {
  const secret = "segredo-de-teste";
  const ts = String(Math.floor(Date.now() / 1000));
  const manifest = `id:12345;request-id:req-1;ts:${ts};`;
  const v1 = createHmac("sha256", secret).update(manifest).digest("hex");
  assert.equal(
    verifyMercadoPagoWebhookSignature({ secret, xSignature: `ts=${ts},v1=${v1}`, xRequestId: "req-1", dataId: "12345" }),
    true
  );
  assert.equal(
    verifyMercadoPagoWebhookSignature({ secret, xSignature: `ts=${ts},v1=${"0".repeat(64)}`, xRequestId: "req-1", dataId: "12345" }),
    false
  );
  assert.equal(
    verifyMercadoPagoWebhookSignature({ secret, xSignature: undefined, xRequestId: "req-1", dataId: "12345" }),
    false
  );
});

test("token de teste: válido passa, expirado/adulterado/chave errada não; preço R$ 3,97", () => {
  const key = randomBytes(32).toString("base64");
  const token = signTestCheckoutToken(key, Date.now() + 60_000);
  assert.equal(AGENT_PACK_TEST_PRICE_CENTS, 397);
  assert.equal(verifyTestCheckoutToken(token, key), true);
  assert.equal(verifyTestCheckoutToken(token, randomBytes(32).toString("base64")), false);
  assert.equal(verifyTestCheckoutToken(signTestCheckoutToken(key, Date.now() - 1000), key), false);
  assert.equal(verifyTestCheckoutToken(`${token}x`, key), false);
  assert.equal(verifyTestCheckoutToken("", key), false);
  assert.equal(verifyTestCheckoutToken(token, undefined), false);
});
