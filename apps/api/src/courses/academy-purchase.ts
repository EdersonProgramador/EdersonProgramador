import { prisma } from "../prisma.js";
import { courseContentReady } from "./resolve-study-payload.js";

export async function listPublicSaleCourses() {
  /** Só cursos autorizados para venda na vitrine (PUBLIC_SALE + preço > 0). */
  const courses = await prisma.course.findMany({
    where: {
      status: "PUBLISHED",
      visibility: "PUBLIC_SALE",
      priceCents: { gt: 0 }
    },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }]
  });

  const cards = [];
  for (const course of courses) {
    cards.push({
      id: course.id,
      slug: course.slug,
      title: course.title,
      summary: course.summary,
      priceCents: course.priceCents!,
      currency: course.currency || "BRL",
      coverUrl: course.coverUrl,
      contentReady: await courseContentReady(course),
      purchasable: true,
      visibility: course.visibility
    });
  }
  return cards;
}
