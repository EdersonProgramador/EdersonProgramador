import { env } from "../env.js";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

/** E-mail de entrega do pacote de agentes via Resend, se configurado. */
export async function sendProductDeliveryEmail(
  payload: {
    to: string;
    name: string;
    downloadUrl: string;
    expiresAt: Date;
    academyUrl?: string;
    setPasswordUrl?: string | null;
  },
  log: { info: (obj: unknown, msg?: string) => void; warn: (obj: unknown, msg?: string) => void }
): Promise<{ sent: boolean }> {
  const from = env.MAIL_FROM;
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey || !from) {
    log.info({ to: payload.to }, "E-mail de entrega do pacote (MAIL_FROM/RESEND não configurados)");
    return { sent: false };
  }
  const expires = payload.expiresAt.toLocaleDateString("pt-BR", { timeZone: "America/Belem" });
  const html = `
    <div style="font-family:system-ui,sans-serif;line-height:1.5;color:#111">
      <h1 style="font-size:1.25rem">Seu pacote de agentes está liberado</h1>
      <p>Olá, ${escapeHtml(payload.name)}! Pagamento confirmado.</p>
      <p>Seu produto foi liberado na <strong>Academia</strong>, na conta do e-mail desta compra (<strong>${escapeHtml(payload.to)}</strong>), junto com o bônus de lançamento <strong>Guia 50 Claude Skills</strong> em PDF.</p>
      ${payload.setPasswordUrl ? `<p>Primeiro acesso: <a href="${escapeHtml(payload.setPasswordUrl)}">crie sua senha da Academia</a> (link válido por 7 dias) e entre com o e-mail da compra.</p>` : ""}
      ${payload.academyUrl ? `<p><a href="${escapeHtml(payload.academyUrl)}">Entrar na Academia e baixar o pacote</a></p>` : ""}
      <p>Reserva: <a href="${escapeHtml(payload.downloadUrl)}">baixar o ZIP direto</a> (link válido até ${expires}, com limite de downloads).</p>
      <p style="font-size:0.875rem;color:#555">Dentro do ZIP, comece pelo README e pelo guia de instalação da sua plataforma (Claude, Cursor, Muse ou OpenBot).</p>
    </div>`.trim();
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [payload.to], subject: "Seu pacote de agentes foi liberado na Academia", html })
  });
  if (!res.ok) {
    log.warn({ status: res.status }, "Falha ao enviar e-mail de entrega do pacote");
    return { sent: false };
  }
  return { sent: true };
}
