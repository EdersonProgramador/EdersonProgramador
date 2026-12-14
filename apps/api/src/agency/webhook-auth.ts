import type { BrandingWorkspaceData } from "@ederson-agencia/shared";
import { integrationSecretFieldId } from "@ederson-agencia/shared";
import type { WebhookProviderId } from "./webhook-ingress.js";
import { hmacSha256Hex, verifyEdersonWebhookSignature, verifyProviderWebhookSecret } from "./webhook-signature.js";

function fieldText(fields: BrandingWorkspaceData, fieldId: string): string | undefined {
  const v = fields[fieldId];
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

export function verifyInboundWebhookAuth(input: {
  provider: WebhookProviderId;
  fields: BrandingWorkspaceData;
  body: unknown;
  /** Corpo cru recebido; HMAC deve ser sobre os bytes originais. */
  rawBody?: string;
  headers: Record<string, string | string[] | undefined>;
}): { ok: boolean; reason?: string } {
  const payload = input.rawBody ?? JSON.stringify(input.body ?? {});
  const headers = input.headers;
  const fields = input.fields;

  const ingressSecret = fieldText(fields, integrationSecretFieldId("ingress", "hmac-secret"));
  const edersonSig = headerString(headers, "x-ederson-signature");

  const providerSecretField: Record<string, string | null> = {
    hotmart: integrationSecretFieldId("hotmart", "hmac-secret"),
    kiwify: integrationSecretFieldId("kiwify", "webhook-secret"),
    monetizze: integrationSecretFieldId("monetizze", "webhook-secret"),
    // Leadlovers não tem segredo próprio: exige o HMAC genérico de ingresso.
    leadlovers: null
  };
  const secretFieldId = providerSecretField[input.provider];
  const providerSecret = secretFieldId ? fieldText(fields, secretFieldId) : undefined;

  // Fail-closed: sem nenhum segredo configurado, rejeita. O token da URL
  // sozinho não basta — ele vaza em log/histórico e não autentica o provedor.
  if (!ingressSecret && !providerSecret) {
    return { ok: false, reason: "no_secret_configured" };
  }

  // Autentica por um dos dois caminhos: segredo do provedor OU HMAC
  // genérico de ingresso. Provedores (Hotmart etc.) não assinam com o
  // segredo genérico, e integrações próprias não têm segredo de provedor.
  let providerReason: string | undefined;
  if (providerSecret) {
    switch (input.provider) {
      case "hotmart": {
        const hottok = headerString(headers, "x-hotmart-hottok");
        if (!verifyProviderWebhookSecret(providerSecret, hottok)) providerReason = "hotmart_hottok";
        break;
      }
      case "kiwify": {
        const sig = headerString(headers, "x-kiwify-signature") ?? headerString(headers, "authorization");
        if (sig?.startsWith("sha256=")) {
          const expected = hmacSha256Hex(providerSecret, payload);
          const provided = sig.replace(/^sha256=/i, "").trim().toLowerCase();
          if (provided !== expected) providerReason = "kiwify_signature";
        } else if (!verifyProviderWebhookSecret(providerSecret, sig)) {
          providerReason = "kiwify_secret";
        }
        break;
      }
      case "monetizze": {
        const token = headerString(headers, "x-monetizze-token") ?? headerString(headers, "authorization");
        if (!verifyProviderWebhookSecret(providerSecret, token)) providerReason = "monetizze_secret";
        break;
      }
      case "leadlovers":
        break;
    }
    if (!providerReason) return { ok: true };
  }

  if (ingressSecret) {
    const ingressCheck = verifyEdersonWebhookSignature(ingressSecret, payload, edersonSig);
    if (ingressCheck.ok) return { ok: true };
    return { ok: false, reason: providerReason ?? ingressCheck.reason };
  }

  return { ok: false, reason: providerReason ?? "no_secret_configured" };
}

function headerString(headers: Record<string, string | string[] | undefined>, name: string): string | undefined {
  const v = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(v)) return v[0];
  return v;
}
