import { createHash } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../prisma.js";
import {
  inferWebhookEventType,
  isPurchaseLikeEvent,
  type WebhookProviderId
} from "../agency/webhook-ingress.js";
import { notifyAgencyAdmins } from "../agency/notifications.js";
import { dispatchAutomationEvent } from "../automation/dispatch.js";
import { loadProjectWorkspace } from "../agency/project-workspace-persist.js";
import { verifyInboundWebhookAuth } from "../agency/webhook-auth.js";

const providerSchema = z.enum(["hotmart", "kiwify", "monetizze", "leadlovers"]);

/**
 * Chave de idempotência: id do evento/transação do provedor quando houver;
 * senão, hash do corpo cru (reenvio idêntico é duplicado).
 */
function webhookDedupeKey(body: unknown, rawBody: string | undefined, eventType: string): string {
  const candidates: unknown[] = [];
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    const nested = (key: string) =>
      b[key] && typeof b[key] === "object" ? (b[key] as Record<string, unknown>) : {};
    candidates.push(
      b.id,
      b.event_id,
      b.eventId,
      b.transaction,
      b.order_id,
      b.orderId,
      b.codigo,
      nested("purchase").transaction,
      nested("data").id,
      nested("data").transaction,
      nested("order").id
    );
  }
  const providerId = candidates.find(
    (v) => (typeof v === "string" && v.trim()) || typeof v === "number"
  );
  if (providerId !== undefined) return `${eventType}:${String(providerId).trim()}`.slice(0, 200);
  const hash = createHash("sha256")
    .update(rawBody ?? JSON.stringify(body ?? {}), "utf8")
    .digest("hex");
  return `${eventType}:sha256:${hash}`;
}

export async function registerInboundWebhookRoutes(app: FastifyInstance) {
  app.post("/public/webhooks/:provider/:ingressToken", async (request, reply) => {
    const params = z
      .object({
        provider: providerSchema,
        ingressToken: z.string().min(20).max(80)
      })
      .parse(request.params);

    const project = await prisma.project.findFirst({
      where: { webhookIngressToken: params.ingressToken },
      select: {
        id: true,
        title: true,
        clientId: true,
        projectWorkspaceJson: true,
        brandingWorkspaceJson: true,
        launchOpCheckedJson: true
      }
    });
    if (!project) {
      return reply.code(404).send({ message: "Webhook não reconhecido." });
    }

    const body = request.body ?? {};
    const workspace = loadProjectWorkspace(project);
    const auth = verifyInboundWebhookAuth({
      provider: params.provider as WebhookProviderId,
      fields: workspace.fields,
      body,
      rawBody: request.rawBody,
      headers: request.headers as Record<string, string | string[] | undefined>
    });
    if (!auth.ok) {
      return reply.code(401).send({ message: "Assinatura do webhook inválida.", reason: auth.reason });
    }
    const eventType = inferWebhookEventType(params.provider as WebhookProviderId, body);

    const dedupeKey = webhookDedupeKey(body, request.rawBody, eventType);
    let event;
    try {
      event = await prisma.projectExternalEvent.create({
        data: {
          projectId: project.id,
          provider: params.provider,
          eventType,
          payloadJson: body as object,
          dedupeKey
        }
      });
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        // Reenvio do mesmo evento: confirma recebimento sem duplicar
        // notificação nem automação.
        const existing = await prisma.projectExternalEvent.findFirst({
          where: { projectId: project.id, provider: params.provider, dedupeKey },
          select: { id: true }
        });
        return { received: true, duplicate: true, eventId: existing?.id ?? null, eventType };
      }
      throw error;
    }

    if (isPurchaseLikeEvent(eventType)) {
      await notifyAgencyAdmins(
        {
          projectId: project.id,
          kind: "webhook_purchase",
          title: `Venda (${params.provider}) — ${project.title}`,
          body: `Evento ${eventType} registrado no workspace do projeto.`
        },
        request.log
      );
      dispatchAutomationEvent(
        "webhook.purchase",
        {
          project: { id: project.id, title: project.title, clientId: project.clientId },
          meta: { provider: params.provider, eventType, eventId: event.id }
        },
        request.log
      );
    }

    return { received: true, eventId: event.id, eventType };
  });
}
