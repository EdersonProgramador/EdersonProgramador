import type { FastifyBaseLogger } from "fastify";
import { env } from "../env.js";
import { sendTransactionalMessage } from "../integrations/messaging/hub.js";

const RESET_PATH = "/redefinir-senha";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Link público de redefinição, sempre no primeiro domínio configurado em WEB_ORIGIN. */
export function passwordResetUrl(token: string): string {
  const origin = env.WEB_ORIGIN.split(",")[0]?.trim() || "http://localhost:5174";
  const url = new URL(RESET_PATH, origin);
  url.searchParams.set("token", token);
  return url.toString();
}

function buildHtml(name: string, resetUrl: string): string {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(resetUrl);
  return `
    <div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.5;color:#111">
      <h1 style="font-size:1.25rem">Redefinir sua senha</h1>
      <p>Olá, ${safeName}!</p>
      <p>Recebemos um pedido para redefinir a senha da sua conta na Ederson Programador.</p>
      <p>
        <a href="${safeUrl}" style="display:inline-block;background:#4f46e5;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">
          Criar nova senha
        </a>
      </p>
      <p style="font-size:0.875rem;color:#555">O link vale por 1 hora e só pode ser usado uma vez.</p>
      <p style="font-size:0.875rem;color:#555">Se você não pediu a redefinição, ignore este e-mail: sua senha atual continua valendo.</p>
    </div>
  `.trim();
}

export async function sendPasswordResetEmail(
  payload: { to: string; name: string; resetUrl: string },
  log: FastifyBaseLogger
): Promise<{ sent: boolean; detail?: string }> {
  const result = await sendTransactionalMessage(
    {
      to: payload.to,
      name: payload.name,
      subject: "Redefinição de senha — Ederson Programador",
      html: buildHtml(payload.name, payload.resetUrl)
    },
    {},
    log
  );

  if (!result.ok) {
    log.warn({ detail: result.detail }, "Falha ao enviar e-mail de redefinição de senha");
    return { sent: false, detail: result.detail };
  }
  if (result.skipped) {
    log.warn({ detail: result.detail }, "E-mail de redefinição não enviado: provedor de e-mail não configurado");
    return { sent: false, detail: result.detail };
  }
  return { sent: true };
}
