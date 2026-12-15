import { createHash, randomBytes } from "node:crypto";
import { ACADEMY_STORE_CUSTOMER_MARKER } from "@ederson-agencia/shared";
import { hashPassword } from "../auth.js";
import { PORTAL_CONTENT_KEY } from "../courses/content-key.js";
import { prisma } from "../prisma.js";
import { AGENT_PACK_PRICE_CENTS, AGENT_PACK_TITLE } from "./agent-pack.js";

export const AGENT_PACK_COURSE_SLUG = "pacote-agentes-ia";
export const AGENT_PACK_ACADEMY_PATH = "/academia/pacote-agentes";

/**
 * Produto digital do pacote de agentes na Academia (modalidade curso).
 * Idempotente: upsert por slug + módulo/aula únicos por sortOrder/slug,
 * seguro para rodar em todo restart e em toda entrega.
 */
export async function ensureAgentPackCourse() {
  const course = await prisma.course.upsert({
    where: { slug: AGENT_PACK_COURSE_SLUG },
    create: {
      slug: AGENT_PACK_COURSE_SLUG,
      title: AGENT_PACK_TITLE,
      summary:
        "Produto digital: agentes de IA em arquivos para instalar no Claude, Cursor, Muse ou OpenBot, com o bônus Guia 50 Claude Skills. Downloads dentro da Academia.",
      status: "PUBLISHED",
      visibility: "PUBLIC_SALE",
      priceCents: AGENT_PACK_PRICE_CENTS,
      currency: "BRL",
      contentKey: PORTAL_CONTENT_KEY,
      coverUrl: "/images/agentes/hero-sala-de-comando.webp",
      sortOrder: 1
    },
    update: {
      title: AGENT_PACK_TITLE,
      summary:
        "Produto digital: agentes de IA em arquivos para instalar no Claude, Cursor, Muse ou OpenBot, com o bônus Guia 50 Claude Skills. Downloads dentro da Academia.",
      status: "PUBLISHED",
      visibility: "PUBLIC_SALE",
      priceCents: AGENT_PACK_PRICE_CENTS,
      currency: "BRL",
      contentKey: PORTAL_CONTENT_KEY
    }
  });

  let moduleRow = await prisma.courseModule.findFirst({
    where: { courseId: course.id, sortOrder: 0 }
  });
  if (!moduleRow) {
    moduleRow = await prisma.courseModule.create({
      data: { courseId: course.id, sortOrder: 0, title: "Seu produto digital" }
    });
  }

  const bodyHtml = [
    "<h2>Pacote de Agentes de IA</h2>",
    "<p>Seu produto foi liberado nesta conta da Academia, vinculada ao e-mail da compra.</p>",
    `<p><a href="${AGENT_PACK_ACADEMY_PATH}">Abrir a página do produto e baixar o ZIP</a></p>`,
    "<p>Dentro do ZIP, comece pelo README e pelo guia de instalação da sua plataforma: Claude, Cursor, Muse ou OpenBot.</p>",
    "<p>Seu bônus de lançamento, o Guia 50 Claude Skills em PDF, também está liberado nesta conta, na página do produto.</p>"
  ].join("\n");

  await prisma.courseLesson.upsert({
    where: { moduleId_slug: { moduleId: moduleRow.id, slug: "download-do-pacote" } },
    create: {
      moduleId: moduleRow.id,
      slug: "download-do-pacote",
      sortOrder: 0,
      title: "Baixar o pacote de agentes",
      lessonType: "article",
      status: "PUBLISHED",
      bodyHtml
    },
    update: { title: "Baixar o pacote de agentes", status: "PUBLISHED", bodyHtml }
  });

  const bonusHtml = [
    "<h2>Bônus de lançamento: Guia 50 Claude Skills</h2>",
    "<p>As 50 skills organizadas por categoria, com o kit inicial de 7 para quem está começando e como combinar cada skill com os times de agentes.</p>",
    `<p><a href="${AGENT_PACK_ACADEMY_PATH}">Abrir a página do produto e baixar o guia em PDF</a></p>`
  ].join("\n");

  await prisma.courseLesson.upsert({
    where: { moduleId_slug: { moduleId: moduleRow.id, slug: "bonus-guia-50-claude-skills" } },
    create: {
      moduleId: moduleRow.id,
      slug: "bonus-guia-50-claude-skills",
      sortOrder: 1,
      title: "Bônus: Guia 50 Claude Skills (PDF)",
      lessonType: "article",
      status: "PUBLISHED",
      bodyHtml: bonusHtml
    },
    update: { title: "Bônus: Guia 50 Claude Skills (PDF)", status: "PUBLISHED", bodyHtml: bonusHtml }
  });

  return course;
}

export type AcademyDeliveryResult = {
  userId: string;
  createdAccount: boolean;
  /** Link para criar senha (conta nova); null para quem já tinha conta. */
  setPasswordToken: string | null;
};

/**
 * Cria/vincula a conta da Academia pelo e-mail da compra e matricula no
 * produto. Conta nova nasce com senha aleatória desconhecida: o comprador
 * cria a própria senha pelo link de redefinição enviado por e-mail.
 */
export async function deliverAgentPackToAcademy(order: {
  buyerName: string;
  buyerEmail: string;
  buyerWhatsapp: string;
}): Promise<AcademyDeliveryResult> {
  const email = order.buyerEmail.trim().toLowerCase();
  const course = await ensureAgentPackCourse();

  let user = await prisma.user.findUnique({ where: { email } });
  let createdAccount = false;
  let setPasswordToken: string | null = null;

  if (!user) {
    try {
      user = await prisma.user.create({
        data: {
          name: order.buyerName.trim(),
          email,
          passwordHash: await hashPassword(randomBytes(32).toString("base64url")),
          role: "CLIENT",
          status: "ACTIVE",
          company: ACADEMY_STORE_CUSTOMER_MARKER,
          phone: order.buyerWhatsapp
        }
      });
      createdAccount = true;
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
      user = await prisma.user.findUnique({ where: { email } });
      if (!user) throw error;
    }
  }

  await prisma.courseEnrollment.upsert({
    where: { userId_courseId: { userId: user.id, courseId: course.id } },
    create: { userId: user.id, courseId: course.id, source: "PURCHASE", status: "ACTIVE" },
    update: { source: "PURCHASE", status: "ACTIVE", expiresAt: null }
  });

  if (createdAccount) {
    setPasswordToken = randomBytes(32).toString("base64url");
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: createHash("sha256").update(setPasswordToken).digest("hex"),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    });
  }

  return { userId: user.id, createdAccount, setPasswordToken };
}

/** Reembolso/contestação: cancela a matrícula se não restar outra compra paga. */
export async function revokeAgentPackAcademyAccess(buyerEmail: string, exceptOrderId: string) {
  const email = buyerEmail.trim().toLowerCase();
  const otherPaid = await prisma.productOrder.count({
    where: { buyerEmail: email, status: "PAID", id: { not: exceptOrderId } }
  });
  if (otherPaid > 0) return;
  const [user, course] = await Promise.all([
    prisma.user.findUnique({ where: { email } }),
    prisma.course.findUnique({ where: { slug: AGENT_PACK_COURSE_SLUG } })
  ]);
  if (!user || !course) return;
  await prisma.courseEnrollment.updateMany({
    where: { userId: user.id, courseId: course.id, status: "ACTIVE" },
    data: { status: "CANCELLED" }
  });
}
