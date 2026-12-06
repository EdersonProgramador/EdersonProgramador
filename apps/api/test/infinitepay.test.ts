import test from "node:test";
import assert from "node:assert/strict";
import { verifyInfinitePayPayment } from "../src/integrations/infinitepay.js";

const input = { apiKey: "example-key", handle: "example", orderId: "order-1", transactionId: "transaction-1", invoiceSlug: "invoice-1", expectedCents: 1000 };

test("confirms only the provider's paid response with the expected original amount", async () => {
  const fake = (body: unknown): typeof fetch => async (_url, options) => {
    assert.equal(JSON.parse(String(options?.body)).order_nsu, "order-1");
    return new Response(JSON.stringify(body), { status: 200 });
  };
  assert.equal(await verifyInfinitePayPayment(input, fake({ success: true, paid: true, amount: 1000, paid_amount: 1050 })), true);
  assert.equal(await verifyInfinitePayPayment(input, fake({ success: true, paid: false, amount: 1000 })), false);
  assert.equal(await verifyInfinitePayPayment(input, fake({ success: true, paid: true, amount: 999 })), false);
  assert.equal(await verifyInfinitePayPayment(input, fake({ success: false, paid: true, amount: 1000 })), false);
  await assert.rejects(verifyInfinitePayPayment(input, fake({ paid: true })));
});

test("fails closed for missing identifiers or provider errors", async () => {
  await assert.rejects(verifyInfinitePayPayment({ ...input, transactionId: "" }, async () => { throw new Error("unexpected"); }));
  await assert.rejects(verifyInfinitePayPayment(input, async () => new Response("error", { status: 503 })));
});

 test("creates a single-payment checkout using server-side values", async () => {
  const { createInfinitePayLink } = await import("../src/integrations/infinitepay.js");
  const request = { apiKey: "example-key", orderId: "order-1", webhookUrl: "https://example.invalid/webhook", redirectUrl: "https://example.invalid/return", items: [{ description: "Course", price: 1000, quantity: 1 }] };
  const result = await createInfinitePayLink(request, async (_url, options) => {
    const body = JSON.parse(String(options?.body));
    assert.equal(body.order_nsu, "order-1");
    assert.equal(body.options.single_payment, true);
    return new Response(JSON.stringify({ url: "https://checkout.infinitepay.com.br/example" }));
  });
  assert.equal(result, "https://checkout.infinitepay.com.br/example");
  await assert.rejects(createInfinitePayLink(request, async () => new Response(JSON.stringify({ url: "https://attacker.invalid/" }))));
  await assert.rejects(createInfinitePayLink({ ...request, items: [{ description: "Course", price: 0, quantity: 1 }] }, async () => { throw new Error("unexpected"); }));
});
