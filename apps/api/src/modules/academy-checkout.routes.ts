import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAcademyUser } from "../auth-access.js";
import { env } from "../env.js";
import {
  createMercadoPagoPreference,
  getMercadoPagoPayment,
  mercadoPagoConfig,
  verifyMercadoPagoWebhookSignature
} from "../integrations/mercadopago.js";
import { prisma } from "../prisma.js";

function webOrigin(): string {
  const raw = process.env.WEB_ORIGIN?.trim() || env.WEB_ORIGIN;
  return (raw.split(",")[0] ?? "https://www.edersonprogramador.com.br").trim().replace(/\/$/, "");
}

function apiPublicUrl(): string {
  return (process.env.API_PUBLIC_URL?.trim() || env.API_PUBLIC_URL).replace(/\/$/, "");
}

export async function registerAcademyCheckoutRoutes(app: FastifyInstance) {
  app.post("/courses/checkout/mercadopago", async (request, reply) => {
    const user = await requireAcademyUser(request, reply);
    if (!user) return;
    const settings = mercadoPagoConfig();
    if (!settings || !apiPublicUrl().startsWith("https://") || !webOrigin().startsWith("https://")) {
      return reply.code(503).send({ message: "Pagamento temporariamente indisponível." });
    }
    const body = z.object({
      courseSlugs: z.array(z.string().min(1).max(120)).min(1).max(20),
      couponCode: z.string().max(40).nullable().optional(),
      expectedCents: z.number().int().min(100),
      acceptTerms: z.literal(true)
    }).parse(request.body);
    const slugs = [...new Set(body.courseSlugs)];
    if (slugs.length !== body.courseSlugs.length) return reply.code(400).send({ message: "Carrinho contém cursos repetidos." });
    const courses = await prisma.course.findMany({
      where: { slug: { in: slugs }, status: "PUBLISHED", visibility: "PUBLIC_SALE", priceCents: { gt: 0 } }
    });
    if (courses.length !== slugs.length || courses.some((course) => (course.currency || "BRL") !== "BRL")) {
      return reply.code(400).send({ message: "Um dos cursos não está disponivel para compra." });
    }
    const enrolled = await prisma.courseEnrollment.count({ where: { userId: user.id, status: "ACTIVE", courseId: { in: courses.map((course) => course.id) } } });
    if (enrolled) return reply.code(409).send({ message: "Você já possui um dos cursos do carrinho." });
    if (body.couponCode?.trim()) return reply.code(400).send({ message: "Cupons demonstrativos não estão disponíveis para pagamento." });
    const subtotal = courses.reduce((sum, course) => sum + course.priceCents!, 0);
    const total = subtotal;
    if (total !== body.expectedCents || total < 100) return reply.code(409).send({ message: "O valor do carrinho mudou. Atualize a página." });
    const group = randomUUID();
    const orders = courses.map((course) => ({
      userId: user.id, courseId: course.id, amountCents: course.priceCents!,
      status: "PENDING", provider: "MERCADOPAGO", providerRef: group
    }));
    await prisma.courseOrder.createMany({ data: orders });
    const checkoutBase = `${webOrigin()}/cursos/finalizar`;
    const url = await createMercadoPagoPreference({
      accessToken: settings.accessToken,
      externalReference: group,
      notificationUrl: `${apiPublicUrl()}/public/academy/mercadopago/webhook`,
      backUrls: {
        success: `${checkoutBase}?status=approved`,
        pending: `${checkoutBase}?status=pending`,
        failure: `${checkoutBase}?status=failure`
      },
      items: [{ title: `Cursos: ${courses.map((course) => course.title).join(", ")}`.slice(0, 200), quantity: 1, unitPriceCents: total }],
      payerEmail: user.email
    });
    return { checkoutUrl: url };
  });

  app.post("/public/academy/mercadopago/webhook", async (request, reply) => {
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
    if (!payment.externalReference) return reply.code(400).send({ message: "Pagamento sem referência." });
    const orders = await prisma.courseOrder.findMany({ where: { provider: "MERCADOPAGO", providerRef: payment.externalReference } });
    if (!orders.length || orders.some((order) => order.userId !== orders[0].userId || !["PENDING", "PAID"].includes(order.status))) {
      return reply.code(404).send({ message: "Pedido não encontrado." });
    }
    const expectedCents = orders.reduce((sum, order) => sum + order.amountCents, 0);
    if (payment.currencyId !== "BRL" || payment.amountCents !== expectedCents) {
      request.log.warn({ paymentId: payment.id }, "Pagamento Mercado Pago com valor/moeda divergente do pedido da academia");
      return reply.code(400).send({ message: "Pagamento não confirmado." });
    }
    await prisma.$transaction(async (tx) => {
      for (const order of orders) {
        const result = await tx.courseOrder.updateMany({ where: { id: order.id, status: "PENDING" }, data: { status: "PAID", paidAt: new Date() } });
        if (!result.count) continue;
        await tx.courseEnrollment.upsert({
          where: { userId_courseId: { userId: order.userId, courseId: order.courseId } },
          create: { userId: order.userId, courseId: order.courseId, source: "PURCHASE", status: "ACTIVE", orderId: order.id },
          update: { source: "PURCHASE", status: "ACTIVE", orderId: order.id }
        });
      }
    });
    return { ok: true };
  });
}
