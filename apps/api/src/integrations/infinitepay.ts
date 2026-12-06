import { z } from "zod";

const responseSchema = z.object({
  success: z.boolean(),
  paid: z.boolean(),
  amount: z.number().int().nonnegative().optional()
});

/** Confirma no provedor; o corpo do webhook sozinho nao prova o pagamento. */
export async function verifyInfinitePayPayment(
  input: { apiKey: string; handle: string; orderId: string; transactionId: string; invoiceSlug: string; expectedCents: number },
  fetcher: typeof fetch = fetch
): Promise<boolean> {
  if (!input.apiKey.trim() || !input.handle.trim() || !input.orderId.trim() ||
      !input.transactionId.trim() || !input.invoiceSlug.trim() ||
      !Number.isSafeInteger(input.expectedCents) || input.expectedCents < 100) {
    throw new Error("Dados insuficientes para confirmar pagamento InfinitePay.");
  }
  const response = await fetcher("https://api.checkout.infinitepay.io/payment_check", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Api-Key": input.apiKey },
    body: JSON.stringify({
      handle: input.handle, order_nsu: input.orderId,
      transaction_nsu: input.transactionId, slug: input.invoiceSlug
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("Falha ao consultar pagamento na InfinitePay.");
  const parsed = responseSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error("Resposta de pagamento InfinitePay invalida.");
  return parsed.data.success && parsed.data.paid && parsed.data.amount === input.expectedCents;
}

type InfinitePayItem = { description: string; price: number; quantity: number };

/** Cria link unitario. O chamador deve persistir o pedido antes de chamar. */
export async function createInfinitePayLink(
  input: { apiKey: string; orderId: string; webhookUrl: string; redirectUrl: string; items: InfinitePayItem[] },
  fetcher: typeof fetch = fetch
): Promise<string> {
  const secureUrl = (value: string) => {
    try { return new URL(value).protocol === "https:"; } catch { return false; }
  };
  const total = input.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (!input.apiKey.trim() || !input.orderId.trim() || !secureUrl(input.webhookUrl) ||
      !secureUrl(input.redirectUrl) || input.items.length === 0 ||
      !input.items.every((item) => item.description.trim() && Number.isSafeInteger(item.price) && item.price > 0 && Number.isSafeInteger(item.quantity) && item.quantity > 0) ||
      !Number.isSafeInteger(total) || total < 100) {
    throw new Error("Dados invalidos para criar checkout InfinitePay.");
  }
  const response = await fetcher("https://api.checkout.infinitepay.io/links", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Api-Key": input.apiKey },
    body: JSON.stringify({
      order_nsu: input.orderId, items: input.items, webhook_url: input.webhookUrl,
      redirect_url: input.redirectUrl, options: { single_payment: true }
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("Falha ao criar checkout InfinitePay.");
  const parsed = z.object({ url: z.string().url() }).safeParse(await response.json());
  if (!parsed.success) throw new Error("Resposta de checkout InfinitePay invalida.");
  const url = new URL(parsed.data.url);
  if (url.protocol !== "https:" || url.username || url.password || url.port || !["checkout.infinitepay.com.br", "checkout.infinitepay.io", "pay.infinitepay.io"].includes(url.hostname)) {
    throw new Error("Endereco de checkout InfinitePay invalido.");
  }
  return url.toString();
}
