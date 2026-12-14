import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { env } from "../env.js";
import {
  createMercadoPagoPayment,
  createMercadoPagoPreference,
  getMercadoPagoPayment,
  mercadoPagoConfig,
  mercadoPagoPublicKey,
  verifyMercadoPagoWebhookSignature
} from "../integrations/mercadopago.js";
import { requireAcademyUser } from "../auth-access.js";
import { sendProductDeliveryEmail } from "../mail/send-product-delivery-email.js";
import {
  AGENT_PACK_ACADEMY_PATH,
  AGENT_PACK_COURSE_SLUG,
  deliverAgentPackToAcademy,
  revokeAgentPackAcademyAccess
} from "../products/academy-delivery.js";
import { prisma } from "../prisma.js";
import {
  AGENT_PACK_CURRENCY,
  AGENT_PACK_PRICE_CENTS,
  AGENT_PACK_TEST_PRICE_CENTS,
  AGENT_PACK_TITLE,
  DOWNLOAD_MAX_USES,
  DOWNLOAD_TTL_MS,
  decidePaymentEffect,
  decryptProductFile,
  downloadAllowed,
  hashToken,
  newSecretToken,
  tokenMatches,
  verifyTestCheckoutToken
} from "../products/agent-pack.js";

function webOrigin(): string {
  const raw = process.env.WEB_ORIGIN?.trim() || env.WEB_ORIGIN;
  return (raw.split(",")[0] ?? "https://www.edersonprogramador.com.br").trim().replace(/\/$/, "");
}

function apiPublicUrl(): string {
  return (process.env.API_PUBLIC_URL?.trim() || env.API_PUBLIC_URL).replace(/\/$/, "");
}

async function loadEncryptedProductFile(): Promise<Buffer> {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(here, "../../assets/pacote-agentes-v1.zip.enc"),
    resolve(process.cwd(), "apps/api/assets/pacote-agentes-v1.zip.enc"),
    resolve(process.cwd(), "assets/pacote-agentes-v1.zip.enc")
  ];
  for (const path of candidates) {
    try {
      return await readFile(path);
    } catch {
      // tenta o próximo caminho
    }
  }
  throw new Error("Arquivo do produto não encontrado no servidor.");
}

const checkoutSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  whatsapp: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length >= 10 && v.length <= 15, "WhatsApp inválido."),
  acceptTerms: z.literal(true),
  testToken: z.string().trim().min(20).max(300).optional()
});


type ProductOrderRow = NonNullable<Awaited<ReturnType<typeof prisma.productOrder.findUnique>>>;

/**
 * Entrega principal: conta + matrícula na Academia pelo e-mail da compra.
 * Idempotente via academyDeliveredAt; e-mail sai uma vez, com link de criar
 * senha para conta nova e o download temporário como reserva.
 */
async function ensureAcademyDelivery(
  order: ProductOrderRow,
  log: { info: (obj: unknown, msg?: string) => void; warn: (obj: unknown, msg?: string) => void; error: (obj: unknown, msg?: string) => void },
  emailDownloadToken?: string
) {
  if (order.academyDeliveredAt) return;
  try {
    const delivery = await deliverAgentPackToAcademy(order);
    const claimed = await prisma.productOrder.updateMany({
      where: { id: order.id, academyDeliveredAt: null },
      data: { academyUserId: delivery.userId, academyDeliveredAt: new Date() }
    });
    if (!claimed.count) return;
    const token = emailDownloadToken ?? newSecretToken();
    const expiresAt =
      order.downloadExpiresAt && order.downloadExpiresAt.getTime() > Date.now()
        ? order.downloadExpiresAt
        : new Date(Date.now() + DOWNLOAD_TTL_MS);
    if (!emailDownloadToken) {
      await prisma.productOrder.update({
        where: { id: order.id },
        data: { emailTokenHash: hashToken(token), downloadExpiresAt: expiresAt }
      });
    }
    await sendProductDeliveryEmail(
      {
        to: order.buyerEmail,
        name: order.buyerName,
        downloadUrl: `${apiPublicUrl()}/public/product/download?token=${encodeURIComponent(token)}`,
        expiresAt,
        academyUrl: `${webOrigin()}${AGENT_PACK_ACADEMY_PATH}`,
        setPasswordUrl: delivery.setPasswordToken
          ? `${webOrigin()}/redefinir-senha?token=${encodeURIComponent(delivery.setPasswordToken)}`
          : null
      },
      log
    ).catch(() => undefined);
  } catch (error) {
    log.error({ err: error, orderId: order.id }, "Falha na entrega do pacote pela Academia");
  }
}

