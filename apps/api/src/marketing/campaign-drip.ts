import type { FastifyBaseLogger } from "fastify";
import { Prisma } from "@prisma/client";
import {
  defaultCampaignNameForKind,
  defaultSequenceForKind,
  type MarketingAudienceLevel,
  type MarketingCampaignKind,
  type MarketingDripStep
} from "@ederson-agencia/shared";
import { prisma } from "../prisma.js";
import { sendSmsMessage, sendTransactionalMessage, sendWhatsAppMessage } from "../integrations/messaging/hub.js";
import { upsertMarketingContactProfile } from "./cdp-contact.js";

export type ParsedSequenceStep = MarketingDripStep;

export function parseSequenceJson(json: unknown): ParsedSequenceStep[] {
  if (!Array.isArray(json)) return [];
  const steps: ParsedSequenceStep[] = [];
  for (const raw of json) {
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>;
    const dayOffset = Number(o.dayOffset ?? 0);
    const channel = String(o.channel ?? "email");
    const bodyHtml = String(o.bodyHtml ?? "").trim();
    if (!bodyHtml || !["email", "whatsapp", "sms"].includes(channel)) continue;
    steps.push({
      dayOffset: Number.isFinite(dayOffset) ? Math.max(0, Math.floor(dayOffset)) : 0,
      channel: channel as ParsedSequenceStep["channel"],
      ...(typeof o.subject === "string" ? { subject: o.subject } : {}),
      bodyHtml
    });
  }
  return steps.sort((a, b) => a.dayOffset - b.dayOffset);
}

