import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  AGENCY_CONTRACT_VERSION,
  contractSummaryForTier,
  sanitizeContractCompany,
  normalizePartyDetails,
  validatePartyDetails,
  type AgencyContractPartyDetails,
  PACKAGE_TIER_CONFIG,
  PACKAGE_TIER_IDS,
  nextUpgradeTier,
  packageTierLabel,
  parsePackageTier,
  type PackageTierId
} from "@ederson-agencia/shared";
import { assertAgencySession } from "../auth-access.js";
import { getAuthUser, requireClientRole, requireRole, toAuthUser } from "../auth.js";
import { Prisma } from "@prisma/client";
import { prisma } from "../prisma.js";
import {
  activateProjectAfterCheckout,
  applyApprovedUpgrade,
  createProjectFromPackage,
  projectInclude,
  recordContractSignature,
  resolvePackageTier
} from "./agency-project.js";
import { ensureClientFunnelLead, resolveClientFunnelState } from "../agency/client-funnel.js";
import {
  applyInstitutionalFunnelConfig,
  funnelConfigPublicDto,
  getAgencyFunnelConfigRow,
  resolveFunnelPackages,
  tierPricingFromConfig
} from "../agency/funnel-config.js";
import {
  notifyAdminsOfNewLead,
  notifyAgencyAdmins,
  notifyAgencyUser,
  unreadNotificationCount
} from "../agency/notifications.js";
import {
  loadProjectWorkspace,
  patchProjectWorkspaceField,
  patchProjectWorkspaceTask
} from "../agency/project-workspace-persist.js";
import { saveBrandingUpload } from "../uploads/project-branding-storage.js";
import { ensureProjectWebhookToken } from "../agency/webhook-ingress.js";
import {
  sanitizeProjectForViewer,
  sanitizeProjectsForViewer,
  sanitizeWorkspaceDocument
} from "../agency/project-dto.js";
import {
  extractBrandingFields,
  projectWorkspaceFeedProjections,
  projectWorkspaceSummary,
  buildLaunchKitExport,
  buildLeadloversBlueprint,
  buildHotmartProductDraft,
  renderAllLaunchTemplates
} from "@ederson-agencia/shared";
import { env } from "../env.js";
import { dispatchAutomationEvent } from "../automation/dispatch.js";
import { upsertMarketingContactProfile } from "../marketing/cdp-contact.js";
import { onCheckoutLoyalty } from "../marketing/loyalty.js";
import { buildLaunchPageSnapshot, slugifyLaunchTitle } from "../agency/launch-page.js";
import {
  createMercadoPagoPreference,
  getMercadoPagoPayment,
  mercadoPagoConfig,
  verifyMercadoPagoWebhookSignature
} from "../integrations/mercadopago.js";
import { sendLaunchTemplateEmail } from "../mail/send-launch-template-email.js";
import { pushHotmartProductDraft } from "../agency/hotmart-sync.js";
import type { LaunchTemplateId } from "@ederson-agencia/shared";

const leadStatusSchema = z.enum(["NEW", "CONTACTED", "QUALIFIED", "WON", "LOST"]);
const phaseStatusSchema = z.enum(["PENDING", "IN_PROGRESS", "WAITING_APPROVAL", "APPROVED", "DONE"]);
const deliverableStatusSchema = z.enum(["PENDING", "IN_PROGRESS", "DONE"]);
const tierSchema = z.enum(PACKAGE_TIER_IDS);

const contractAddressSchema = z.object({
  street: z.string().trim().min(1, "Informe o logradouro."),
  number: z.string().trim().min(1, "Informe o número."),
  complement: z.string().trim().optional().nullable(),
  district: z.string().trim().min(1, "Informe o bairro."),
  city: z.string().trim().min(1, "Informe a cidade."),
  state: z.string().trim().min(2, "Informe a UF.").max(2),
  zip: z.string().trim().min(8, "Informe o CEP completo.")
});

const contractPartyDetailsSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("pf"),
    email: z.string().email("Informe um e-mail válido."),
    phone: z.string().trim().max(40).optional().nullable(),
    fullName: z.string().trim().min(3, "Informe o nome completo."),
    cpf: z.string().trim().min(11, "Informe o CPF completo."),
    rg: z.string().trim().min(2, "Informe o RG."),
    profession: z.string().trim().optional().nullable(),
    maritalStatus: z.string().trim().optional().nullable(),
    address: contractAddressSchema
  }),
  z.object({
    kind: z.literal("pj"),
    email: z.string().email("Informe um e-mail válido."),
    phone: z.string().trim().max(40).optional().nullable(),
    corporateName: z.string().trim().min(3, "Informe a razão social."),
    cnpj: z.string().trim().min(14, "Informe o CNPJ completo."),
    stateRegistration: z.string().trim().optional().nullable(),
    municipalRegistration: z.string().trim().optional().nullable(),
    hqAddress: contractAddressSchema,
    representativeName: z.string().trim().min(3, "Informe o nome do representante legal."),
    representativeCpf: z.string().trim().min(11, "Informe o CPF do representante."),
    representativeRg: z.string().trim().min(2, "Informe o RG do representante."),
    representativeRole: z.string().trim().min(2, "Informe o cargo do representante.")
  })
]);

async function assertProjectAccess(
  user: NonNullable<import("fastify").FastifyRequest["agencyUser"]>,
  projectId: string
) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw Object.assign(new Error("Projeto não encontrado."), { statusCode: 404 });
  if (user.role === "ADMIN") return project;
  if (user.role === "FREELANCER" && project.freelancerId === user.id) return project;
  if (user.role === "CLIENT" && project.clientId === user.id) return project;
  throw Object.assign(new Error("Acesso negado."), { statusCode: 403 });
}

function webOrigin(): string {
  const raw = process.env.WEB_ORIGIN?.trim() || env.WEB_ORIGIN;
  return (raw.split(",")[0] ?? "https://www.edersonprogramador.com.br").trim().replace(/\/$/, "");
}

function apiPublicUrl(): string {
  return (process.env.API_PUBLIC_URL?.trim() || env.API_PUBLIC_URL).replace(/\/$/, "");
}

/**
 * Ativa o projeto após pagamento confirmado (admin manual ou webhook do
 * Mercado Pago): ativação, notificação, automação e loyalty num lugar só.
 */
async function confirmAgencyProjectPayment(
  project: { id: string; clientId: string },
  paymentStatus: "PARTIAL" | "PAID",
  log: Parameters<typeof dispatchAutomationEvent>[2]
) {
  let updated = await activateProjectAfterCheckout(project.id);
  if (paymentStatus === "PAID") {
    updated = await prisma.project.update({
      where: { id: project.id },
      data: { paymentStatus: "PAID" },
      include: projectInclude
    });
  }
  const client = await prisma.user.findUnique({ where: { id: project.clientId } });
  await notifyAgencyUser({
    userId: project.clientId,
    projectId: project.id,
    kind: "checkout",
    title: "Pagamento confirmado",
    body: "Sua jornada de desenvolvimento foi liberada. Acompanhe as etapas abaixo."
  });
  dispatchAutomationEvent(
    "checkout.completed",
    {
      user: client
        ? { id: client.id, name: client.name, email: client.email }
        : { id: project.clientId, name: "", email: "" },
      project: {
        id: updated.id,
        title: updated.title,
        packageTier: updated.packageTier,
        clientId: updated.clientId
      }
    },
    log
  );
  if (client) void onCheckoutLoyalty(client.email, client.name);
  return updated;
}