export async function registerProductCheckoutRoutes(app: FastifyInstance) {
  app.post(
    "/public/product/checkout",
    { config: { rateLimit: { max: 10, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const settings = mercadoPagoConfig();
      if (!settings || !apiPublicUrl().startsWith("https://") || !webOrigin().startsWith("https://")) {
        return reply.code(503).send({ message: "Pagamento temporariamente indisponível." });
      }
      const parsed = checkoutSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ message: "Confira nome, e-mail e WhatsApp e aceite os termos." });
      }
      const { name, email, whatsapp, testToken } = parsed.data;
      const isTest = testToken !== undefined;
      if (isTest && !verifyTestCheckoutToken(testToken, env.PRODUCT_FILE_ENCRYPTION_KEY)) {
        return reply.code(403).send({ message: "Link de teste inválido ou expirado." });
      }
      const amountCents = isTest ? AGENT_PACK_TEST_PRICE_CENTS : AGENT_PACK_PRICE_CENTS;
      const externalReference = randomUUID();
      const accessToken = newSecretToken();
      let order;
      try {
        order = await prisma.productOrder.create({
        data: {
          buyerName: name,
          buyerEmail: email.toLowerCase(),
          buyerWhatsapp: whatsapp,
          amountCents,
          isTest,
          testTokenHash: isTest ? hashToken(testToken) : null,
          currency: AGENT_PACK_CURRENCY,
          externalReference,
          accessTokenHash: hashToken(accessToken)
        }
        });
      } catch {
        return reply.code(409).send({ message: "Este link de teste já foi usado." });
      }
      const backBase = `${webOrigin()}/compra/obrigado?ref=${externalReference}`;
      let checkoutUrl: string;
      try {
        checkoutUrl = await createMercadoPagoPreference({
          accessToken: settings.accessToken,
          externalReference,
          notificationUrl: `${apiPublicUrl()}/public/product/mercadopago/webhook`,
          backUrls: {
            success: `${backBase}&status=approved`,
            pending: `${backBase}&status=pending`,
            failure: `${backBase}&status=failure`
          },
          items: [{ title: isTest ? `${AGENT_PACK_TITLE} (teste)` : AGENT_PACK_TITLE, quantity: 1, unitPriceCents: amountCents }],
          payerEmail: order.buyerEmail
        });
      } catch (error) {
        await prisma.productOrder.update({ where: { id: order.id }, data: { status: "FAILED" } });
        request.log.warn({ err: error }, "Falha ao criar preferência do pacote de agentes");
        return reply.code(502).send({ message: "Não foi possível abrir o pagamento. Tente de novo." });
      }
      return { checkoutUrl, externalReference, accessToken };
    }
  );


  // Config pública do checkout transparente: só a Public Key (pública por
  // design). Sem ela no Render, o front mantém o Checkout Pro como reserva.
  app.get("/public/product/checkout/config", async (_request, reply) => {
    // Public Key é pública; cache curto acelera o checkout sem travar rotação.
    reply.header("cache-control", "public, max-age=300, stale-while-revalidate=600");
    return { publicKey: mercadoPagoPublicKey(), amountCents: AGENT_PACK_PRICE_CENTS, currency: AGENT_PACK_CURRENCY };
  });

  const transparentSchema = checkoutSchema.extend({
    payment: z.discriminatedUnion("method", [
      z.object({
        method: z.literal("pix"),
        identificationType: z.enum(["CPF", "CNPJ"]),
        identificationNumber: z.string().trim().transform((v) => v.replace(/\D/g, "")).refine((v) => v.length === 11 || v.length === 14)
      }),
      z.object({
        method: z.literal("card"),
        token: z.string().trim().min(8).max(200),
        paymentMethodId: z.string().trim().min(2).max(40),
        issuerId: z.string().trim().max(40).optional(),
        installments: z.number().int().min(1).max(12),
        identificationType: z.enum(["CPF", "CNPJ"]).optional(),
        identificationNumber: z.string().trim().transform((v) => v.replace(/\D/g, "")).optional()
      })
    ])
  });

  // Checkout transparente: Pix com QR na própria página e cartão tokenizado
  // pelo Brick. Valor fixo no servidor; liberação continua só pelo webhook.
  app.post(
    "/public/product/checkout/transparent",
    { config: { rateLimit: { max: 10, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const settings = mercadoPagoConfig();
      if (!settings || !mercadoPagoPublicKey() || !apiPublicUrl().startsWith("https://")) {
        return reply.code(503).send({ message: "Pagamento temporariamente indisponível." });
      }
      const parsed = transparentSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ message: "Confira nome, e-mail, WhatsApp, documento e aceite os termos." });
      }
      const { name, email, whatsapp, testToken, payment } = parsed.data;
      const isTest = testToken !== undefined;
      if (isTest && !verifyTestCheckoutToken(testToken, env.PRODUCT_FILE_ENCRYPTION_KEY)) {
        return reply.code(403).send({ message: "Link de teste inválido ou expirado." });
      }
      const amountCents = isTest ? AGENT_PACK_TEST_PRICE_CENTS : AGENT_PACK_PRICE_CENTS;
      const externalReference = randomUUID();
      const accessToken = newSecretToken();
      let order;
      try {
        order = await prisma.productOrder.create({
          data: {
            buyerName: name,
            buyerEmail: email.toLowerCase(),
            buyerWhatsapp: whatsapp,
            amountCents,
            isTest,
            testTokenHash: isTest ? hashToken(testToken) : null,
            currency: AGENT_PACK_CURRENCY,
            externalReference,
            accessTokenHash: hashToken(accessToken)
          }
        });
      } catch {
        return reply.code(409).send({ message: "Este link de teste já foi usado." });
      }
      const [firstName, ...restName] = name.split(/\s+/);
      try {
        const created = await createMercadoPagoPayment({
          accessToken: settings.accessToken,
          idempotencyKey: externalReference,
          amountCents,
          description: isTest ? `${AGENT_PACK_TITLE} (teste)` : AGENT_PACK_TITLE,
          externalReference,
          notificationUrl: `${apiPublicUrl()}/public/product/mercadopago/webhook`,
          payerEmail: order.buyerEmail,
          payerFirstName: firstName,
          payerLastName: restName.join(" ") || undefined,
          identification:
            payment.identificationType && payment.identificationNumber
              ? { type: payment.identificationType, number: payment.identificationNumber }
              : undefined,
          payment:
            payment.method === "pix"
              ? { method: "pix" }
              : {
                  method: "card",
                  token: payment.token,
                  paymentMethodId: payment.paymentMethodId,
                  issuerId: payment.issuerId,
                  installments: isTest ? 1 : payment.installments
                }
        });
        const rejected = created.status === "rejected" || created.status === "cancelled";
        await prisma.productOrder.update({
          where: { id: order.id },
          data: {
            paymentId: created.id,
            ...(rejected ? { status: "FAILED", testTokenHash: null } : {})
          }
        });
        return {
          externalReference,
          accessToken,
          paymentStatus: created.status,
          paymentStatusDetail: created.statusDetail,
          pix:
            payment.method === "pix"
              ? { qrCode: created.pixQrCode, qrCodeBase64: created.pixQrCodeBase64, ticketUrl: created.pixTicketUrl }
              : null
        };
      } catch (error) {
        // Falha definitiva na criação: libera o token de teste para nova tentativa.
        await prisma.productOrder.update({
          where: { id: order.id },
          data: { status: "FAILED", testTokenHash: null }
        }).catch(() => undefined);
        request.log.warn({ err: error }, "Falha ao criar pagamento transparente do pacote de agentes");
        return reply.code(502).send({ message: "Não foi possível processar o pagamento. Confira os dados e tente de novo." });
      }
    }
  );

  app.post("/public/product/mercadopago/webhook", async (request, reply) => {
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
    if (!payment.externalReference) return reply.code(400).send({ message: "Pagamento sem referência." });
    const order = await prisma.productOrder.findUnique({
      where: { externalReference: payment.externalReference }
    });
    if (!order) return reply.code(404).send({ message: "Pedido não encontrado." });

    const decision = decidePaymentEffect({
      paymentStatus: payment.status,
      amountCents: payment.amountCents,
      currencyId: payment.currencyId,
      expectedCents: order.amountCents
    });

    if (decision.action === "ignore") return { ok: true, ignored: true };
    if (decision.action === "mismatch") {
      request.log.warn({ paymentId: payment.id, orderId: order.id }, "Pagamento do pacote com valor/moeda divergente");
      return reply.code(400).send({ message: "Pagamento não confirmado." });
    }
    if (decision.action === "revoke") {
      await prisma.productOrder.updateMany({
        where: { id: order.id, status: { in: ["PENDING", "PAID"] } },
        data: {
          status: payment.status === "charged_back" ? "CHARGED_BACK" : "REFUNDED",
          paymentId: payment.id,
          downloadTokenHash: null,
          emailTokenHash: null,
          revokedAt: new Date()
        }
      });
      await revokeAgentPackAcademyAccess(order.buyerEmail, order.id).catch(() => undefined);
      return { ok: true, revoked: true };
    }

    // approved + valor/moeda conferidos: libera uma única vez (idempotente).
    const downloadToken = newSecretToken();
    const expiresAt = new Date(Date.now() + DOWNLOAD_TTL_MS);
    const result = await prisma.productOrder.updateMany({
      where: { id: order.id, status: "PENDING" },
      data: {
        status: "PAID",
        paymentId: payment.id,
        paidAt: new Date(),
        emailTokenHash: hashToken(downloadToken),
        downloadExpiresAt: expiresAt,
        downloadCount: 0,
        revokedAt: null
      }
    });
    if (result.count === 1) {
      const fresh = await prisma.productOrder.findUnique({ where: { id: order.id } });
      if (fresh) void ensureAcademyDelivery(fresh, request.log, downloadToken);
    } else if (order.status === "PAID") {
      // Webhook repetido: garante a entrega na Academia se a primeira falhou.
      void ensureAcademyDelivery(order, request.log);
    }
    return { ok: true };
  });

  // Estado do pedido para a página de retorno. Exige o token de acesso
  // entregue no checkout; se pago, rotaciona e devolve um token de download.
  app.post(
    "/public/product/orders/status",
    { config: { rateLimit: { max: 60, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const parsed = z
        .object({ externalReference: z.string().uuid(), accessToken: z.string().min(20).max(200) })
        .safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ message: "Pedido inválido." });
      const order = await prisma.productOrder.findUnique({
        where: { externalReference: parsed.data.externalReference }
      });
      if (!order || !tokenMatches(parsed.data.accessToken, order.accessTokenHash)) {
        return reply.code(404).send({ message: "Pedido não encontrado." });
      }
      if (order.status !== "PAID") return { status: order.status };
      void ensureAcademyDelivery(order, request.log);
      if (!downloadAllowed(order)) {
        return { status: order.status, downloadAvailable: false };
      }
      const downloadToken = newSecretToken();
      await prisma.productOrder.update({
        where: { id: order.id },
        data: { downloadTokenHash: hashToken(downloadToken) }
      });
      return {
        status: order.status,
        academyPath: AGENT_PACK_ACADEMY_PATH,
        downloadAvailable: true,
        downloadUrl: `${apiPublicUrl()}/public/product/download?token=${encodeURIComponent(downloadToken)}`,
        downloadExpiresAt: order.downloadExpiresAt,
        downloadsLeft: DOWNLOAD_MAX_USES - order.downloadCount
      };
    }
  );

  app.get(
    "/public/product/download",
    { config: { rateLimit: { max: 30, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const query = (request.query ?? {}) as Record<string, unknown>;
      const token = typeof query.token === "string" ? query.token : "";
      if (!token) return reply.code(400).send({ message: "Link de download inválido." });
      const order = await prisma.productOrder.findFirst({
        where: { OR: [{ downloadTokenHash: hashToken(token) }, { emailTokenHash: hashToken(token) }] }
      });
      if (!order || !downloadAllowed(order)) {
        return reply.code(403).send({ message: "Link expirado, revogado ou limite de downloads atingido." });
      }
      const key = env.PRODUCT_FILE_ENCRYPTION_KEY;
      if (!key) return reply.code(503).send({ message: "Entrega temporariamente indisponível. Fale com o suporte." });
      let zip: Buffer;
      try {
        zip = decryptProductFile(await loadEncryptedProductFile(), key);
      } catch (error) {
        request.log.error({ err: error }, "Falha ao preparar download do pacote de agentes");
        return reply.code(503).send({ message: "Entrega temporariamente indisponível. Fale com o suporte." });
      }
      const claimed = await prisma.productOrder.updateMany({
        where: { id: order.id, status: "PAID", downloadCount: { lt: DOWNLOAD_MAX_USES } },
        data: { downloadCount: { increment: 1 } }
      });
      if (!claimed.count) return reply.code(403).send({ message: "Limite de downloads atingido." });
      return reply
        .header("Content-Type", "application/zip")
        .header("Content-Disposition", 'attachment; filename="pacote-agentes-ederson-almeida-v1.zip"')
        .header("Cache-Control", "no-store")
        .header("X-Content-Type-Options", "nosniff")
        .send(zip);
    }
  );

  // Download dentro da Academia: autenticado + matrícula ativa no produto.
  app.get(
    `/courses/${AGENT_PACK_COURSE_SLUG}/download`,
    { config: { rateLimit: { max: 30, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const user = await requireAcademyUser(request, reply);
      if (!user) return;
      const course = await prisma.course.findUnique({ where: { slug: AGENT_PACK_COURSE_SLUG } });
      const enrollment = course
        ? await prisma.courseEnrollment.findUnique({
            where: { userId_courseId: { userId: user.id, courseId: course.id } }
          })
        : null;
      if (!enrollment || enrollment.status !== "ACTIVE") {
        return reply.code(403).send({ message: "Produto não liberado nesta conta." });
      }
      const key = env.PRODUCT_FILE_ENCRYPTION_KEY;
      if (!key) return reply.code(503).send({ message: "Entrega temporariamente indisponível. Fale com o suporte." });
      try {
        const zip = decryptProductFile(await loadEncryptedProductFile(), key);
        return reply
          .header("Content-Type", "application/zip")
          .header("Content-Disposition", 'attachment; filename="pacote-agentes-ederson-almeida-v1.zip"')
          .header("Cache-Control", "no-store")
          .header("X-Content-Type-Options", "nosniff")
          .send(zip);
      } catch (error) {
        request.log.error({ err: error }, "Falha no download do pacote pela Academia");
        return reply.code(503).send({ message: "Entrega temporariamente indisponível. Fale com o suporte." });
      }
    }
  );
}