function addDays(base: Date, days: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function personalize(template: string, lead: { name: string; email: string; phone?: string | null }) {
  const first = lead.name.trim().split(/\s+/)[0] || "Cliente";
  return template
    .replace(/\{\{\s*LEAD_NAME\s*\}\}/g, lead.name)
    .replace(/\{\{\s*FIRSTNAME\s*\}\}/g, first)
    .replace(/\{\{\s*LEAD_EMAIL\s*\}\}/g, lead.email)
    .replace(/\{\{\s*LEAD_PHONE\s*\}\}/g, lead.phone?.trim() || "");
}

export function classifyLeadAudienceLevel(input: {
  hadContactBefore: boolean;
  status?: string | null;
  liveAttended?: boolean;
  source?: string | null;
}): MarketingAudienceLevel {
  const status = (input.status ?? "NEW").toUpperCase();
  if (
    input.liveAttended ||
    ["CONTACTED", "QUALIFIED", "PROPOSAL", "WON", "FOLLOW_UP"].includes(status) ||
    input.source === "qualification_quiz" ||
    /diagn[oó]stico/i.test(String(input.source ?? ""))
  ) {
    return "FOLLOW_UP";
  }
  if (input.hadContactBefore) return "REMARKETING";
  return "FIRST_CONTACT";
}

export async function ensureDefaultDripCampaigns(log?: FastifyBaseLogger) {
  const kinds: MarketingCampaignKind[] = ["ACQUISITION", "REMARKETING", "FOLLOW_UP"];
  const created: string[] = [];
  for (const kind of kinds) {
    const existing = await prisma.marketingCampaign.findFirst({
      where: { kind, status: { in: ["DRAFT", "SCHEDULED", "SENDING"] } },
      orderBy: { createdAt: "asc" }
    });
    if (existing) continue;
    const sequence = defaultSequenceForKind(kind);
    const row = await prisma.marketingCampaign.create({
      data: {
        name: defaultCampaignNameForKind(kind),
        kind,
        channel: "email",
        status: "SCHEDULED",
        subject: sequence.find((s) => s.channel === "email")?.subject ?? defaultCampaignNameForKind(kind),
        bodyHtml: sequence[0]?.bodyHtml ?? "<p></p>",
        sequenceJson: sequence as unknown as Prisma.InputJsonValue,
        audienceFilterJson: {
          selectAll: true,
          level: kind === "ACQUISITION" ? "FIRST_CONTACT" : kind === "REMARKETING" ? "REMARKETING" : "FOLLOW_UP"
        } as Prisma.InputJsonValue,
        scheduledAt: new Date()
      }
    });
    created.push(row.id);
    log?.info({ kind, id: row.id }, "Campanha drip padrão criada");
  }
  return { created };
}

export async function enrollLeadInAcquisitionFlow(
  lead: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    source?: string | null;
    status?: string | null;
    liveAttended?: boolean;
    packageTier?: string | null;
  },
  log?: FastifyBaseLogger
) {
  const email = lead.email.trim().toLowerCase();
  const existingContact = await prisma.marketingContactProfile.findUnique({ where: { email } });
  const hadContactBefore = Boolean(existingContact);

  await upsertMarketingContactProfile({
    email,
    name: lead.name,
    phone: lead.phone,
    source: lead.source ?? "lead",
    packageTier: lead.packageTier,
    extra: { leadStatus: lead.status ?? "NEW", leadId: lead.id }
  });

  await ensureDefaultDripCampaigns(log);
  const level = classifyLeadAudienceLevel({
    hadContactBefore,
    status: lead.status,
    liveAttended: lead.liveAttended,
    source: lead.source
  });

  const kind: MarketingCampaignKind =
    level === "FOLLOW_UP" ? "FOLLOW_UP" : level === "REMARKETING" ? "REMARKETING" : "ACQUISITION";

  const campaign = await prisma.marketingCampaign.findFirst({
    where: { kind, status: { in: ["DRAFT", "SCHEDULED", "SENDING"] } },
    orderBy: { createdAt: "asc" }
  });
  if (!campaign) {
    log?.warn({ kind }, "Nenhuma campanha drip ativa para matricular lead");
    return null;
  }

  const sequence = parseSequenceJson(campaign.sequenceJson);
  const firstOffset = sequence[0]?.dayOffset ?? 0;
  const enrollment = await prisma.marketingCampaignEnrollment.upsert({
    where: { campaignId_email: { campaignId: campaign.id, email } },
    create: {
      campaignId: campaign.id,
      email,
      leadId: lead.id,
      level,
      stepIndex: 0,
      status: "ACTIVE",
      nextSendAt: addDays(new Date(), firstOffset),
      metaJson: { name: lead.name, phone: lead.phone ?? null, source: lead.source ?? null } as Prisma.InputJsonValue
    },
    update: {
      leadId: lead.id,
      level,
      status: "ACTIVE",
      metaJson: { name: lead.name, phone: lead.phone ?? null, source: lead.source ?? null } as Prisma.InputJsonValue,
      nextSendAt: undefined
    }
  });

  // Se já existia matrícula completa, reinicia só se estava COMPLETED
  if (enrollment.status !== "ACTIVE" || enrollment.stepIndex > 0) {
    const refreshed = await prisma.marketingCampaignEnrollment.update({
      where: { id: enrollment.id },
      data: {
        status: "ACTIVE",
        stepIndex: enrollment.status === "COMPLETED" ? 0 : enrollment.stepIndex,
        nextSendAt:
          enrollment.status === "COMPLETED" || !enrollment.nextSendAt
            ? addDays(new Date(), firstOffset)
            : enrollment.nextSendAt,
        level
      }
    });
    log?.info({ enrollmentId: refreshed.id, kind, level }, "Lead matriculado em campanha drip");
    return refreshed;
  }

  log?.info({ enrollmentId: enrollment.id, kind, level }, "Lead matriculado em campanha drip");
  return enrollment;
}

