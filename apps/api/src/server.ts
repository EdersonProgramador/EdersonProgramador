import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import Fastify from "fastify";
import { ZodError } from "zod";
import { env } from "./env.js";
import { isAllowedCorsOrigin, resolveAllowedOrigins } from "./cors-origins.js";
import { registerAgencyRoutes } from "./modules/agency.routes.js";
import { registerAutomationRoutes } from "./modules/automation.routes.js";
import { registerAgencyAgentsRoutes } from "./modules/agency-agents.routes.js";
import { registerAgencyOpsRoutes } from "./modules/agency-ops.routes.js";
import { registerMarketingPlatformRoutes } from "./modules/marketing-platform.routes.js";
import { registerAuthRoutes } from "./modules/auth.routes.js";
import { registerCoursesAdminContentRoutes } from "./modules/courses-admin-content.routes.js";
import { registerCoursesAdminRoutes } from "./modules/courses-admin.routes.js";
import { registerAcademyCheckoutRoutes } from "./modules/academy-checkout.routes.js";
import { registerCoursesRoutes } from "./modules/courses.routes.js";
import { registerCourseLibraryRoutes } from "./modules/course-library.routes.js";
import { registerFichamentoRoutes } from "./modules/fichamento.routes.js";
import { registerPublicRoutes } from "./modules/public.routes.js";
import { registerInboundWebhookRoutes } from "./modules/webhooks.routes.js";
import { ensureSeedCourses } from "./seed-courses.js";
import { prisma } from "./prisma.js";
import { ensureAcademyTestUser } from "./seed-academy-test-user.js";
import { ensureSeedAdmin } from "./seed-admin.js";
import { ensureDefaultMarketingAutomations } from "./automation/ensure-defaults.js";
import { ensureLoyaltyProgramDefault, evaluateMarketingSetup } from "./marketing/marketing-setup.js";

const app = Fastify({
  logger: true,
  trustProxy: true
});

/** Front com VITE_API_URL terminando em `/api` envia `/api/agency/...`; rotas reais não têm esse prefixo. */
app.addHook("onRequest", async (request) => {
  const url = request.url;
  if (url === "/api" || url.startsWith("/api/")) {
    const rewritten = url === "/api" ? "/" : url.slice(4) || "/";
    request.raw.url = rewritten;
  }
});

const allowedOrigins = resolveAllowedOrigins();

await app.register(cors, {
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      callback(null, true);
      return;
    }
    // Front local (Vite) ou preview — evita 500 quando VITE_API_URL aponta direto ao Render.
    if (/^https?:\/\/(localhost|127\.0\.0\.1):\d+$/i.test(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error("Origem não permitida pelo CORS"), false);
  },
  credentials: true
});

/** Respostas de erro/timeout às vezes perdem CORS — reforço para origens permitidas. */
app.addHook("onSend", async (request, reply, payload) => {
  const origin = request.headers.origin;
  if (isAllowedCorsOrigin(origin, allowedOrigins) && !reply.getHeader("access-control-allow-origin")) {
    reply.header("Access-Control-Allow-Origin", origin);
    reply.header("Access-Control-Allow-Credentials", "true");
    reply.header("Vary", "Origin");
  }
  return payload;
});

await app.register(rateLimit, { max: 120, timeWindow: "1 minute" });
await app.register(jwt, { secret: env.JWT_SECRET });
await app.register(multipart, {
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1
  }
});

