import { useEffect, useState } from "react";
import { Code2 } from "lucide-react";
import { DEV_CODE_STUDIO_FIELD_ID, type BrandingWorkspaceData } from "@ederson-agencia/shared";
import { AgencyAcademyApiError, apiGet } from "../services/agencyAcademyApi";
import { DevelopmentCodeStudio } from "./DevelopmentCodeStudio";
import { getProjectWorkspace } from "./project-workspace-api";
import { mergeProjectWorkspaceFields, stripStudioFieldWhileLoading } from "./workspace-fields";
import "@fontsource/material-icons-round";
import "../styles/dev-code-studio.css";

type Project = { id: string; title: string };

export default function CodeStudioView() {
  const [projectId, setProjectId] = useState(() => new URLSearchParams(window.location.search).get("project") ?? "");
  const [projects, setProjects] = useState<Project[]>([]);
  const [fields, setFields] = useState<BrandingWorkspaceData>({});
  const [loading, setLoading] = useState(false);
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void apiGet<{ projects: Project[] }>("/agency/projects")
      .then((data) => { if (active) setProjects(data.projects); })
      .catch((err) => { if (active) setError(err instanceof AgencyAcademyApiError && err.status === 401 ? "Entre pelo login da Agência para acessar os projetos." : err instanceof Error ? err.message : "Erro ao carregar projetos."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!projectId) { setFields({}); setLoadedProjectId(null); setLoading(false); return () => { active = false; }; }
    setLoading(true);
    setLoadedProjectId(null);
    setError(null);
    setFields((previous) => stripStudioFieldWhileLoading(previous));
    void getProjectWorkspace(projectId)
      .then((data) => { if (active) { setFields((previous) => mergeProjectWorkspaceFields(previous, data.workspace.fields)); setLoadedProjectId(projectId); } })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : "Erro ao carregar projeto."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [projectId, reload]);

  function changeProject(id: string) {
    const url = new URL(window.location.href);
    url.searchParams.set("view", "code_studio");
    if (id) url.searchParams.set("project", id); else url.searchParams.delete("project");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    setProjectId(id);
  }

  const raw = projectId && loading ? undefined : typeof fields[DEV_CODE_STUDIO_FIELD_ID] === "string"
    ? fields[DEV_CODE_STUDIO_FIELD_ID] as string : undefined;

  return (
    <section className="flex h-[calc(100dvh-11rem)] min-h-[540px] min-w-0 flex-col gap-3" aria-label="Code Studio">
      <header className="flex flex-wrap items-center gap-3">
        <Code2 className="h-5 w-5 text-indigo-600" aria-hidden />
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
          Projeto
          <select className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900" value={projectId} onChange={(event) => changeProject(event.target.value)}>
            <option value="">Rascunho local (navegador)</option>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
          </select>
        </label>
        <p className="text-xs text-gray-500" role={error ? "alert" : "status"}>
          {error ?? (loading ? "Carregando..." : saving ? "Salvando..." : projectId ? "Workspace salvo no projeto" : "Rascunho salvo neste navegador")}
        </p>
      </header>
      {projectId && loadedProjectId !== projectId ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-gray-200 p-4 text-sm text-gray-600">
          <p>{loading ? "Carregando projeto..." : "Não foi possível carregar o projeto."}</p>
          {!loading ? <button type="button" className="rounded-lg border border-gray-300 px-3 py-2" onClick={() => setReload((value) => value + 1)}>Tentar novamente</button> : null}
        </div>
      ) : (
        <div className="dev-code-studio-shell dev-code-studio-shell--fill dev-code-studio-shell--crm flex min-h-0 flex-1">
          <DevelopmentCodeStudio key={projectId || "local"} projectId={projectId || undefined} workspaceReady storedRaw={raw}
            onStoredChange={(value) => setFields((previous) => ({ ...previous, [DEV_CODE_STUDIO_FIELD_ID]: value }))}
            onError={setError} onSavingChange={setSaving} uiVariant="crm" />
        </div>
      )}
    </section>
  );
}