export async function enrollAllLeadsByLevel(
  campaignId: string,
  options?: { level?: MarketingAudienceLevel; limit?: number },
  log?: FastifyBaseLogger
) {
  const campaign = await prisma.marketingCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return { ok: false as const, message: "Campanha não encontrada.", enrolled: 0 };

  const level =
    options?.level ??
    (campaign.kind === "ACQUISITION"
      ? "FIRST_CONTACT"
      : campaign.kind === "REMARKETING"
        ? "REMARKETING"
        : campaign.kind === "FOLLOW_UP"
          ? "FOLLOW_UP"
          : "ALL");

  const leads = await prisma.lead.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(options?.limit ?? 2000, 1), 5000),
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      source: true,
      status: true,
      liveAttended: true,
      createdAt: true
    }
  });

  const contacts = await prisma.marketingContactProfile.findMany({
    select: { email: true, createdAt: true }
  });
  const contactCreated = new Map(contacts.map((c) => [c.email.toLowerCase(), c.createdAt.getTime()]));

  const sequence = parseSequenceJson(campaign.sequenceJson);
  const firstOffset = sequence[0]?.dayOffset ?? 0;
  let enrolled = 0;

  for (const lead of leads) {
    const email = lead.email.trim().toLowerCase();
    const contactTs = contactCreated.get(email);
    const hadContactBefore = contactTs != null && contactTs < lead.createdAt.getTime() - 60_000;
    const classified = classifyLeadAudienceLevel({
      hadContactBefore,
      status: lead.status,
      liveAttended: lead.liveAttended,
      source: lead.source
    });
    if (level !== "ALL" && classified !== level) continue;

    await prisma.marketingCampaignEnrollment.upsert({
      where: { campaignId_email: { campaignId, email } },
      create: {
        campaignId,
        email,
        leadId: lead.id,
        level: classified,
        stepIndex: 0,
        status: "ACTIVE",
        nextSendAt: addDays(new Date(), firstOffset),
        metaJson: { name: lead.name, phone: lead.phone ?? null, source: lead.source ?? null } as Prisma.InputJsonValue
      },
      update: {
        leadId: lead.id,
        level: classified,
        status: "ACTIVE",
        metaJson: { name: lead.name, phone: lead.phone ?? null, source: lead.source ?? null } as Prisma.InputJsonValue
      }
    });
    enrolled += 1;
  }

  if (campaign.status === "DRAFT") {
    await prisma.marketingCampaign.update({
      where: { id: campaignId },
      data: { status: "SCHEDULED", scheduledAt: new Date() }
    });
  }

  log?.info({ campaignId, enrolled, level }, "Leads matriculados na campanha");
  return { ok: true as const, message: `${enrolled} lead(s) matriculado(s) · nível ${level}.`, enrolled, level };
}

async function dispatchStep(
  step: ParsedSequenceStep,
  contact: { email: string; name: string; phone?: string | null },
  log?: FastifyBaseLogger
) {
  const body = personalize(step.bodyHtml, contact);
  const subject = personalize(step.subject ?? "Ederson Programador", contact);
  if (step.channel === "email") {
    return sendTransactionalMessage(
      { to: contact.email, name: contact.name, subject, html: body },
      { provider: "auto" },
      log
    );
  }
  if (step.channel === "whatsapp") {
    const phone = contact.phone?.trim();
    if (!phone) return { ok: false, skipped: true, detail: "sem telefone" };
    return sendWhatsAppMessage({ phone, text: body, name: contact.name }, { provider: "auto" }, log);
  }
  const phone = contact.phone?.trim();
  if (!phone) return { ok: false, skipped: true, detail: "sem telefone" };
  return sendSmsMessage({ phone, content: body }, { provider: "auto" }, log);
}

let dripTickRunning = false;

const DRIP_MAX_ATTEMPTS = 3;
const DRIP_RETRY_DELAYS_MS = [60 * 60 * 1000, 6 * 60 * 60 * 1000, 24 * 60 * 60 * 1000];

export async function processDueCampaignEnrollments(log?: FastifyBaseLogger) {
  // Trava contra tick sobreposto (intervalo de 60s + chamada manual).
  if (dripTickRunning) return { processed: 0, due: 0, skipped: true as const };
  dripTickRunning = true;
  try {
    return await processDueCampaignEnrollmentsInner(log);
  } finally {
    dripTickRunning = false;
  }
}