export async function registerAgencyRoutes(app: FastifyInstance) {
  app.addHook("preHandler", async (request, reply) => {
    if (!request.url.startsWith("/agency")) return;
    const pathOnly = request.url.split("?")[0] ?? "";
    if (pathOnly === "/agency/canva/oauth/callback") return;
    const tokenUser = await getAuthUser(request);
    if (!tokenUser) {
      return reply.code(401).send({ message: "Faça login para continuar." });
    }
    const context = tokenUser.authContext ?? "agency";
    const dbUser = await prisma.user.findUnique({ where: { id: tokenUser.id } });
    if (!dbUser || dbUser.status !== "ACTIVE") {
      return reply.code(401).send({ message: "Sessão expirada. Faça login novamente." });
    }
    const user = toAuthUser(dbUser, context);
    try {
      assertAgencySession(user);
    } catch (error) {
      const statusCode = (error as { statusCode?: number }).statusCode ?? 403;
      return reply.code(statusCode).send({ message: (error as Error).message });
    }
    request.agencyUser = user;
  });

  app.get("/agency/packages", async () => ({
    tiers: PACKAGE_TIER_IDS.map((id) => ({
      id,
      ...PACKAGE_TIER_CONFIG[id]
    }))
  }));

  app.get("/agency/dashboard", async (request) => {
    const user = request.agencyUser!;
    if (user.role === "ADMIN") {
      const [leads, projects, freelancers, clients, clientAccounts] = await Promise.all([
        prisma.lead.count(),
        prisma.project.count(),
        prisma.user.count({ where: { role: "FREELANCER" } }),
        prisma.user.count({ where: { role: "CLIENT" } }),
        prisma.user.findMany({
          where: { role: "CLIENT" },
          orderBy: { createdAt: "desc" },
          select: { id: true, name: true, email: true, company: true, createdAt: true }
        })
      ]);
      return {
        role: user.role,
        stats: { leads, projects, freelancers, clients },
        clientAccounts
      };
    }

    if (user.role === "FREELANCER") {
      const projects = await prisma.project.count({ where: { freelancerId: user.id } });
      const inProgress = await prisma.projectPhase.count({
        where: { project: { freelancerId: user.id }, status: "IN_PROGRESS" }
      });
      return { role: user.role, stats: { projects, inProgress } };
    }

    const projects = await prisma.project.count({ where: { clientId: user.id } });
    const awaitingApproval = await prisma.projectPhase.count({
      where: { project: { clientId: user.id }, status: "WAITING_APPROVAL" }
    });
    return { role: user.role, stats: { projects, awaitingApproval } };
  });

  app.get("/agency/leads", async (request, reply) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const leads = await prisma.lead.findMany({
      orderBy: { createdAt: "desc" },
      include: { assignee: { select: { id: true, name: true, email: true } }, project: true }
    });
    return { leads };
  });

  app.patch("/agency/leads/:id", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        status: leadStatusSchema.optional(),
        assigneeId: z.string().nullable().optional(),
        packageTier: tierSchema.optional(),
        liveAttended: z.boolean().optional()
      })
      .parse(request.body);

    const lead = await prisma.lead.update({
      where: { id: params.id },
      data: {
        status: body.status,
        assigneeId: body.assigneeId,
        packageTier: body.packageTier,
        liveAttended: body.liveAttended,
        liveAttendedAt: body.liveAttended === true ? new Date() : body.liveAttended === false ? null : undefined
      }
    });
    return { lead };
  });

  app.post("/agency/leads/:id/convert", async (request, reply) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        clientEmail: z.string().email(),
        projectTitle: z.string().min(3).default("Projeto de desenvolvimento"),
        packageTier: tierSchema.optional()
      })
      .parse(request.body ?? {});

    const lead = await prisma.lead.findUnique({ where: { id: params.id } });
    if (!lead) return reply.code(404).send({ message: "Lead não encontrado." });
    if (lead.projectId) return reply.code(409).send({ message: "Lead já convertido em projeto." });

    const client = await prisma.user.findUnique({ where: { email: body.clientEmail.toLowerCase() } });
    if (!client) {
      return reply.code(400).send({
        message: "Cliente não encontrado. Peça para o cliente criar conta ou crie manualmente."
      });
    }

    const tier = resolvePackageTier(body.packageTier ?? lead.packageTier, "professional");
    const project = await createProjectFromPackage(
      client.id,
      body.projectTitle,
      tier,
      lead.message,
      "immediate"
    );
    await prisma.lead.update({
      where: { id: lead.id },
      data: { status: "WON", projectId: project.id, packageTier: tier }
    });

    void notifyAgencyUser({
      userId: client.id,
      projectId: project.id,
      kind: "project",
      title: "Projeto criado",
      body: `${body.projectTitle} — pacote ${packageTierLabel(tier)}. Acompanhe contrato e checkout na área do cliente.`
    });
    void notifyAgencyAdmins(
      {
        projectId: project.id,
        kind: "lead_converted",
        title: "Lead convertido em projeto",
        body: `${lead.name} virou projeto para ${client.email} (${packageTierLabel(tier)}).`
      },
      request.log
    );
    void upsertMarketingContactProfile({
      email: client.email,
      name: client.name,
      phone: client.phone,
      source: lead.source ?? "lead_convert",
      packageTier: tier
    });
    dispatchAutomationEvent(
      "client.hired",
      {
        lead: {
          id: lead.id,
          name: lead.name,
          email: lead.email,
          phone: lead.phone,
          source: lead.source,
          packageTier: tier,
          message: lead.message,
          status: "WON"
        },
        user: { id: client.id, name: client.name, email: client.email },
        project: { id: project.id, title: body.projectTitle, packageTier: tier, clientId: client.id }
      },
      request.log
    );

    return { project };
  });

  app.get("/agency/projects", async (request) => {
    const user = request.agencyUser!;
    const where =
      user.role === "ADMIN"
        ? {}
        : user.role === "FREELANCER"
          ? { freelancerId: user.id }
          : { clientId: user.id };

    const projects = await prisma.project.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      include: projectInclude
    });
    if (user.role !== "ADMIN") {
      return { projects: sanitizeProjectsForViewer(projects, user) };
    }
    return {
      projects: projects.map((project) => ({
        ...project,
        operationSummary: projectWorkspaceSummary(loadProjectWorkspace(project))
      }))
    };
  });

  app.get("/agency/projects/:id", async (request) => {
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    await assertProjectAccess(user, params.id);
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      include: projectInclude
    });
    if (!project) throw Object.assign(new Error("Projeto não encontrado."), { statusCode: 404 });
    return { project: sanitizeProjectForViewer(project, user) };
  });

  app.get("/agency/projects/:id/launch-operation", async (request) => {
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    await assertProjectAccess(user, params.id);
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        title: true,
        projectWorkspaceJson: true,
        brandingWorkspaceJson: true,
        launchOpCheckedJson: true
      }
    });
    if (!project) throw Object.assign(new Error("Projeto não encontrado."), { statusCode: 404 });
    const workspace = loadProjectWorkspace(project);
    return {
      projectId: project.id,
      projectTitle: project.title,
      checked: workspace.checklist
    };
  });

  app.patch("/agency/projects/:id/launch-operation", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        taskId: z.string().min(3).max(120),
        done: z.boolean()
      })
      .parse(request.body);
    await assertProjectAccess(request.agencyUser!, params.id);
    const workspace = await patchProjectWorkspaceTask(params.id, body.taskId, body.done);
    return { checked: workspace.checklist };
  });

  app.get("/agency/projects/:id/workspace", async (request) => {
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    await assertProjectAccess(user, params.id);
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        title: true,
        projectWorkspaceJson: true,
        brandingWorkspaceJson: true,
        launchOpCheckedJson: true
      }
    });
    if (!project) throw Object.assign(new Error("Projeto não encontrado."), { statusCode: 404 });
    // Cliente/freelancer não recebem segredos de integração nem tokens OAuth.
    const workspace = sanitizeWorkspaceDocument(loadProjectWorkspace(project), user.role);
    return {
      projectId: project.id,
      projectTitle: project.title,
      workspace,
      summary: projectWorkspaceSummary(workspace),
      projections: projectWorkspaceFeedProjections(workspace.fields)
    };
  });

  app.patch("/agency/projects/:id/workspace", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        fieldId: z.string().regex(/^(branding|product|integration|marketing|formula):[a-z0-9:-]+$/i).max(120).optional(),
        value: z.unknown().optional(),
        taskId: z.string().min(3).max(120).optional(),
        done: z.boolean().optional()
      })
      .refine(
        (b) =>
          (b.fieldId != null && b.value !== undefined) ||
          (b.taskId != null && typeof b.done === "boolean"),
        { message: "Informe fieldId+value ou taskId+done." }
      )
      .parse(request.body);
    await assertProjectAccess(request.agencyUser!, params.id);

    let workspace;
    if (body.fieldId != null) {
      workspace = await patchProjectWorkspaceField(
        params.id,
        body.fieldId,
        body.value === undefined ? null : (body.value as import("@ederson-agencia/shared").BrandingFieldValue)
      );
    } else {
      workspace = await patchProjectWorkspaceTask(params.id, body.taskId!, body.done!);
    }

    return {
      workspace,
      summary: projectWorkspaceSummary(workspace),
      projections: projectWorkspaceFeedProjections(workspace.fields),
      data: extractBrandingFields(workspace),
      checked: workspace.checklist
    };
  });

  app.get("/agency/projects/:id/integrations", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    await assertProjectAccess(request.agencyUser!, params.id);
    const token = await ensureProjectWebhookToken(params.id);
    const proto = String(request.headers["x-forwarded-proto"] ?? request.protocol ?? "https");
    const host = String(request.headers["x-forwarded-host"] ?? request.hostname);
    const baseUrl = `${proto}://${host}`.replace(/\/$/, "");
    const providers = ["hotmart", "kiwify", "monetizze", "leadlovers"] as const;
    const webhooks = Object.fromEntries(
      providers.map((provider) => [provider, `${baseUrl}/public/webhooks/${provider}/${token}`])
    ) as Record<(typeof providers)[number], string>;
    return { ingressToken: token, webhooks };
  });

  app.get("/agency/projects/:id/external-events", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    const query = z.object({ limit: z.coerce.number().min(1).max(50).default(20) }).parse(request.query);
    await assertProjectAccess(request.agencyUser!, params.id);
    const events = await prisma.projectExternalEvent.findMany({
      where: { projectId: params.id },
      orderBy: { createdAt: "desc" },
      take: query.limit,
      select: { id: true, provider: true, eventType: true, createdAt: true }
    });
    return { events };
  });

  app.get("/agency/projects/:id/launch-kit", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    await assertProjectAccess(request.agencyUser!, params.id);
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        title: true,
        projectWorkspaceJson: true,
        brandingWorkspaceJson: true,
        launchOpCheckedJson: true
      }
    });
    if (!project) throw Object.assign(new Error("Projeto não encontrado."), { statusCode: 404 });
    const workspace = loadProjectWorkspace(project);
    return {
      projectId: project.id,
      projectTitle: project.title,
      export: buildLaunchKitExport(workspace, project.title),
      templates: renderAllLaunchTemplates(workspace.fields),
      leadlovers: buildLeadloversBlueprint(workspace.fields),
      hotmart: buildHotmartProductDraft(workspace.fields)
    };
  });

  app.post("/agency/projects/:id/launch-page/publish", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        slug: z.string().min(3).max(80).regex(/^[a-z0-9-]+$/).optional(),
        unpublish: z.boolean().optional()
      })
      .parse(request.body ?? {});
    await assertProjectAccess(request.agencyUser!, params.id);

    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        title: true,
        launchPublicSlug: true,
        projectWorkspaceJson: true,
        brandingWorkspaceJson: true,
        launchOpCheckedJson: true
      }
    });
    if (!project) throw Object.assign(new Error("Projeto não encontrado."), { statusCode: 404 });

    if (body.unpublish) {
      await prisma.project.update({
        where: { id: params.id },
        data: { launchPagePublished: false }
      });
      return { published: false, slug: project.launchPublicSlug };
    }

    const workspace = loadProjectWorkspace(project);
    const snapshot = buildLaunchPageSnapshot(workspace);
    const slug = body.slug ?? project.launchPublicSlug ?? slugifyLaunchTitle(project.title, project.id);

    const clash = await prisma.project.findFirst({
      where: { launchPublicSlug: slug, NOT: { id: params.id } }
    });
    if (clash) {
      throw Object.assign(new Error("Slug já em uso por outro projeto."), { statusCode: 409 });
    }

    await prisma.project.update({
      where: { id: params.id },
      data: {
        launchPublicSlug: slug,
        launchPagePublished: true,
        launchPageJson: snapshot as Prisma.InputJsonValue
      }
    });

    const origin = env.WEB_ORIGIN.split(",")[0]?.trim() || "http://localhost:5174";
    return {
      published: true,
      slug,
      publicPath: `/l/${slug}`,
      publicUrl: `${origin.replace(/\/$/, "")}/l/${slug}`,
      snapshot
    };
  });

  app.post("/agency/projects/:id/launch-kit/send-email", async (request, reply) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        templateId: z.enum(["email-ppl-confirm", "email-cpl1-invite", "email-cart-open"]),
        to: z.string().email()
      })
      .parse(request.body);
    await assertProjectAccess(request.agencyUser!, params.id);
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: { projectWorkspaceJson: true, brandingWorkspaceJson: true, launchOpCheckedJson: true }
    });
    if (!project) throw Object.assign(new Error("Projeto não encontrado."), { statusCode: 404 });
    const workspace = loadProjectWorkspace(project);
    const result = await sendLaunchTemplateEmail({
      to: body.to,
      templateId: body.templateId as LaunchTemplateId,
      fields: workspace.fields,
      log: request.log
    });
    return reply.send(result);
  });

  app.post("/agency/projects/:id/sync/hotmart", async (request, reply) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    await assertProjectAccess(request.agencyUser!, params.id);
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: { projectWorkspaceJson: true, brandingWorkspaceJson: true, launchOpCheckedJson: true }
    });
    if (!project) throw Object.assign(new Error("Projeto não encontrado."), { statusCode: 404 });
    const workspace = loadProjectWorkspace(project);
    try {
      const result = await pushHotmartProductDraft(workspace.fields);
      return result;
    } catch (err) {
      const statusCode = (err as { statusCode?: number }).statusCode ?? 502;
      return reply.code(statusCode).send({ message: (err as Error).message });
    }
  });

  app.post("/agency/projects/:id/sync/leadlovers", async (request, reply) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    await assertProjectAccess(request.agencyUser!, params.id);
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        title: true,
        projectWorkspaceJson: true,
        brandingWorkspaceJson: true,
        launchOpCheckedJson: true
      }
    });
    if (!project) throw Object.assign(new Error("Projeto não encontrado."), { statusCode: 404 });
    const workspace = loadProjectWorkspace(project);
    const blueprint = buildLeadloversBlueprint(workspace.fields);
    const token =
      typeof workspace.fields["integration:leadlovers:api-token"] === "string"
        ? workspace.fields["integration:leadlovers:api-token"].trim()
        : "";

    const apiUrl = env.LEADLOVERS_API_URL?.trim();
    if (!apiUrl || !token) {
      return {
        mode: "dry_run" as const,
        message:
          "Configure integration:leadlovers:api-token no workspace e LEADLOVERS_API_URL no servidor para push real.",
        blueprint
      };
    }

    try {
      const res = await fetch(`${apiUrl.replace(/\/$/, "")}/automations/import`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(blueprint)
      });
      if (!res.ok) {
        const text = await res.text();
        return reply.code(502).send({
          message: "Leadlovers recusou o sync.",
          status: res.status,
          body: text.slice(0, 500)
        });
      }
      const data = await res.json().catch(() => ({}));
      return { mode: "pushed" as const, blueprint, response: data };
    } catch (err) {
      return reply.code(502).send({ message: (err as Error).message });
    }
  });

  app.get("/agency/projects/:id/branding-workspace", async (request) => {
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    await assertProjectAccess(user, params.id);
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        title: true,
        projectWorkspaceJson: true,
        brandingWorkspaceJson: true,
        launchOpCheckedJson: true
      }
    });
    if (!project) throw Object.assign(new Error("Projeto não encontrado."), { statusCode: 404 });
    const workspace = loadProjectWorkspace(project);
    return {
      projectId: project.id,
      projectTitle: project.title,
      data: extractBrandingFields(workspace)
    };
  });

  app.patch("/agency/projects/:id/branding-workspace", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        fieldId: z.string().regex(/^(branding|product|integration):[a-z0-9:-]+$/i).max(120),
        value: z.unknown()
      })
      .parse(request.body);
    await assertProjectAccess(request.agencyUser!, params.id);
    const workspace = await patchProjectWorkspaceField(
      params.id,
      body.fieldId,
      body.value === null ? null : (body.value as import("@ederson-agencia/shared").BrandingFieldValue)
    );
    return { data: extractBrandingFields(workspace) };
  });

  app.post("/agency/projects/:id/branding-workspace/upload", async (request, reply) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    await assertProjectAccess(request.agencyUser!, params.id);

    let fieldId = "";
    let filePart: Awaited<ReturnType<typeof request.file>> | null = null;

    for await (const part of request.parts()) {
      if (part.type === "file" && part.fieldname === "file") {
        filePart = part;
      } else if (part.type === "field" && part.fieldname === "fieldId") {
        fieldId = String(part.value ?? "");
      }
    }

    if (!filePart) {
      return reply.code(400).send({ message: "Envie um arquivo (campo file)." });
    }
    if (!/^branding:[a-z0-9:-]+$/i.test(fieldId)) {
      return reply.code(400).send({ message: "fieldId inválido." });
    }

    try {
      const asset = await saveBrandingUpload(
        params.id,
        fieldId,
        filePart.mimetype,
        filePart.filename,
        filePart.file
      );
      return { asset };
    } catch (error) {
      const statusCode = (error as { statusCode?: number }).statusCode ?? 400;
      return reply.code(statusCode).send({ message: (error as Error).message });
    }
  });

  app.post("/agency/projects", async (request, reply) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const body = z
      .object({
        clientId: z.string(),
        title: z.string().min(3),
        description: z.string().optional(),
        freelancerId: z.string().optional(),
        packageTier: tierSchema.default("professional")
      })
      .parse(request.body);

    let project = await createProjectFromPackage(
      body.clientId,
      body.title,
      body.packageTier,
      body.description,
      "immediate"
    );
    if (body.freelancerId) {
      project = await prisma.project.update({
        where: { id: project.id },
        data: { freelancerId: body.freelancerId },
        include: projectInclude
      });
      void notifyAgencyUser({
        userId: body.freelancerId,
        projectId: project.id,
        kind: "assignment",
        title: "Você foi alocado em um projeto",
        body: project.title
      });
    }
    void notifyAgencyUser({
      userId: body.clientId,
      projectId: project.id,
      kind: "project",
      title: "Novo projeto aberto",
      body: `${body.title} — pacote ${packageTierLabel(body.packageTier)}.`
    });
    const client = await prisma.user.findUnique({ where: { id: body.clientId } });
    if (client) {
      void upsertMarketingContactProfile({
        email: client.email,
        name: client.name,
        phone: client.phone,
        source: "admin_project",
        packageTier: body.packageTier
      });
      dispatchAutomationEvent(
        "client.hired",
        {
          user: { id: client.id, name: client.name, email: client.email },
          project: { id: project.id, title: body.title, packageTier: body.packageTier, clientId: client.id }
        },
        request.log
      );
    }
    return reply.code(201).send({ project });
  });

  app.patch("/agency/projects/:id", async (request) => {
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        status: z.enum(["DRAFT", "ACTIVE", "PAUSED", "COMPLETED", "CANCELLED"]).optional(),
        paymentStatus: z.enum(["PENDING", "PARTIAL", "PAID"]).optional(),
        freelancerId: z.string().nullable().optional()
      })
      .parse(request.body);

    await assertProjectAccess(user, params.id);
    const project = await prisma.project.findUnique({ where: { id: params.id } });
    if (!project) throw Object.assign(new Error("Projeto não encontrado."), { statusCode: 404 });

    if (user.role === "FREELANCER" && project.freelancerId !== user.id) {
      throw Object.assign(new Error("Acesso negado."), { statusCode: 403 });
    }
    if (user.role === "CLIENT" && project.clientId !== user.id) {
      throw Object.assign(new Error("Acesso negado."), { statusCode: 403 });
    }
    // Status, pagamento e alocação são decisões do admin: cliente/freelancer
    // não ativam nem concluem o próprio projeto por esta rota.
    if (
      user.role !== "ADMIN" &&
      (body.freelancerId !== undefined || body.paymentStatus !== undefined || body.status !== undefined)
    ) {
      throw Object.assign(new Error("Acesso negado."), { statusCode: 403 });
    }

    const updated = await prisma.project.update({
      where: { id: params.id },
      data: body,
      include: projectInclude
    });
    if (body.freelancerId && body.freelancerId !== project.freelancerId) {
      void notifyAgencyUser({
        userId: body.freelancerId,
        projectId: project.id,
        kind: "assignment",
        title: "Alocação em projeto",
        body: `Você foi designado para ${project.title}.`
      });
    }
    return { project: sanitizeProjectForViewer(updated, user) };
  });

  app.post("/agency/projects/:id/upgrade-requests", async (request, reply) => {
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        toTier: tierSchema,
        clientMessage: z.string().max(2000).optional()
      })
      .parse(request.body);

    const project = await assertProjectAccess(user, params.id);
    if (user.role !== "CLIENT" || project.clientId !== user.id) {
      return reply.code(403).send({ message: "Somente o cliente pode solicitar upgrade." });
    }

    const current = resolvePackageTier(project.packageTier, "professional");
    const allowed = nextUpgradeTier(current);
    if (!allowed || body.toTier !== allowed) {
      return reply.code(400).send({
        message: allowed
          ? `Upgrade disponível apenas para o pacote ${PACKAGE_TIER_CONFIG[allowed].name}.`
          : "Seu pacote já é o mais completo."
      });
    }

    const pending = await prisma.projectUpgradeRequest.findFirst({
      where: { projectId: project.id, status: "PENDING" }
    });
    if (pending) {
      return reply.code(409).send({ message: "Já existe uma solicitação de upgrade em análise." });
    }

    const upgrade = await prisma.projectUpgradeRequest.create({
      data: {
        projectId: project.id,
        fromTier: current,
        toTier: body.toTier,
        clientMessage: body.clientMessage?.trim()
      }
    });
    void notifyAgencyAdmins(
      {
        projectId: project.id,
        kind: "upgrade_request",
        title: "Solicitação de upgrade",
        body: `${project.title}: ${packageTierLabel(current)} → ${packageTierLabel(body.toTier)}.`
      },
      request.log
    );
    dispatchAutomationEvent(
      "upgrade.requested",
      {
        project: { id: project.id, title: project.title, packageTier: current, clientId: project.clientId },
        meta: { fromTier: current, toTier: body.toTier, upgradeId: upgrade.id }
      },
      request.log
    );
    return reply.code(201).send({ upgrade });
  });

  app.patch("/agency/upgrade-requests/:id", async (request, reply) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        status: z.enum(["APPROVED", "REJECTED"]),
        adminNote: z.string().max(2000).optional()
      })
      .parse(request.body);

    const row = await prisma.projectUpgradeRequest.findUnique({ where: { id: params.id } });
    if (!row) return reply.code(404).send({ message: "Solicitação não encontrada." });
    if (row.status !== "PENDING") return reply.code(409).send({ message: "Solicitação já foi analisada." });

    if (body.status === "APPROVED") {
      await applyApprovedUpgrade(row.projectId, row.toTier as PackageTierId);
    }

    const upgrade = await prisma.projectUpgradeRequest.update({
      where: { id: params.id },
      data: { status: body.status, adminNote: body.adminNote?.trim() }
    });
    const project = await prisma.project.findUnique({
      where: { id: row.projectId },
      include: projectInclude
    });
    if (project?.clientId) {
      const approved = body.status === "APPROVED";
      void notifyAgencyUser({
        userId: project.clientId,
        projectId: project.id,
        kind: "upgrade_response",
        title: approved ? "Upgrade aprovado" : "Upgrade não aprovado",
        body: approved
          ? `Seu projeto passou para ${packageTierLabel(row.toTier as PackageTierId)}.`
          : body.adminNote?.trim() || "Entre em contato com a equipe para mais detalhes."
      });
    }
    dispatchAutomationEvent(
      "upgrade.resolved",
      {
        project: project
          ? { id: project.id, title: project.title, packageTier: project.packageTier, clientId: project.clientId }
          : { id: row.projectId, title: "", packageTier: row.toTier, clientId: null },
        meta: { status: body.status, fromTier: row.fromTier, toTier: row.toTier, upgradeId: row.id }
      },
      request.log
    );
    return { upgrade, project };
  });

  app.patch("/agency/phases/:id", async (request) => {
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        status: phaseStatusSchema.optional(),
        notes: z.string().optional()
      })
      .parse(request.body);

    const phase = await prisma.projectPhase.findUnique({
      where: { id: params.id },
      include: { project: true }
    });
    if (!phase) throw Object.assign(new Error("Fase não encontrada."), { statusCode: 404 });

    const { project } = phase;
    const isAdmin = user.role === "ADMIN";
    const isFreelancer = user.role === "FREELANCER" && project.freelancerId === user.id;
    const isClient = user.role === "CLIENT" && project.clientId === user.id;

    if (!isAdmin && !isFreelancer && !isClient) {
      throw Object.assign(new Error("Acesso negado."), { statusCode: 403 });
    }

    if (isClient && body.status && !["WAITING_APPROVAL", "APPROVED"].includes(body.status)) {
      throw Object.assign(new Error("Cliente só pode aprovar fases em validação."), { statusCode: 403 });
    }
    if (isClient && body.status === "APPROVED") {
      if (phase.status !== "WAITING_APPROVAL") {
        throw Object.assign(new Error("Esta fase não está aguardando aprovação."), { statusCode: 400 });
      }
    }
    if ((isFreelancer || isAdmin) && body.status === "WAITING_APPROVAL") {
      const open = await prisma.projectPhaseDeliverable.count({
        where: { phaseId: phase.id, status: { not: "DONE" } }
      });
      if (open > 0) {
        throw Object.assign(new Error("Conclua os entregáveis antes de solicitar aprovação."), {
          statusCode: 400
        });
      }
    }

    const updated = await prisma.projectPhase.update({
      where: { id: params.id },
      data: {
        status: body.status,
        notes: body.notes,
        approvedAt: body.status === "APPROVED" ? new Date() : undefined
      },
      include: { deliverables: { orderBy: { sortOrder: "asc" } } }
    });

    const phasePayload = {
      projectId: project.id,
      kind: "phase" as const,
      title: `Etapa: ${phase.label}`,
      body: `Situação: ${body.status?.replace(/_/g, " ") ?? "atualizada"}.`
    };

    if (body.status && (isAdmin || isFreelancer) && project.clientId) {
      await notifyAgencyUser({
        userId: project.clientId,
        ...phasePayload
      });
    }

    if (body.status === "WAITING_APPROVAL" && (isAdmin || isFreelancer)) {
      void notifyAgencyAdmins(
        {
          ...phasePayload,
          title: "Aprovação de etapa solicitada",
          body: `${project.title} — ${phase.label} aguarda o cliente.`
        },
        request.log
      );
    }

    if (body.status === "APPROVED" && isClient) {
      void notifyAgencyAdmins(
        {
          ...phasePayload,
          title: "Cliente aprovou etapa",
          body: `${project.title} — ${phase.label} liberada para seguir.`
        },
        request.log
      );
      if (project.freelancerId) {
        void notifyAgencyUser({
          userId: project.freelancerId,
          ...phasePayload,
          title: "Etapa aprovada pelo cliente",
          body: `${phase.label} — pode avançar a entrega.`
        });
      }
    }

    if (body.status === "APPROVED") {
      const next = await prisma.projectPhase.findFirst({
        where: { projectId: project.id, sortOrder: phase.sortOrder + 1 }
      });
      if (next && next.status === "PENDING") {
        await prisma.projectPhase.update({
          where: { id: next.id },
          data: { status: "IN_PROGRESS" }
        });
      }
    }

    if (body.status) {
      dispatchAutomationEvent(
        "phase.updated",
        {
          project: { id: project.id, title: project.title, packageTier: project.packageTier, clientId: project.clientId },
          meta: { phaseId: phase.id, phaseLabel: phase.label, status: body.status }
        },
        request.log
      );
    }

    return { phase: updated };
  });

  app.patch("/agency/deliverables/:id", async (request) => {
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        status: deliverableStatusSchema.optional(),
        feedbackNote: z.string().max(2000).optional()
      })
      .parse(request.body);

    const deliverable = await prisma.projectPhaseDeliverable.findUnique({
      where: { id: params.id },
      include: { phase: { include: { project: true } } }
    });
    if (!deliverable) throw Object.assign(new Error("Entregável não encontrado."), { statusCode: 404 });

    const { project } = deliverable.phase;
    const isAdmin = user.role === "ADMIN";
    const isFreelancer = user.role === "FREELANCER" && project.freelancerId === user.id;

    if (!isAdmin && !isFreelancer) {
      throw Object.assign(new Error("Acesso negado."), { statusCode: 403 });
    }

    const updated = await prisma.projectPhaseDeliverable.update({
      where: { id: params.id },
      data: {
        status: body.status,
        feedbackNote: body.feedbackNote?.trim(),
        completedAt: body.status === "DONE" ? new Date() : undefined
      }
    });

    if (body.status === "DONE" && project.clientId) {
      const deliverablePayload = {
        projectId: project.id,
        kind: "deliverable" as const,
        title: "Entregável concluído",
        body: `${deliverable.label} foi marcado como concluído pela equipe.`
      };
      await notifyAgencyUser({
        userId: project.clientId,
        ...deliverablePayload
      });
      void notifyAgencyAdmins(
        {
          ...deliverablePayload,
          body: `${project.title}: ${deliverable.label} concluído.`
        },
        request.log
      );
      dispatchAutomationEvent(
        "deliverable.done",
        {
          project: {
            id: project.id,
            title: project.title,
            packageTier: project.packageTier,
            clientId: project.clientId
          },
          meta: {
            deliverableId: deliverable.id,
            deliverableLabel: deliverable.label,
            phaseId: deliverable.phaseId
          }
        },
        request.log
      );
    }

    return { deliverable: updated };
  });

  async function listAgencyAccounts(roleFilter?: "CLIENT" | "FREELANCER") {
    return prisma.user.findMany({
      where: roleFilter ? { role: roleFilter } : { role: { in: ["CLIENT", "FREELANCER"] } },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, email: true, role: true, company: true, github: true, createdAt: true }
    });
  }

  app.get("/agency/clients", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const clients = await listAgencyAccounts("CLIENT");
    return { clients };
  });

  app.get("/agency/users", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const role = z.enum(["CLIENT", "FREELANCER"]).optional().parse((request.query as { role?: string }).role);
    const users = await listAgencyAccounts(role);
    return { users };
  });

  app.get("/agency/client/funnel", async (request) => {
    requireClientRole(request.agencyUser ?? null);
    const user = request.agencyUser!;
    return resolveClientFunnelState(user.id, user.email, user.name);
  });

  app.post("/agency/client/funnel/sync-lead", async (request) => {
    requireClientRole(request.agencyUser ?? null);
    const user = request.agencyUser!;
    const lead = await ensureClientFunnelLead(user.id, user.email, user.name);
    return {
      ok: true,
      lead: {
        id: lead.id,
        source: lead.source,
        liveAttended: lead.liveAttended,
        email: lead.email
      }
    };
  });

  app.post("/agency/client/confirm-live", async (request, reply) => {
    requireClientRole(request.agencyUser ?? null);
    const user = request.agencyUser!;
    z.object({ attendedLiveConfirm: z.literal(true) }).parse(request.body);

    let lead = await ensureClientFunnelLead(user.id, user.email, user.name);
    const funnelConfig = await getAgencyFunnelConfigRow();
    if (
      !funnelConfig.livePublished &&
      lead.source !== "seed_launch" &&
      lead.source !== "cadastro" &&
      lead.source !== "portal"
    ) {
      return reply.code(403).send({
        message: "A live ainda não foi publicada pelo administrador. Peça liberação ou aguarde a aula."
      });
    }

    lead = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        userId: user.id,
        liveAttended: true,
        liveAttendedAt: new Date(),
        status: lead.status === "NEW" ? "QUALIFIED" : lead.status
      }
    });

    return { ok: true, lead: { id: lead.id, liveAttended: lead.liveAttended } };
  });

  app.post("/agency/client/hire", async (request, reply) => {
    requireClientRole(request.agencyUser ?? null);
    const user = request.agencyUser!;
    const body = z.object({ packageTier: tierSchema }).parse(request.body);

    const lead = await ensureClientFunnelLead(user.id, user.email, user.name);

    if (!lead.liveAttended) {
      return reply.code(403).send({
        message:
          "Participação na live ainda não confirmada. Confirme na área do cliente ou peça liberação ao administrador."
      });
    }

    const existingOpen = await prisma.project.findFirst({
      where: {
        clientId: user.id,
        OR: [
          { contractStatus: "PENDING_SIGNATURE" },
          { status: "AWAITING_CHECKOUT" },
          { status: "ACTIVE" }
        ]
      }
    });
    if (existingOpen) {
      return reply.code(409).send({
        message: "Você já tem uma contratação em andamento.",
        projectId: existingOpen.id
      });
    }

    const configRow = await getAgencyFunnelConfigRow();
    const pricing = tierPricingFromConfig(configRow, body.packageTier);
    const tier = pricing.tier;
    const title = `App do Zero ao Lançamento — ${user.company ?? user.name}`;
    let project = await createProjectFromPackage(user.id, title, tier, lead.message, "await_contract");
    project = await prisma.project.update({
      where: { id: project.id },
      data: {
        totalValueCents: pricing.totalValueCents,
        entryValueCents: pricing.entryValueCents
      },
      include: projectInclude
    });

    await prisma.lead.update({
      where: { id: lead.id },
      data: { packageTier: tier, status: "WON", projectId: project.id }
    });

    void notifyAgencyAdmins(
      {
        projectId: project.id,
        kind: "hire",
        title: "Nova contratação (funil)",
        body: `${user.name} escolheu ${packageTierLabel(tier)}. Aguardando assinatura do contrato.`
      },
      request.log
    );
    void upsertMarketingContactProfile({
      email: user.email,
      name: user.name,
      phone: user.phone ?? null,
      source: "client_hire",
      packageTier: tier
    });
    dispatchAutomationEvent(
      "client.hired",
      {
        lead: {
          id: lead.id,
          name: lead.name ?? user.name,
          email: lead.email,
          phone: lead.phone,
          source: lead.source,
          packageTier: tier,
          message: lead.message,
          status: "WON"
        },
        user: { id: user.id, name: user.name, email: user.email },
        project: { id: project.id, title: project.title, packageTier: tier, clientId: user.id }
      },
      request.log
    );

    const pkg = resolveFunnelPackages(configRow).find((p) => p.id === tier);
    return reply.code(201).send({
      project: sanitizeProjectForViewer(project, user),
      contractSummary: pkg?.contractSummary ?? contractSummaryForTier(tier)
    });
  });

  app.post("/agency/projects/:id/sign-contract", async (request, reply) => {
    requireClientRole(request.agencyUser ?? null);
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        acceptTerms: z.literal(true, { errorMap: () => ({ message: "Aceite os termos do contrato." }) }),
        partyDetails: contractPartyDetailsSchema
      })
      .parse(request.body);

    const project = await prisma.project.findUnique({ where: { id: params.id } });
    if (!project || project.clientId !== user.id) {
      return reply.code(404).send({ message: "Projeto não encontrado." });
    }
    if (project.contractStatus !== "PENDING_SIGNATURE") {
      return reply.code(400).send({ message: "Este projeto não está aguardando assinatura." });
    }

    const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
    const email = (dbUser?.email ?? user.email).trim().toLowerCase();
    const partyDetails = normalizePartyDetails({
      ...body.partyDetails,
      email,
      phone: body.partyDetails.phone?.trim() || null
    });
    const validationError = validatePartyDetails(partyDetails);
    if (validationError) {
      return reply.code(400).send({ message: validationError });
    }

    const funnelConfigRow = await getAgencyFunnelConfigRow();
    const funnelPublic = funnelConfigPublicDto(funnelConfigRow);
    const tier = parsePackageTier(project.packageTier) ?? "professional";
    const fallbackClauses = contractSummaryForTier(tier).clauses;

    const updated = await recordContractSignature(project.id, partyDetails, {
      intro: funnelPublic.contract.intro,
      clauses: funnelPublic.contract.clauses.length ? funnelPublic.contract.clauses : fallbackClauses
    });

    if (dbUser && partyDetails.phone?.trim() && !dbUser.phone) {
      await prisma.user.update({
        where: { id: user.id },
        data: { phone: partyDetails.phone.trim() }
      });
    }
    if (dbUser && partyDetails.kind === "pj") {
      const company = sanitizeContractCompany(partyDetails.corporateName);
      if (company && !sanitizeContractCompany(dbUser.company)) {
        await prisma.user.update({
          where: { id: user.id },
          data: { company }
        });
      }
    }
    try {
      await notifyAgencyUser({
        userId: user.id,
        projectId: project.id,
        kind: "contract",
        title: "Contrato assinado",
        body: "Prossiga para o checkout (entrada) para liberar a jornada de desenvolvimento."
      });
      void notifyAgencyAdmins(
        {
          projectId: project.id,
          kind: "contract",
          title: "Contrato assinado pelo cliente",
          body: `${project.title} — liberar checkout se necessário.`
        },
        request.log
      );
    } catch (notifyError) {
      request.log.warn({ err: notifyError, projectId: project.id }, "Falha ao criar notificação pós-assinatura");
    }
    dispatchAutomationEvent(
      "contract.signed",
      {
        user: { id: user.id, name: user.name, email },
        project: {
          id: updated.id,
          title: updated.title,
          packageTier: updated.packageTier,
          clientId: updated.clientId
        }
      },
      request.log
    );
    return {
      project: sanitizeProjectForViewer(updated, user),
      contractVersion: AGENCY_CONTRACT_VERSION,
      message: "Contrato assinado. Continue para o checkout."
    };
  });

  /**
   * Cliente declara que pagou (ex.: Pix manual). NÃO ativa o projeto nem
   * marca como pago: registra checkoutRequestedAt e aguarda confirmação do
   * admin/provedor em POST /agency/projects/:id/confirm-payment.
   * Contrato: resposta mantém { project, message } e adiciona
   * paymentConfirmationPending: true; project.status segue AWAITING_CHECKOUT
   * e paymentStatus segue PENDING até a confirmação.
   */
  app.post("/agency/projects/:id/complete-checkout", async (request, reply) => {
    requireClientRole(request.agencyUser ?? null);
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    z.object({ acknowledgePayment: z.literal(true) }).parse(request.body);

    const project = await prisma.project.findUnique({ where: { id: params.id } });
    if (!project || project.clientId !== user.id) {
      return reply.code(404).send({ message: "Projeto não encontrado." });
    }
    if (project.contractStatus !== "SIGNED") {
      return reply.code(400).send({ message: "Assine o contrato antes do checkout." });
    }
    if (project.status === "ACTIVE") {
      return reply.code(409).send({ message: "Projeto já ativo." });
    }
    if (project.status !== "AWAITING_CHECKOUT") {
      return reply.code(400).send({ message: "Este projeto não está aguardando checkout." });
    }

    const alreadyRequested = Boolean(project.checkoutRequestedAt);
    const updated = alreadyRequested
      ? await prisma.project.findUnique({ where: { id: project.id }, include: projectInclude })
      : await prisma.project.update({
          where: { id: project.id },
          data: { checkoutRequestedAt: new Date() },
          include: projectInclude
        });
    if (!updated) {
      return reply.code(404).send({ message: "Projeto não encontrado." });
    }

    if (!alreadyRequested) {
      await notifyAgencyUser({
        userId: user.id,
        projectId: project.id,
        kind: "checkout",
        title: "Pagamento em conferência",
        body: "Recebemos sua confirmação de pagamento. Assim que conferirmos, sua jornada é liberada."
      });
      void notifyAgencyAdmins(
        {
          projectId: project.id,
          kind: "checkout",
          title: "Pagamento aguardando confirmação",
          body: `${updated.title} — cliente declarou pagamento; confira e confirme para ativar.`
        },
        request.log
      );
    }
    return {
      project: sanitizeProjectForViewer(updated, user),
      paymentConfirmationPending: true,
      message: "Pagamento registrado. Aguardando confirmação da equipe para liberar o projeto."
    };
  });

  /**
   * Confirmação de pagamento pelo admin (conferência manual do Pix ou
   * retorno de provedor): só aqui o projeto é ativado e marcado como pago
   * parcial. Idempotente em relação a projeto já ativo (409).
   */
  app.post("/agency/projects/:id/confirm-payment", async (request, reply) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = z
      .object({
        paymentStatus: z.enum(["PARTIAL", "PAID"]).default("PARTIAL"),
        note: z.string().max(500).optional()
      })
      .parse(request.body ?? {});

    const project = await prisma.project.findUnique({ where: { id: params.id } });
    if (!project) {
      return reply.code(404).send({ message: "Projeto não encontrado." });
    }

    const updated = await confirmAgencyProjectPayment(project, body.paymentStatus, request.log);
    return {
      project: updated,
      message: "Pagamento confirmado. Projeto ativo."
    };
  });

  /**
   * Checkout Mercado Pago da entrada do projeto (valor do servidor:
   * entryValueCents). Só gera a preferência; ativação apenas pelo webhook
   * com pagamento aprovado e valor conferido. Pix manual segue como fallback.
   */
  app.post("/agency/projects/:id/checkout/mercadopago", async (request, reply) => {
    requireClientRole(request.agencyUser ?? null);
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    const settings = mercadoPagoConfig();
    if (!settings || !apiPublicUrl().startsWith("https://") || !webOrigin().startsWith("https://")) {
      return reply.code(503).send({ message: "Pagamento temporariamente indisponível." });
    }
    const project = await prisma.project.findUnique({ where: { id: params.id } });
    if (!project || project.clientId !== user.id) {
      return reply.code(404).send({ message: "Projeto não encontrado." });
    }
    if (project.contractStatus !== "SIGNED") {
      return reply.code(400).send({ message: "Assine o contrato antes do checkout." });
    }
    if (project.status === "ACTIVE") {
      return reply.code(409).send({ message: "Projeto já ativo." });
    }
    if (project.status !== "AWAITING_CHECKOUT") {
      return reply.code(400).send({ message: "Este projeto não está aguardando checkout." });
    }
    if (!Number.isSafeInteger(project.entryValueCents) || project.entryValueCents < 100) {
      return reply.code(400).send({ message: "Valor da entrada não configurado para este projeto." });
    }
    const checkoutUrl = await createMercadoPagoPreference({
      accessToken: settings.accessToken,
      externalReference: `agency:${project.id}`,
      notificationUrl: `${apiPublicUrl()}/public/agency/mercadopago/webhook`,
      backUrls: {
        success: `${webOrigin()}/agencia?payment=approved`,
        pending: `${webOrigin()}/agencia?payment=pending`,
        failure: `${webOrigin()}/agencia?payment=failure`
      },
      items: [{ title: `Entrada do projeto: ${project.title}`.slice(0, 200), quantity: 1, unitPriceCents: project.entryValueCents }],
      payerEmail: user.email
    });
    if (!project.checkoutRequestedAt) {
      await prisma.project.update({ where: { id: project.id }, data: { checkoutRequestedAt: new Date() } });
      void notifyAgencyAdmins(
        {
          projectId: project.id,
          kind: "checkout",
          title: "Checkout Mercado Pago gerado",
          body: `${project.title} — cliente gerou o checkout da entrada; ativação automática após pagamento aprovado.`
        },
        request.log
      );
    }
    return { checkoutUrl };
  });

  /**
   * Webhook Mercado Pago da agência: assinatura válida + pagamento aprovado
   * consultado na API + valor/moeda conferidos => ativa o projeto.
   * Idempotente: projeto já ativo responde ok sem repetir efeitos.
   */
  app.post("/public/agency/mercadopago/webhook", async (request, reply) => {
    const settings = mercadoPagoConfig();
    if (!settings) return reply.code(503).send({ message: "Pagamento indisponível." });
    const query = (request.query ?? {}) as Record<string, unknown>;
    const body = (request.body ?? {}) as { type?: unknown; data?: { id?: unknown } };
    const dataIdRaw = query["data.id"] ?? body.data?.id;
    const dataId = dataIdRaw === undefined || dataIdRaw === null ? undefined : String(dataIdRaw);
    const valid = verifyMercadoPagoWebhookSignature({
      secret: settings.webhookSecret,
      xSignature: request.headers["x-signature"] as string | undefined,
      xRequestId: request.headers["x-request-id"] as string | undefined,
      dataId
    });
    if (!valid) return reply.code(401).send({ message: "Assinatura inválida." });
    const type = typeof query.type === "string" ? query.type : body.type;
    if (type !== undefined && type !== "payment") return { ok: true, ignored: true };
    if (!dataId || !/^\d{1,32}$/.test(dataId)) return reply.code(400).send({ message: "Notificação inválida." });

    const payment = await getMercadoPagoPayment({ accessToken: settings.accessToken, paymentId: dataId });
    if (payment.status !== "approved") return { ok: true, ignored: true };
    const projectId = payment.externalReference?.startsWith("agency:")
      ? payment.externalReference.slice("agency:".length)
      : null;
    if (!projectId) return reply.code(400).send({ message: "Pagamento sem referência de projeto." });
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) return reply.code(404).send({ message: "Projeto não encontrado." });
    if (project.status === "ACTIVE") return { ok: true, alreadyActive: true };
    if (project.contractStatus !== "SIGNED" || project.status !== "AWAITING_CHECKOUT") {
      request.log.warn({ paymentId: payment.id, projectId }, "Pagamento Mercado Pago para projeto fora do checkout");
      return reply.code(400).send({ message: "Projeto não está aguardando checkout." });
    }
    if (payment.currencyId !== "BRL" || payment.amountCents !== project.entryValueCents) {
      request.log.warn({ paymentId: payment.id, projectId }, "Pagamento Mercado Pago com valor/moeda divergente da entrada do projeto");
      return reply.code(400).send({ message: "Pagamento não confirmado." });
    }
    const paymentStatus = project.entryValueCents >= project.totalValueCents ? "PAID" : "PARTIAL";
    try {
      await confirmAgencyProjectPayment(project, paymentStatus, request.log);
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode === 409) return { ok: true, alreadyActive: true };
      throw error;
    }
    return { ok: true };
  });

  app.get("/agency/notifications", async (request) => {
    const user = request.agencyUser!;
    const [rows, unreadCount] = await Promise.all([
      prisma.agencyNotification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 50
      }),
      unreadNotificationCount(user.id)
    ]);
    return { notifications: rows, unreadCount };
  });

  app.post("/agency/notifications/mark-all-read", async (request) => {
    const user = request.agencyUser!;
    await prisma.agencyNotification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() }
    });
    return { ok: true };
  });

  app.patch("/agency/notifications/:id/read", async (request, reply) => {
    const user = request.agencyUser!;
    const params = z.object({ id: z.string() }).parse(request.params);
    const row = await prisma.agencyNotification.findUnique({ where: { id: params.id } });
    if (!row || row.userId !== user.id) {
      return reply.code(404).send({ message: "Notificação não encontrada." });
    }
    const updated = await prisma.agencyNotification.update({
      where: { id: params.id },
      data: { readAt: new Date() }
    });
    return { notification: updated };
  });

  const funnelConfigPatchSchema = z.object({
    livePublished: z.boolean().optional(),
    liveTitle: z.string().min(3).max(200).optional(),
    liveSubtitle: z.string().max(500).optional().nullable(),
    liveScheduledAt: z.string().datetime().optional().nullable(),
    liveStreamUrl: z.string().url().optional().nullable().or(z.literal("")),
    liveReplayUrl: z.string().url().optional().nullable().or(z.literal("")),
    packagesJson: z.record(z.any()).optional().nullable(),
    contractIntro: z.string().max(2000).optional().nullable(),
    contractClausesJson: z.array(z.string()).optional().nullable(),
    checkoutTitle: z.string().max(200).optional().nullable(),
    checkoutBody: z.string().max(4000).optional().nullable(),
    checkoutPixKey: z.string().max(200).optional().nullable()
  });

  app.get("/agency/admin/funnel-config", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const row = await getAgencyFunnelConfigRow();
    return {
      config: row,
      public: funnelConfigPublicDto(row),
      packages: resolveFunnelPackages(row)
    };
  });

  app.post("/agency/admin/funnel-config/apply-institutional", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const body = z.object({ force: z.boolean().optional() }).parse(request.body ?? {});
    const row = await applyInstitutionalFunnelConfig(body.force === true);
    return {
      config: row,
      public: funnelConfigPublicDto(row),
      packages: resolveFunnelPackages(row),
      message: body.force
        ? "Funil substituído pelos dados da página institucional."
        : "Campos vazios preenchidos com dados da página institucional."
    };
  });

  app.patch("/agency/admin/funnel-config", async (request) => {
    requireRole(request.agencyUser ?? null, ["ADMIN"]);
    const body = funnelConfigPatchSchema.parse(request.body);
    const row = await prisma.agencyFunnelConfig.update({
      where: { id: "default" },
      data: {
        livePublished: body.livePublished,
        liveTitle: body.liveTitle,
        liveSubtitle: body.liveSubtitle,
        liveScheduledAt: body.liveScheduledAt ? new Date(body.liveScheduledAt) : body.liveScheduledAt === null ? null : undefined,
        liveStreamUrl: body.liveStreamUrl === "" ? null : body.liveStreamUrl,
        liveReplayUrl: body.liveReplayUrl === "" ? null : body.liveReplayUrl,
        packagesJson:
          body.packagesJson === null ? Prisma.DbNull : body.packagesJson === undefined ? undefined : body.packagesJson,
        contractIntro: body.contractIntro,
        contractClausesJson:
          body.contractClausesJson === null
            ? Prisma.DbNull
            : body.contractClausesJson === undefined
              ? undefined
              : body.contractClausesJson,
        checkoutTitle: body.checkoutTitle,
        checkoutBody: body.checkoutBody,
        checkoutPixKey: body.checkoutPixKey
      }
    });
    return {
      config: row,
      public: funnelConfigPublicDto(row),
      packages: resolveFunnelPackages(row)
    };
  });

  const { registerCanvaRoutes } = await import("../integrations/canva.routes.js");
  await registerCanvaRoutes(app);
}

declare module "fastify" {
  interface FastifyRequest {
    agencyUser?: import("@ederson-agencia/shared").AuthUser;
  }
}
