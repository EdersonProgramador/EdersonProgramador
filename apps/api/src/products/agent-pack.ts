import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Pacote de agentes: preço fixo no servidor. Nunca confiar em valor do cliente. */
export const AGENT_PACK_PRICE_CENTS = 39700;
export const AGENT_PACK_CURRENCY = "BRL";
export const AGENT_PACK_TITLE = "Pacote de Agentes de IA — Ederson Almeida";
export const DOWNLOAD_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const DOWNLOAD_MAX_USES = 10;

export function newSecretToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(token: string, expectedHash: string | null | undefined): boolean {
  if (!token || !expectedHash) return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(expectedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export type DownloadState = {
  status: string;
  downloadExpiresAt: Date | null;
  downloadCount: number;
  revokedAt: Date | null;
};

export function downloadAllowed(order: DownloadState, now = new Date()): boolean {
  return (
    order.status === "PAID" &&
    !order.revokedAt &&
    !!order.downloadExpiresAt &&
    order.downloadExpiresAt.getTime() > now.getTime() &&
    order.downloadCount < DOWNLOAD_MAX_USES
  );
}

export type PaymentDecision =
  | { action: "release" }
  | { action: "revoke" }
  | { action: "ignore" }
  | { action: "mismatch" };

/** Decide o efeito de um pagamento consultado na API do Mercado Pago. */
export function decidePaymentEffect(input: {
  paymentStatus: string;
  amountCents: number;
  currencyId: string;
  expectedCents?: number;
}): PaymentDecision {
  const expected = input.expectedCents ?? AGENT_PACK_PRICE_CENTS;
  if (input.paymentStatus === "refunded" || input.paymentStatus === "charged_back") {
    return { action: "revoke" };
  }
  if (input.paymentStatus !== "approved") return { action: "ignore" };
  if (input.currencyId !== AGENT_PACK_CURRENCY || input.amountCents !== expected) {
    return { action: "mismatch" };
  }
  return { action: "release" };
}

const MAGIC = Buffer.from("EAPK1");

/** Formato: MAGIC(5) + IV(12) + authTag(16) + ciphertext AES-256-GCM. */
export function encryptProductFile(plain: Buffer, keyBase64: string): Buffer {
  const key = Buffer.from(keyBase64, "base64");
  if (key.length !== 32) throw new Error("Chave de entrega inválida.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), enc]);
}

export function decryptProductFile(data: Buffer, keyBase64: string): Buffer {
  const key = Buffer.from(keyBase64, "base64");
  if (key.length !== 32) throw new Error("Chave de entrega inválida.");
  if (data.length < 33 || !data.subarray(0, 5).equals(MAGIC)) {
    throw new Error("Arquivo do produto inválido.");
  }
  const decipher = createDecipheriv("aes-256-gcm", key, data.subarray(5, 17));
  decipher.setAuthTag(data.subarray(17, 33));
  return Buffer.concat([decipher.update(data.subarray(33)), decipher.final()]);
}
