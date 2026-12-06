import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ACADEMY_STORE_PATHS } from "@ederson-agencia/shared";
import { apiGet } from "../api";
import type { AcademyStoreCourseCardData } from "../components/academy/AcademyStoreCourseCard";
import { AcademyStoreShell } from "../components/academy/AcademyStoreShell";
import { useAcademyCartStore } from "../stores/academyCartStore";

export function AcademyCourseCheckoutPage() {
  const { courseSlug } = useParams<{ courseSlug: string }>();
  const navigate = useNavigate();
  const addItem = useAcademyCartStore((state) => state.addItem);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!courseSlug) { setError("Curso indisponível."); return; }
    let active = true;
    void apiGet<{ course: AcademyStoreCourseCardData }>(`/public/academy/courses/${encodeURIComponent(courseSlug)}`)
      .then(({ course }) => { if (active) { addItem(course); navigate(ACADEMY_STORE_PATHS.checkout, { replace: true }); } })
      .catch(() => { if (active) setError("Curso indisponível."); });
    return () => { active = false; };
  }, [courseSlug, addItem, navigate]);
  return <AcademyStoreShell><main className="mx-auto max-w-6xl px-4 py-10">
    <p>{error ?? "Preparando checkout..."}</p>
    {error ? <Link to={ACADEMY_STORE_PATHS.cart}>Voltar ao carrinho</Link> : null}
  </main></AcademyStoreShell>;
}
