import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * Mercado Pago Checkout Pro via fetch nativo (sem SDK).
 * O access token só é usado no header Authorization e nunca aparece em
 * mensagens de erro ou logs desta integração.
 */

export type MercadoPagoConfig = { accessToken: string; webhookSecret: string };

/** Lê a configuração do ambiente; null quando incompleta (checkout -> 503). */
export function mercadoPagoConfig(): MercadoPagoConfig | null {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  const webhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim();
  return accessToken && webhookSecret ? { accessToken, webhookSecret } : null;
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export type MercadoPagoItem = { title: string; quantity: number; unitPriceCents: number };

const preferenceResponseSchema = z.object({ init_point: z.string().url() });

/** Cria preferência Checkout Pro e devolve o init_point validado. */
export async function createMercadoPagoPreference(
  input: {
    accessToken: string;
    externalReference: string;
    notificationUrl: string;
    backUrls: { success: string; pending: string; failure: string };
    items: MercadoPagoItem[];
    payerEmail?: string;
  },
  fetcher: typeof fetch = fetch
): Promise<string> {
  const totalCents = input.items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
  if (
    !input.accessToken.trim() ||
    !input.externalReference.trim() ||
    input.externalReference.length > 256 ||
    !isHttpsUrl(input.notificationUrl) ||
    !isHttpsUrl(input.backUrls.success) ||
    !isHttpsUrl(input.backUrls.pending) ||
    !isHttpsUrl(input.backUrls.failure) ||
    input.items.length === 0 ||
    !input.items.every(
      (item) =>
        item.title.trim() &&
        Number.isSafeInteger(item.quantity) &&
        item.quantity > 0 &&
        Number.isSafeInteger(item.unitPriceCents) &&
        item.unitPriceCents > 0
    ) ||
    !Number.isSafeInteger(totalCents) ||
    totalCents < 100
  ) {
    throw new Error("Dados inválidos para criar checkout Mercado Pago.");
  }
  const response = await fetcher("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.accessToken}`
    },
    body: JSON.stringify({
      items: input.items.map((item) => ({
        title: item.title.slice(0, 256),
        quantity: item.quantity,
        currency_id: "BRL",
        unit_price: item.unitPriceCents / 100
      })),
      external_reference: input.externalReference,
      notification_url: input.notificationUrl,
      back_urls: input.backUrls,
      auto_return: "approved",
      ...(input.payerEmail ? { payer: { email: input.payerEmail } } : {})
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("Falha ao criar checkout Mercado Pago.");
  const parsed = preferenceResponseSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error("Resposta de checkout Mercado Pago inválida.");
  const url = new URL(parsed.data.init_point);
  const host = url.hostname.toLowerCase();
  const allowedHost =
    host === "mercadopago.com.br" ||
    host.endsWith(".mercadopago.com.br") ||
    host === "mercadopago.com" ||
    host.endsWith(".mercadopago.com");
  if (url.protocol !== "https:" || url.username || url.password || url.port || !allowedHost) {
    throw new Error("Endereço de checkout Mercado Pago inválido.");
  }
  return url.toString();
}

const paymentResponseSchema = z.object({
  id: z.union([z.number(), z.string()]),
  status: z.string(),
  external_reference: z.string().nullable().optional(),
  transaction_amount: z.number(),
  currency_id: z.string()
});

export type MercadoPagoPayment = {
  id: string;
  status: string;
  externalReference: string | null;
  amountCents: number;
  currencyId: string;
};

/** Consulta o pagamento na API; o corpo do webhook sozinho não prova nada. */
export async function getMercadoPagoPayment(
  input: { accessToken: string; paymentId: string },
  fetcher: typeof fetch = fetch
): Promise<MercadoPagoPayment> {
  if (!input.accessToken.trim() || !/^\d{1,32}$/.test(input.paymentId.trim())) {
    throw new Error("Dados insuficientes para consultar pagamento Mercado Pago.");
  }
  const response = await fetcher(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(input.paymentId.trim())}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${input.accessToken}` },
      signal: AbortSignal.timeout(10000)
    }
  );
  if (!response.ok) throw new Error("Falha ao consultar pagamento no Mercado Pago.");
  const parsed = paymentResponseSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error("Resposta de pagamento Mercado Pago inválida.");
  return {
    id: String(parsed.data.id),
    status: parsed.data.status,
    externalReference: parsed.data.external_reference ?? null,
    amountCents: Math.round(parsed.data.transaction_amount * 100),
    currencyId: parsed.data.currency_id
  };
}

/**
 * Valida a assinatura do webhook conforme a documentação do Mercado Pago:
 * manifest "id:{data.id};request-id:{x-request-id};ts:{ts};" (partes
 * ausentes são omitidas; data.id alfanumérico vai em minúsculas),
 * HMAC-SHA256 em hex comparado em tempo constante, com tolerância de
 * 10 minutos para o timestamp (anti-replay).
 */
export function verifyMercadoPagoWebhookSignature(input: {
  secret: string;
  xSignature: string | undefined;
  xRequestId: string | undefined;
  dataId: string | undefined;
  nowMs?: number;
}): boolean {
  if (!input.secret.trim() || !input.xSignature) return false;
  const parts = new Map<string, string>();
  for (const part of input.xSignature.split(",")) {
    const eq = part.indexOf("=");
    if (eq > 0) parts.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
  }
  const ts = parts.get("ts");
  const v1 = parts.get("v1");
  if (!ts || !v1 || !/^\d+$/.test(ts) || !/^[0-9a-fA-F]+$/.test(v1)) return false;

  const tsNumber = Number(ts);
  const tsMs = ts.length <= 10 ? tsNumber * 1000 : tsNumber;
  const nowMs = input.nowMs ?? Date.now();
  if (!Number.isFinite(tsMs) || Math.abs(nowMs - tsMs) > 10 * 60 * 1000) return false;

  let manifest = "";
  if (input.dataId) {
    const id = /^[a-zA-Z0-9]+$/.test(input.dataId) ? input.dataId.toLowerCase() : input.dataId;
    manifest += `id:${id};`;
  }
  if (input.xRequestId) manifest += `request-id:${input.xRequestId};`;
  manifest += `ts:${ts};`;

  const expected = createHmac("sha256", input.secret).update(manifest).digest();
  const received = Buffer.from(v1, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}
