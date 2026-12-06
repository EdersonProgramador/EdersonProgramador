import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

/** Enderecos antigos continuam abrindo o painel nativo do CRM. */
export function AdminCodeStudioFullPage() {
  const [params] = useSearchParams();
  const projectId = params.get("project");
  useEffect(() => {
    const target = new URL("/agencia/admin/", window.location.origin);
    target.searchParams.set("view", "code_studio");
    if (projectId) target.searchParams.set("project", projectId);
    window.location.replace(target.pathname + target.search);
  }, [projectId]);
  return <p>Carregando Code Studio...</p>;
}
