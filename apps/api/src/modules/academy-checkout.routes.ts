import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAcademyUser } from "../auth-access.js";
import { createInfinitePayLink, verifyInfinitePayPayment } from "../integrations/infinitepay.js";
import { prisma } from "../prisma.js";

function config() {
  const apiKey = process.env.INFINITEPAY_API_KEY?.trim();
  const handle = process.env.INFINITEPAY_HANDLE?.trim();
  const webhookUrl = process.env.INFINITEPAY_WEBHOOK_URL?.trim();
  const redirectUrl = process.env.INFINITEPAY_REDIRECT_URL?.trim();
  return apiKey && handle && webhookUrl && redirectUrl ? { apiKey, handle, webhookUrl, redirectUrl } : null;
}

export async function registerAcademyCheckoutRoutes(app: FastifyInstance) {
  app.post("/courses/checkout/infinitepay", async (request, reply) => {
    const user = await requireAcademyUser(request, reply);
    if (!user) return;
    const settings = config();
    if (!settings) return reply.code(503).send({ message: "Pagamento temporariamente indisponível." });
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
      status: "PENDING", provider: "INFINITEPAY", providerRef: group
    }));
    await prisma.courseOrder.createMany({ data: orders });
    const url = await createInfinitePayLink({
      apiKey: settings.apiKey, orderId: group, webhookUrl: settings.webhookUrl, redirectUrl: settings.redirectUrl,
      items: [{ description: `Cursos: ${courses.map((course) => course.title).join(", ")}`.slice(0, 200), price: total, quantity: 1 }]
    });
    return { checkoutUrl: url };
  });

  app.post("/public/academy/infinitepay/webhook", async (request, reply) => {
    const settings = config();
    if (!settings) return reply.code(503).send({ message: "Pagamento indisponível." });
    const body = z.object({ order_nsu: z.string().uuid(), transaction_nsu: z.string().min(1).max(200), invoice_slug: z.string().min(1).max(200) }).parse(request.body);
    const orders = await prisma.courseOrder.findMany({ where: { provider: "INFINITEPAY", providerRef: body.order_nsu } });
    if (!orders.length || orders.some((order) => order.userId !== orders[0].userId || !["PENDING", "PAID"].includes(order.status))) {
      return reply.code(404).send({ message: "Pedido não encontrado." });
    }
    const expectedCents = orders.reduce((sum, order) => sum + order.amountCents, 0);
    const paid = await verifyInfinitePayPayment({
      apiKey: settings.apiKey, handle: settings.handle, orderId: body.order_nsu,
      transactionId: body.transaction_nsu, invoiceSlug: body.invoice_slug, expectedCents
    });
    if (!paid) return reply.code(400).send({ message: "Pagamento não confirmado." });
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