async function processDueCampaignEnrollmentsInner(log?: FastifyBaseLogger) {
  const due = await prisma.marketingCampaignEnrollment.findMany({
    where: { status: "ACTIVE", nextSendAt: { lte: new Date() } },
    take: 40,
    orderBy: { nextSendAt: "asc" },
    include: { campaign: true }
  });

  let processed = 0;
  for (const enrollment of due) {
    // Claim atômico com lease de 15 min: outra instância/tick não processa
    // a mesma matrícula ao mesmo tempo; se o processo cair, ela volta a
    // ficar devida após o lease em vez de duplicar o envio.
    const claim = await prisma.marketingCampaignEnrollment.updateMany({
      where: {
        id: enrollment.id,
        status: "ACTIVE",
        stepIndex: enrollment.stepIndex,
        nextSendAt: enrollment.nextSendAt
      },
      data: { nextSendAt: new Date(Date.now() + 15 * 60 * 1000) }
    });
    if (claim.count === 0) continue;

    const sequence = parseSequenceJson(enrollment.campaign.sequenceJson);
    const step = sequence[enrollment.stepIndex];
    if (!sequence.length || !step) {
      await prisma.marketingCampaignEnrollment.update({
        where: { id: enrollment.id },
        data: { status: "COMPLETED", nextSendAt: null }
      });
      continue;
    }

    const meta = (enrollment.metaJson ?? {}) as Record<string, unknown>;

    // Opt-out/descadastro: encerra a matrícula sem enviar.
    const contact = await prisma.marketingContactProfile.findUnique({
      where: { email: enrollment.email },
      select: { optedOutAt: true, attributesJson: true }
    });
    const attrs = (contact?.attributesJson ?? {}) as Record<string, unknown>;
    if (contact?.optedOutAt || attrs.optOut === true || attrs.optedOut === true || attrs.unsubscribed === true) {
      await prisma.marketingCampaignEnrollment.update({
        where: { id: enrollment.id },
        data: {
          status: "UNSUBSCRIBED",
          nextSendAt: null,
          metaJson: { ...meta, lastResult: "opted_out" } as Prisma.InputJsonValue
        }
      });
      continue;
    }

    const name = typeof meta.name === "string" && meta.name ? meta.name : enrollment.email;
    const phone = typeof meta.phone === "string" ? meta.phone : null;
    const res = await dispatchStep(step, { email: enrollment.email, name, phone }, log);
    processed += 1;

    const attempts = typeof meta.attempts === "number" ? meta.attempts : 0;

    // Falha de envio não avança a etapa: agenda retry com backoff e, após
    // o limite de tentativas, marca FAILED com o registro do erro.
    if (!res.ok && !res.skipped) {
      const nextAttempts = attempts + 1;
      const exhausted = nextAttempts >= DRIP_MAX_ATTEMPTS;
      await prisma.marketingCampaignEnrollment.update({
        where: { id: enrollment.id },
        data: {
          status: exhausted ? "FAILED" : "ACTIVE",
          nextSendAt: exhausted
            ? null
            : new Date(Date.now() + (DRIP_RETRY_DELAYS_MS[nextAttempts - 1] ?? DRIP_RETRY_DELAYS_MS[2])),
          metaJson: {
            ...meta,
            attempts: nextAttempts,
            lastResult: "failed",
            lastDetail: res.detail ?? null,
            lastFailedAt: new Date().toISOString()
          } as Prisma.InputJsonValue
        }
      });
      continue;
    }

    // Sucesso avança; skipped (ex.: sem telefone no canal) também avança,
    // porque repetir não resolve — mas não conta como enviado.
    const nextIndex = enrollment.stepIndex + 1;
    const done = nextIndex >= sequence.length;
    const deltaDays = done ? 0 : Math.max(0, sequence[nextIndex].dayOffset - step.dayOffset);
    await prisma.marketingCampaignEnrollment.update({
      where: { id: enrollment.id },
      data: {
        status: done ? "COMPLETED" : "ACTIVE",
        stepIndex: nextIndex,
        lastSentAt: res.ok && !res.skipped ? new Date() : enrollment.lastSentAt,
        nextSendAt: done ? null : addDays(new Date(), deltaDays),
        metaJson: {
          ...meta,
          attempts: 0,
          lastResult: res.skipped ? "skipped" : "ok",
          lastDetail: res.detail ?? null
        } as Prisma.InputJsonValue
      }
    });
  }

  return { processed, due: due.length, skipped: false as const };
}
