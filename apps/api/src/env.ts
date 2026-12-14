import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { z } from "zod";

const nodeEnv = (process.env.NODE_ENV ?? "development") as "development" | "test" | "production";

const DEFAULT_DEV_DATABASE_URL =
  "postgresql://postgres:postgres@localhost:5432/ederson_agencia?schema=public";

/** Prisma exige postgres:// ou postgresql:// — ignora legado SQLite (file:). */
function normalizeDatabaseUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  let url = raw.trim();
  if (!url) return undefined;
  if (url.startsWith("file:")) return undefined;
  if (/^postgres(ql)?:\/\//i.test(url)) return url;
  if (url.includes("@") || /^[a-z0-9.-]+:\d+\//i.test(url)) {
    return `postgresql://${url.replace(/^postgresql:\/\//i, "")}`;
  }
  return url;
}

// Em produção (Render), use só variáveis do painel — não sobrescreva com .env local do build.
if (nodeEnv !== "production") {
  const moduleDir = dirname(fileURLToPath(import.meta.url));
  const envCandidates = [
    resolve(moduleDir, "../../../../.env"),
    resolve(moduleDir, "../../../.env"),
    resolve(process.cwd(), "../../.env"),
    resolve(process.cwd(), ".env")
  ];

  for (const envPath of [...new Set(envCandidates)]) {
    if (existsSync(envPath)) {
      config({ path: envPath, override: true });
    }
  }
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    API_PORT: z.preprocess((value) => value ?? process.env.PORT, z.coerce.number().default(3333)),
    DATABASE_URL: z.preprocess(
      normalizeDatabaseUrl,
      nodeEnv === "production"
        ? z
            .string()
            .min(1, "DATABASE_URL é obrigatória em produção.")
            .refine((u) => /^postgres(ql)?:\/\//i.test(u), {
              message: "DATABASE_URL deve começar com postgresql:// ou postgres://."
            })
        : z.string().default(DEFAULT_DEV_DATABASE_URL)
    ),
    WEB_ORIGIN: z.string().default("http://localhost:5174"),
    JWT_SECRET: z.preprocess((value) => {
      if (typeof value === "string" && value.trim()) return value.trim();
      if (nodeEnv === "production") return undefined;
      return "dev-only-jwt-secret-min-16-chars";
    }, z.string().min(16)),
    ADMIN_EMAIL: z.preprocess((value) => {
      if (typeof value !== "string") return undefined;
      const trimmed = value.trim().toLowerCase();
      if (!trimmed) return undefined;
      return z.string().email().safeParse(trimmed).success ? trimmed : undefined;
    }, z.string().email().optional()),
    ADMIN_PASSWORD: z.preprocess((value) => {
      if (typeof value !== "string") return undefined;
      const trimmed = value.trim();
      if (trimmed.length < 6) return undefined;
      return trimmed;
    }, z.string().min(6).optional()),
    ADMIN_NAME: z.string().default("Ederson Programador"),
    ADMIN_BOOTSTRAP: z
      .preprocess((value) => value === "true" || value === "1", z.boolean())
      .default(false),
    SEED_DEMO_USERS: z
      .preprocess((value) => value === "true" || value === "1", z.boolean())
      .default(false),
    // Conta de teste da Academia: desligada por padrão; só liga com flag explícita.
    ACADEMY_SYNC_TEST_ALUNO: z
      .preprocess((value) => value === "true" || value === "1", z.boolean())
      .default(false),
    ACADEMY_TEST_ALUNO_PASSWORD: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(12).optional()
    ),
    /** Webhook n8n — dispara ao criar lead (captura / landing / lançamento). */
    N8N_LEAD_WEBHOOK_URL: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().url().optional()
    ),
    N8N_LEAD_WEBHOOK_SECRET: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(8).optional()
    ),
    /** URL base da API Leadlovers para push de blueprint (opcional). */
    LEADLOVERS_API_URL: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim().replace(/\/$/, "") : undefined),
      z.string().min(8).optional()
    ),
    HOTMART_API_URL: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim().replace(/\/$/, "") : undefined),
      z.string().min(8).optional()
    ),
    HOTMART_API_TOKEN: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(8).optional()
    ),
    UPLOAD_ROOT: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().optional()
    ),
    FL_MEDIA_ROOT: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().optional()
    ),
    RESEND_API_KEY: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().optional()
    ),
    MAIL_FROM: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().optional()
    ),
    BREVO_API_KEY: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().optional()
    ),
    BREVO_LIST_ID: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().optional()
    ),
    BREVO_SENDER_EMAIL: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().email().optional()
    ),
    BREVO_SENDER_NAME: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().optional()
    ),
    BREVO_WEBHOOK_SECRET: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(8).optional()
    ),
    BREVO_SMS_SENDER: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(2).max(11).optional()
    ),
    MESSAGING_WHATSAPP_WEBHOOK_URL: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().url().optional()
    ),
    /** Inbox de recebimento de leads (e-mail). Fallback: ADMIN_EMAIL. */
    LEAD_NOTIFY_EMAIL: z.preprocess((value) => {
      if (typeof value !== "string") return undefined;
      const trimmed = value.trim().toLowerCase();
      if (!trimmed) return undefined;
      return z.string().email().safeParse(trimmed).success ? trimmed : undefined;
    }, z.string().email().optional()),
    /** WhatsApp de recebimento (E.164 ou DDI+DDD+número). */
    LEAD_NOTIFY_WHATSAPP: z.preprocess((value) => {
      if (typeof value !== "string") return undefined;
      const digits = value.replace(/\D/g, "");
      if (digits.length < 10) return undefined;
      return digits.startsWith("55") ? digits : `55${digits}`;
    }, z.string().min(12).optional()),
    MESSAGING_CONTACT_PROVIDER: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.enum(["auto", "brevo", "leadlovers", "webhook", "none"]).optional()
    ),
    MESSAGING_EMAIL_PROVIDER: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.enum(["auto", "resend", "brevo", "smtp", "none"]).optional()
    ),
    MESSAGING_EVENT_PROVIDER: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.enum(["auto", "brevo", "webhook", "none"]).optional()
    ),
    MESSAGING_EVENT_WEBHOOK_URL: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().url().optional()
    ),
    API_PUBLIC_URL: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim().replace(/\/$/, "") : undefined),
      z.string().min(8).optional()
    ),
    /** Mercado Pago Checkout Pro (academia + agência). Sem eles, checkout responde 503. */
    MERCADOPAGO_ACCESS_TOKEN: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(8).optional()
    ),
    MERCADOPAGO_WEBHOOK_SECRET: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(8).optional()
    ),
    /** Public Key do Mercado Pago (checkout transparente/Bricks). Pública; servida ao front pela API. */
    MERCADOPAGO_PUBLIC_KEY: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(8).optional()
    ),
    /** Chave AES-256 (base64, 32 bytes) do ZIP criptografado do pacote de agentes. Sem ela, download responde 503. */
    PRODUCT_FILE_ENCRYPTION_KEY: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(40).optional()
    ),
    CANVA_CLIENT_ID: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().optional()
    ),
    CANVA_CLIENT_SECRET: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().optional()
    ),
    CANVA_REDIRECT_URI: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(8).optional()
    ),
    /** LLM dos agentes Agency OS (OpenAI-compatible). Sem chave → draft estruturado. */
    OPENAI_API_KEY: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(8).optional()
    ),
    OPENAI_BASE_URL: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim().replace(/\/$/, "") : undefined),
      z.string().url().optional()
    ),
    OPENAI_MODEL: z.preprocess(
      (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
      z.string().min(2).optional()
    )
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== "production") return;

    if (!data.JWT_SECRET || data.JWT_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_SECRET"],
        message: "Em produção, JWT_SECRET deve ter pelo menos 32 caracteres."
      });
    }

    if (data.JWT_SECRET.startsWith("dev-only-")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_SECRET"],
        message: "Em produção, use um JWT_SECRET exclusivo (não o valor de desenvolvimento)."
      });
    }
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Configuração de ambiente inválida:");
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join(".") || "(root)"}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = {
  ...parsed.data,
  API_PUBLIC_URL:
    parsed.data.API_PUBLIC_URL ??
    (parsed.data.NODE_ENV === "production" ? "https://ederson-agencia-api.onrender.com" : "http://localhost:3333")
};

process.env.DATABASE_URL = env.DATABASE_URL;