app.setErrorHandler((error, _request, reply) => {
  if (error instanceof ZodError) {
    const first = error.issues[0];
    const msg = first?.message ?? "Dados inválidos.";
    const friendly =
      msg === "Required" || msg === "Invalid input"
        ? "Preencha todos os campos obrigatórios do contrato."
        : msg;
    return reply.code(400).send({ message: friendly });
  }
  const statusCode = "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : 500;
  if (statusCode >= 500) app.log.error(error);
  const raw = error.message || "Erro interno.";
  const prismaCode = "code" in error && typeof (error as { code?: string }).code === "string" ? (error as { code: string }).code : "";
  const isDbConfig =
    /prisma|datasource|DATABASE_URL|invocation/i.test(raw) || error.name === "PrismaClientInitializationError";
  const isSchemaDrift = prismaCode === "P2022" || /column.*does not exist|Unknown field/i.test(raw);
  const message =
    statusCode >= 500
      ? isDbConfig
        ? env.NODE_ENV === "production"
          ? "Serviço temporariamente indisponível. Tente novamente em instantes."
          : "Banco indisponível no dev: confira DATABASE_URL em apps/api/.env ou use o proxy Render (sem VITE_DEV_API_USE_LOCAL)."
        : isSchemaDrift
          ? "Serviço em atualização. Aguarde alguns minutos e tente novamente."
          : env.NODE_ENV === "production"
            ? "Erro interno do servidor."
            : raw
      : raw;
  return reply.code(statusCode).send({ message });
});

app.get("/health", async () => {
  let adminUsers = 0;
  try {
    adminUsers = await prisma.user.count({ where: { role: "ADMIN" } });
  } catch {
    /* banco indisponível no health check */
  }
  return {
    status: "ok",
    service: "ederson-agencia-api",
    features: {
      agencyFunnelAdmin: true,
      seedLaunchSignup: true,
      marketingPlatform: true,
      marketingAutomation: true
    },
    adminUsers,
    adminBootstrap: env.ADMIN_BOOTSTRAP,
    adminEnvReady: Boolean(env.ADMIN_EMAIL && env.ADMIN_PASSWORD)
  };
});

await registerPublicRoutes(app);
await registerInboundWebhookRoutes(app);
await registerAuthRoutes(app);
await registerAgencyRoutes(app);
await registerAutomationRoutes(app);
await registerMarketingPlatformRoutes(app);
await registerAgencyAgentsRoutes(app);
await registerAgencyOpsRoutes(app);
await registerCoursesRoutes(app);
await registerAcademyCheckoutRoutes(app);
await registerFichamentoRoutes(app);
await registerCourseLibraryRoutes(app);
await registerCoursesAdminRoutes(app);
await registerCoursesAdminContentRoutes(app);

const port = env.API_PORT;
const host = "0.0.0.0";
await app.listen({ port, host });
app.log.info(`API em http://${host}:${port}`);

void (async () => {
  try {
    await ensureSeedAdmin(app.log);
  } catch (err) {
    app.log.warn({ err }, "Bootstrap do admin não concluído (verifique ADMIN_EMAIL, ADMIN_PASSWORD e o banco)");
  }

  try {
    await ensureSeedCourses(app.log);
  } catch (err) {
    app.log.warn({ err }, "Seed de cursos não concluído");
  }

  if (env.ACADEMY_SYNC_TEST_ALUNO) {
    try {
      await ensureAcademyTestUser(app.log, env.ACADEMY_TEST_ALUNO_PASSWORD);
    } catch (err) {
      app.log.warn({ err }, "Sync da conta de teste aluno@gmail.com não concluído");
    }
  }

  try {
    await ensureLoyaltyProgramDefault();
    await ensureDefaultMarketingAutomations();
    const { ensureDefaultDripCampaigns } = await import("./marketing/campaign-drip.js");
    await ensureDefaultDripCampaigns(app.log);
    const report = await evaluateMarketingSetup();
    app.log.info({ ready: report.ready, score: `${report.score}/${report.total}` }, "Marketing bootstrap");
  } catch (err) {
    app.log.warn({ err }, "Bootstrap marketing não concluído");
  }

  const dripTickMs = 60_000;
  setInterval(() => {
    void import("./marketing/campaign-drip.js")
      .then(({ processDueCampaignEnrollments }) => processDueCampaignEnrollments(app.log))
      .catch((err) => app.log.warn({ err }, "Tick de campanhas drip falhou"));
    void import("./marketing/campaign-send.js")
      .then(({ processDueScheduledCampaigns }) => processDueScheduledCampaigns(app.log))
      .catch((err) => app.log.warn({ err }, "Tick de campanhas agendadas falhou"));
  }, dripTickMs);
})();
