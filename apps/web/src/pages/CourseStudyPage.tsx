import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  FileText,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlayCircle
} from "lucide-react";
import {
  CourseCertificateDocument,
  type CertificateData
} from "../components/courses/CourseCertificateDocument";
import { CourseCover } from "../components/courses/CourseCover";
import { AcademyNav } from "../components/portal/AcademyNav";
import { BrandLogo } from "../components/brand/BrandLogo";
import {
  ACADEMY_APP_BASE,
  applyTanarStudyFallback,
  COURSES_UI,
  FL_COURSE,
  logoutHomePathForContext,
  TANAR_COURSE,
  tanarBiblePageForLesson
} from "@ederson-agencia/shared";
import { ApiError, apiAssetUrl, apiGet, apiPost, apiPut } from "../api";
import { isYoutubeUrl } from "../lib/youtube";
import { sanitizeHtml } from "../lib/sanitize-html";
import type { TelegramConfig } from "../courses/telegram";
import { ThemeToggle } from "../components/theme/ThemeToggle";
import { useAcademySession, useAuthStore } from "../stores/authStore";
import { FichamentoWorkspace } from "../components/fichamento/FichamentoWorkspace";
import { LessonFichamentoBlock } from "../components/fichamento/LessonFichamentoBlock";
import { LessonConsumo } from "../components/fichamento/LessonConsumo";
import { LessonFichamentoMode } from "../components/fichamento/LessonFichamentoMode";
import { LessonPesquisaMode } from "../components/pesquisa/LessonPesquisaMode";
import { markPesquisaHandoffToFichamento } from "../lib/lesson-pesquisa-session";
import { CourseLibraryView } from "../components/library/CourseLibraryView";
import "../styles/course-certificate.css";
import "../styles/course-library.css";
import "../styles/course-study.css";
import "../styles/fichamento-editor.css";

type CurriculumItem = {
  order: number;
  type: "document" | "video" | "article";
  id: string;
  slug: string;
  title: string;
  module?: number | null;
  moduleTitle?: string;
  section?: number;
  sectionTitle?: string;
  indexInSection?: number;
  countInSection?: number;
  breadcrumb: string[];
  prev: string | null;
  next: string | null;
};

type CoursePayload = {
  course: { slug: string; title: string; summary: string | null; coverUrl?: string | null };
  curriculum: {
    items: CurriculumItem[];
    modules: { module: number; title: string }[];
    mediaBase: string;
    documentBase: string;
    videoExtensions: string[];
  };
  lessonNotes: Record<string, { html?: string; displayTitle?: string }>;
  bonusContent: { slug: string; title: string; html?: string }[];
  videoManifest: { total: number; present: number; files: Record<string, string> };
  telegram: TelegramConfig;
  telegramMessageMap: Record<string, number>;
  completedSlugs: string[];
  progress?: { completed: number; total: number; percent: number; isComplete: boolean };
  repetitions?: {
    goalMax: number | null;
    completedCount: number;
    activeCycle: number;
    goalReached: boolean;
    unlimited: boolean;
    canStartNext: boolean;
  };
  moduleRepetitions?: ModuleRepetitionState[];
  certificate?: CertificateData | null;
};

type ModuleRepetitionState = {
  moduleNumber: number;
  moduleTitle: string;
  goalMax: number | null;
  completedCount: number;
  activeCycle: number;
  goalReached: boolean;
  unlimited: boolean;
  canStartNext: boolean;
};

type FichamentoBundle = {
  lessons: Record<string, { docJson: string | null; docHtml: string | null }>;
  modules: Record<number, { moduleTitle: string | null; docJson: string | null; docHtml: string | null }>;
  course: { docJson: string | null; docHtml: string | null } | null;
  outline: { moduleNumber: number; title: string }[];
};

const COURSE_SIDEBAR_COLLAPSED_KEY = "academy-course-sidebar-collapsed";

function isFichamentoImmersiveSubPath(subPath: string): boolean {
  return (
    /^fichamento\/aula\/.+/.test(subPath) ||
    subPath === "fichamento/curso" ||
    /^fichamento\/modulo\/\d+$/.test(subPath)
  );
}

function isPesquisaAulaSubPath(subPath: string): boolean {
  return /^pesquisa\/aula\/.+/.test(subPath);
}

function isStudyImmersiveSubPath(subPath: string): boolean {
  return isFichamentoImmersiveSubPath(subPath) || isPesquisaAulaSubPath(subPath);
}

function readSidebarCollapsedPreference(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(COURSE_SIDEBAR_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function CourseStudyPage() {
  const { courseSlug, "*": rest } = useParams<{ courseSlug: string; "*": string }>();
  const subPath = rest?.replace(/^\//, "") ?? "";
  const moduleFichamentoMatch = subPath.match(/^fichamento\/modulo\/(\d+)$/);
  const moduleFichamentoNum = moduleFichamentoMatch ? Number(moduleFichamentoMatch[1]) : null;
  const isCourseFichamento = subPath === "fichamento/curso";
  const fichamentoAulaMatch = subPath.match(/^fichamento\/aula\/(.+)$/);
  const fichamentoLessonSlug = fichamentoAulaMatch
    ? decodeURIComponent(fichamentoAulaMatch[1].replace(/\+/g, " "))
    : "";
  const isLessonFichamentoMode = Boolean(fichamentoLessonSlug);
  const pesquisaAulaMatch = subPath.match(/^pesquisa\/aula\/(.+)$/);
  const pesquisaLessonSlug = pesquisaAulaMatch
    ? decodeURIComponent(pesquisaAulaMatch[1].replace(/\+/g, " "))
    : "";
  const isLessonPesquisaMode = Boolean(pesquisaLessonSlug);
  const isCertificateView = subPath === "certificado";
  const isBonusPath = subPath.startsWith("bonus/");
  const libraryBookMatch = subPath.match(/^biblioteca\/([^/]+)(?:\/p\/(\d+))?$/);
  const libraryBookSlug = libraryBookMatch?.[1];
  const libraryPageParam = libraryBookMatch?.[2] ? Number.parseInt(libraryBookMatch[2], 10) : undefined;
  const libraryInitialPage =
    libraryPageParam != null && Number.isFinite(libraryPageParam) && libraryPageParam > 0
      ? libraryPageParam
      : undefined;
  const isLibraryList = subPath === "biblioteca";
  const lessonSlug =
    !isCertificateView &&
    !moduleFichamentoMatch &&
    !isCourseFichamento &&
    !fichamentoAulaMatch &&
    !pesquisaAulaMatch &&
    !isBonusPath &&
    !isLibraryList &&
    !libraryBookMatch
      ? subPath
      : "";
  const navigate = useNavigate();
  const user = useAcademySession()?.user;
  const clearSession = useAuthStore((s) => s.clearSession);

  const [payload, setPayload] = useState<CoursePayload | null>(null);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarDesktopCollapsed, setSidebarDesktopCollapsed] = useState(readSidebarCollapsedPreference);
  const [studyFocusMode, setStudyFocusMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [certificate, setCertificate] = useState<CertificateData | null>(null);
  const [fichamento, setFichamento] = useState<FichamentoBundle | null>(null);
  const [repetitions, setRepetitions] = useState<CoursePayload["repetitions"] | null>(null);
  const [repetitionToast, setRepetitionToast] = useState<number | null>(null);
  const [moduleRepetitions, setModuleRepetitions] = useState<ModuleRepetitionState[]>([]);
  const [moduleRepetitionToast, setModuleRepetitionToast] = useState<{
    moduleNumber: number;
    cycleNumber: number;
  } | null>(null);
  const [activeLessonNote, setActiveLessonNote] = useState<{
    html?: string;
    displayTitle?: string;
  } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(COURSE_SIDEBAR_COLLAPSED_KEY, sidebarDesktopCollapsed ? "1" : "0");
    } catch {
      /* ignore quota / private mode */
    }
  }, [sidebarDesktopCollapsed]);

  const isStudyImmersiveRoute = isStudyImmersiveSubPath(subPath);
  const studyImmersive = studyFocusMode || isStudyImmersiveRoute;

  useEffect(() => {
    if (isStudyImmersiveSubPath(subPath)) {
      setSidebarOpen(false);
      setSidebarDesktopCollapsed(true);
    } else {
      setStudyFocusMode(false);
    }
  }, [subPath]);

  useEffect(() => {
    if (!studyImmersive) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && studyFocusMode) setStudyFocusMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [studyImmersive, studyFocusMode]);

  const loadCoursePayload = useCallback(async (bustCache = false, retriedNetwork = false) => {
    if (!courseSlug) return;
    try {
      const suffix = bustCache ? `?v=${Date.now()}` : "";
      const raw = await apiGet<CoursePayload>(`/courses/${courseSlug}${suffix}`);
      const data = applyTanarStudyFallback(raw);
      setPayload(data);
      setRepetitions(data.repetitions ?? null);
      setModuleRepetitions(data.moduleRepetitions ?? []);
      setCompleted(new Set(data.completedSlugs));
      setCertificate(data.certificate ?? null);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 501) {
        setError("content-not-configured");
        return;
      }
      if (err instanceof ApiError && err.status === 0 && !retriedNetwork) {
        await new Promise((resolve) => window.setTimeout(resolve, 2800));
        await loadCoursePayload(true, true);
        return;
      }
      setError(err instanceof Error ? err.message : "Erro ao carregar curso.");
    }
  }, [courseSlug]);

  useEffect(() => {
    void loadCoursePayload();
  }, [loadCoursePayload]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "hidden") return;
      void loadCoursePayload(true);
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loadCoursePayload]);

  useEffect(() => {
    if (!courseSlug) return;
    void apiGet<FichamentoBundle>(`/courses/${courseSlug}/fichamento`)
      .then(setFichamento)
      .catch(() => setFichamento(null));
  }, [courseSlug]);

  const items = payload?.curriculum.items ?? [];
  const bySlug = useMemo(() => new Map(items.map((i) => [i.slug, i])), [items]);
  const activeItem = lessonSlug ? bySlug.get(lessonSlug) : undefined;
  const fichamentoModeItem = fichamentoLessonSlug ? bySlug.get(fichamentoLessonSlug) : undefined;
  const pesquisaModeItem = pesquisaLessonSlug ? bySlug.get(pesquisaLessonSlug) : undefined;
  const noteLessonSlug = activeItem?.slug ?? fichamentoModeItem?.slug ?? pesquisaModeItem?.slug;

  useEffect(() => {
    if (!courseSlug || !noteLessonSlug || !payload) {
      setActiveLessonNote(null);
      return;
    }
    const noteItem = bySlug.get(noteLessonSlug);
    if (!noteItem) {
      setActiveLessonNote(null);
      return;
    }
    const bundled = payload.lessonNotes[noteItem.slug];
    if (bundled?.html) {
      setActiveLessonNote(bundled);
      return;
    }
    let cancelled = false;
    void apiGet<{ html?: string; displayTitle?: string }>(
      `/courses/${courseSlug}/lessons/${encodeURIComponent(noteItem.slug)}`
    )
      .then((note) => {
        if (!cancelled) setActiveLessonNote(note);
      })
      .catch(() => {
        if (!cancelled) {
          setActiveLessonNote(bundled ?? { displayTitle: noteItem.title });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [courseSlug, noteLessonSlug, payload, bySlug]);
  const activeBonus = isBonusPath
    ? payload?.bonusContent.find((b) => b.slug === subPath.replace(/^bonus\//, ""))
    : undefined;
  const moduleFichamentoTitle =
    moduleFichamentoNum != null
      ? items.find((i) => i.module === moduleFichamentoNum)?.moduleTitle ??
        fichamento?.outline.find((m) => m.moduleNumber === moduleFichamentoNum)?.title
      : undefined;

  useEffect(() => {
    if (!isCertificateView || !courseSlug || certificate) return;
    void (async () => {
      try {
        const res = await apiGet<{ certificate: CertificateData }>(`/courses/${courseSlug}/certificate`);
        setCertificate(res.certificate);
      } catch {
        /* progress gate — handled in UI */
      }
    })();
  }, [isCertificateView, courseSlug, certificate]);

  const fichamentoAulaPath = useCallback((lessonSlug: string) => `fichamento/aula/${encodeURIComponent(lessonSlug)}`, []);
  const pesquisaAulaPath = useCallback((lessonSlug: string) => `pesquisa/aula/${encodeURIComponent(lessonSlug)}`, []);

  const goLesson = useCallback(
    (slug: string) => {
      if (!courseSlug) return;
      navigate(`${ACADEMY_APP_BASE}/cursos/${courseSlug}/${slug}`);
      setSidebarOpen(false);
    },
    [courseSlug, navigate]
  );

  const toggleDone = async (slug: string, done: boolean) => {
    if (!courseSlug) return;
    const next = new Set(completed);
    if (done) next.add(slug);
    else next.delete(slug);
    setCompleted(next);
    const res = await apiPut<{
      certificate?: CertificateData | null;
      progress?: { isComplete: boolean; completed: number; total: number; percent: number };
      repetitions?: CoursePayload["repetitions"];
      repetitionJustCompleted?: number | null;
      moduleRepetitions?: ModuleRepetitionState[];
      moduleRepetitionJustCompleted?: { moduleNumber: number; cycleNumber: number } | null;
      completedSlugs?: string[];
    }>(`/courses/${courseSlug}/progress`, { lessonSlug: slug, completed: done });
    if (res.repetitions) setRepetitions(res.repetitions);
    if (res.repetitionJustCompleted) setRepetitionToast(res.repetitionJustCompleted);
    if (res.moduleRepetitions) setModuleRepetitions(res.moduleRepetitions);
    if (res.moduleRepetitionJustCompleted) setModuleRepetitionToast(res.moduleRepetitionJustCompleted);
    if (res.certificate) setCertificate(res.certificate);
    else if (res.progress && !res.progress.isComplete) setCertificate(null);
  };

  async function startNextRepetition() {
    if (!courseSlug) return;
    const res = await apiPost<{
      completedSlugs: string[];
      repetitions: CoursePayload["repetitions"];
      moduleRepetitions?: ModuleRepetitionState[];
    }>(`/courses/${courseSlug}/repetitions/start-next`, {});
    setCompleted(new Set(res.completedSlugs));
    setRepetitions(res.repetitions);
    setRepetitionToast(null);
    setCertificate(null);
    setModuleRepetitions(res.moduleRepetitions ?? []);
  }

  async function startNextModuleRepetition(moduleNumber: number) {
    if (!courseSlug) return;
    const res = await apiPost<{
      completedSlugs: string[];
      repetitions: CoursePayload["repetitions"];
      moduleRepetitions: ModuleRepetitionState[];
      progress?: { isComplete: boolean };
    }>(`/courses/${courseSlug}/modules/${moduleNumber}/repetitions/start-next`, {});
    setCompleted(new Set(res.completedSlugs));
    setRepetitions(res.repetitions ?? null);
    setModuleRepetitions(res.moduleRepetitions);
    setModuleRepetitionToast(null);
    if (res.progress && !res.progress.isComplete) setCertificate(null);
  }

  const moduleRepsByNumber = useMemo(() => {
    const map = new Map<number, ModuleRepetitionState>();
    for (const row of moduleRepetitions) map.set(row.moduleNumber, row);
    return map;
  }, [moduleRepetitions]);

  useEffect(() => {
    const navItem = fichamentoModeItem ?? pesquisaModeItem ?? activeItem;
    const onKey = (e: KeyboardEvent) => {
      if (!navItem || e.target instanceof HTMLInputElement) return;
      const targetSlug = (slug: string) => {
        if (isLessonFichamentoMode) return fichamentoAulaPath(slug);
        if (isLessonPesquisaMode) return pesquisaAulaPath(slug);
        return slug;
      };
      if (e.key === "ArrowLeft" && navItem.prev) goLesson(targetSlug(navItem.prev));
      if (e.key === "ArrowRight" && navItem.next) goLesson(targetSlug(navItem.next));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    activeItem,
    fichamentoModeItem,
    pesquisaModeItem,
    isLessonFichamentoMode,
    isLessonPesquisaMode,
    goLesson,
    fichamentoAulaPath,
    pesquisaAulaPath
  ]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.slug.includes(q) || i.id.toLowerCase().includes(q) || i.title.toLowerCase().includes(q)
    );
  }, [items, search]);

  const trackableSlugs = useMemo(() => items.map((i) => i.slug), [items]);
  const completedTrackable = useMemo(
    () => trackableSlugs.filter((slug) => completed.has(slug)).length,
    [trackableSlugs, completed]
  );
  const progressPct = trackableSlugs.length
    ? Math.round((completedTrackable / trackableSlugs.length) * 100)
    : 0;
  const courseComplete = progressPct >= 100 && trackableSlugs.length > 0;

  if (error) {
    const notConfigured = error === "content-not-configured";
    const isNetwork = error.startsWith("Sem conexão com a API");
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-red-300">
          {notConfigured ? COURSES_UI.catalog.contentNotReady : error}
        </p>
        {isNetwork ? (
          <button
            type="button"
            className="btn-primary mt-4 inline-flex min-h-11 items-center"
            onClick={() => {
              setError(null);
              void loadCoursePayload(true);
            }}
          >
            {COURSES_UI.study.loadRetry}
          </button>
        ) : null}
        {notConfigured && courseSlug !== FL_COURSE.slug ? (
          <Link to={`${ACADEMY_APP_BASE}/cursos/${FL_COURSE.slug}`} className="btn-primary mt-4 inline-flex min-h-11 items-center">
            {COURSES_UI.catalog.openFlTrail}
          </Link>
        ) : null}
        <Link to={ACADEMY_APP_BASE} className="btn-secondary mt-4 inline-flex min-h-11 items-center">
          Voltar à academia
        </Link>
      </div>
    );
  }

  if (!payload) {
    return <div className="course-text-muted p-8">{COURSES_UI.study.loading}</div>;
  }

  const videoFile = (id: string) => payload.videoManifest.files[id];

  return (
    <div
      className={`course-study surface-light min-h-screen bg-[var(--course-surface-main)]${
        studyImmersive ? " is-study-focus" : ""
      }`}
    >
      <header className="course-study__header app-shell-header">
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              className="btn-secondary inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center p-2 lg:hidden"
              aria-label="Abrir sumário do curso"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to={ACADEMY_APP_BASE} className="min-w-0 shrink">
              <BrandLogo size="sm" />
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle compact />
            {user ? <AcademyNav user={user} /> : null}
            <button
              type="button"
              className="btn-secondary inline-flex min-h-11 min-w-11 items-center justify-center p-2"
              aria-label="Encerrar sessão"
              title="Encerrar sessão"
              onClick={() => {
                clearSession("academy");
                try {
                  sessionStorage.setItem("academy_logged_out", "1");
                } catch {
                  /* ignore */
                }
                navigate(logoutHomePathForContext("academy"), { replace: true });
              }}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <div
        className={`course-study__layout${sidebarDesktopCollapsed ? " is-sidebar-collapsed" : ""}`}
      >
        <aside
          className={`course-study__sidebar ${sidebarOpen ? "is-open" : ""}${
            sidebarDesktopCollapsed ? " is-desktop-collapsed" : ""
          }`}
        >
          <div className="course-study__sidebar-head">
            <div className="course-study__sidebar-head-row">
              <div className="course-study__sidebar-head-titles min-w-0">
                <p className="text-xs uppercase tracking-wider text-brand-primary">
                  {COURSES_UI.study.sidebarEyebrow}
                </p>
                <h1 className="text-lg font-bold">{payload.course.title}</h1>
                <p className="course-text-subtle text-xs">{COURSES_UI.study.sidebarSubtitle}</p>
              </div>
              <button
                type="button"
                className="course-study__sidebar-toggle btn-secondary hidden shrink-0 lg:inline-flex"
                aria-label={COURSES_UI.study.sidebarCollapse}
                title={COURSES_UI.study.sidebarCollapse}
                onClick={() => setSidebarDesktopCollapsed(true)}
              >
                <PanelLeftClose className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                className="course-study__sidebar-toggle btn-secondary inline-flex shrink-0 lg:hidden"
                aria-label="Fechar menu"
                onClick={() => setSidebarOpen(false)}
              >
                <PanelLeftClose className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <input
              className="input mt-3 text-sm"
              type="search"
              placeholder={COURSES_UI.study.searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="course-text-muted mt-3 text-xs">
              {COURSES_UI.study.progressLabel}: {completedTrackable} / {trackableSlugs.length} ({progressPct}
              %)
              {repetitions ? (
                <span className="mt-1 block text-brand-primary">
                  {COURSES_UI.study.repetitionCycle(repetitions.activeCycle)}
                </span>
              ) : null}
            </div>
            <div className="course-study__progress-track mt-1 h-1.5 overflow-hidden rounded-full">
              <div className="h-full bg-brand-primary transition-all" style={{ width: `${progressPct}%` }} />
            </div>
            {repetitions ? (
              <div className="course-text-muted mt-2 space-y-1 text-xs">
                <p>
                  {COURSES_UI.study.repetitionLabel}: <strong>{repetitions.completedCount}</strong>
                  {!repetitions.unlimited && repetitions.goalMax != null
                    ? ` · ${COURSES_UI.study.repetitionGoalProgress(repetitions.completedCount, repetitions.goalMax)}`
                    : repetitions.unlimited
                      ? ` · ${COURSES_UI.adminCourses.repetitionUnlimited}`
                      : null}
                </p>
                {repetitionToast ? (
                  <p className="font-medium text-green-400">{COURSES_UI.study.repetitionJustDone(repetitionToast)}</p>
                ) : null}
                {repetitions.canStartNext && !repetitions.goalReached ? (
                  <div className="space-y-1 pt-1">
                    <button type="button" className="btn-primary w-full text-xs" onClick={() => void startNextRepetition()}>
                      {COURSES_UI.study.repetitionStartNext}
                    </button>
                    <p className="course-text-faint text-[0.65rem] leading-snug">{COURSES_UI.study.repetitionStartHint}</p>
                  </div>
                ) : repetitions.goalReached ? (
                  <p className="text-brand-primary">{COURSES_UI.study.repetitionGoalDone}</p>
                ) : null}
              </div>
            ) : null}
            {courseComplete && certificate ? (
              <div className="course-certificate-banner">
                <p>{COURSES_UI.study.certificateReadyTitle}</p>
                <p>{COURSES_UI.study.certificateReadyBody}</p>
                <button type="button" className="btn-primary mt-3 w-full text-sm" onClick={() => goLesson("certificado")}>
                  {COURSES_UI.study.certificateOpen}
                </button>
              </div>
            ) : null}
            <button type="button" className="btn-secondary mt-3 w-full text-sm" onClick={() => goLesson("fichamento/curso")}>
              {COURSES_UI.study.fichamentoOpenCourse}
            </button>
            <button type="button" className="btn-secondary mt-2 w-full text-sm" onClick={() => goLesson("biblioteca")}>
              {COURSES_UI.study.libraryOpen}
            </button>
          </div>
          <nav className="course-study__toc" aria-label={COURSES_UI.study.curriculumHeading}>
            <p className="course-study__toc-heading">{COURSES_UI.study.curriculumHeading}</p>
            {search ? (
              <ul className="space-y-1">
                {filteredItems.map((item) => (
                  <li key={item.slug}>
                    <TocLessonLink
                      item={item}
                      lessonNumber={item.indexInSection ?? item.order + 1}
                      biblePage={
                        payload?.course.slug === TANAR_COURSE.slug
                          ? tanarBiblePageForLesson(item.slug, item.sectionTitle)
                          : null
                      }
                      isActive={
                        lessonSlug === item.slug ||
                        fichamentoLessonSlug === item.slug ||
                        pesquisaLessonSlug === item.slug
                      }
                      isDone={completed.has(item.slug)}
                      hasVideo={Boolean(videoFile(item.id))}
                      isYoutube={isYoutubeUrl(videoFile(item.id))}
                      onOpen={() => goLesson(item.slug)}
                      onToggleDone={(done) => void toggleDone(item.slug, done)}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <TocTree
                items={items}
                bonus={payload.bonusContent}
                activeSlug={fichamentoLessonSlug || pesquisaLessonSlug || lessonSlug || subPath}
                completed={completed}
                showBiblePages={payload.course.slug === TANAR_COURSE.slug}
                moduleRepsByNumber={moduleRepsByNumber}
                moduleRepetitionToast={moduleRepetitionToast}
                hasVideo={(id) => Boolean(videoFile(id))}
                isYoutube={(id) => isYoutubeUrl(videoFile(id))}
                onSelect={goLesson}
                onSelectBonus={(slug) => goLesson(`bonus/${slug}`)}
                onModuleFichamento={(moduleNum) => goLesson(`fichamento/modulo/${moduleNum}`)}
                onToggleDone={(slug, done) => void toggleDone(slug, done)}
                onStartModuleRepetition={(moduleNum) => void startNextModuleRepetition(moduleNum)}
              />
            )}
          </nav>
        </aside>

        {sidebarOpen ? (
          <button
            type="button"
            className="course-study__backdrop lg:hidden"
            aria-label="Fechar menu"
            onClick={() => setSidebarOpen(false)}
          />
        ) : null}

        {sidebarDesktopCollapsed ? (
          <button
            type="button"
            className="course-study__sidebar-expand btn-secondary"
            aria-label={COURSES_UI.study.sidebarExpand}
            title={COURSES_UI.study.sidebarExpand}
            onClick={() => setSidebarDesktopCollapsed(false)}
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden />
          </button>
        ) : null}

        <main className="course-study__main">
          {(isLibraryList || libraryBookSlug) && courseSlug ? (
            <CourseLibraryView
              courseSlug={courseSlug}
              bookSlug={libraryBookSlug}
              initialPage={libraryInitialPage}
              onOpenBook={(slug) => goLesson(`biblioteca/${slug}`)}
              onBackToCourse={() => goLesson("")}
              onBackToLibrary={() => goLesson("biblioteca")}
            />
          ) : moduleFichamentoNum != null && courseSlug && payload ? (
            <FichamentoWorkspace
              courseSlug={courseSlug}
              courseTitle={payload.course.title}
              mode="module"
              moduleNumber={moduleFichamentoNum}
              moduleTitle={moduleFichamentoTitle ?? undefined}
              initialHtml={fichamento?.modules[moduleFichamentoNum]?.docHtml}
              initialJson={fichamento?.modules[moduleFichamentoNum]?.docJson}
              onBack={() => goLesson("")}
              onCompiled={(html, json) =>
                setFichamento((prev) =>
                  prev
                    ? {
                        ...prev,
                        modules: {
                          ...prev.modules,
                          [moduleFichamentoNum]: {
                            ...(prev.modules[moduleFichamentoNum] ?? {
                              moduleTitle: moduleFichamentoTitle ?? null,
                              docJson: null,
                              docHtml: null
                            }),
                            docHtml: html,
                            docJson: json !== undefined ? json : (prev.modules[moduleFichamentoNum]?.docJson ?? null)
                          }
                        }
                      }
                    : prev
                )
              }
            />
          ) : isCourseFichamento && courseSlug && payload ? (
            <FichamentoWorkspace
              courseSlug={courseSlug}
              courseTitle={payload.course.title}
              mode="course"
              initialHtml={fichamento?.course?.docHtml}
              initialJson={fichamento?.course?.docJson}
              onBack={() => goLesson("")}
              onCompiled={(html, json) =>
                setFichamento((prev) =>
                  prev
                    ? {
                        ...prev,
                        course: {
                          docHtml: html,
                          docJson: json !== undefined ? json : (prev.course?.docJson ?? null)
                        }
                      }
                    : prev
                )
              }
            />
          ) : isCertificateView ? (
            certificate ? (
              <div className="course-certificate-print-root">
                <CourseCertificateDocument data={certificate} />
                <div className="course-certificate-actions course-certificate-no-print">
                  <button type="button" className="btn-primary" onClick={() => window.print()}>
                    {COURSES_UI.study.certificatePrint}
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => goLesson("")}>
                    {COURSES_UI.study.certificateBack}
                  </button>
                </div>
              </div>
            ) : (
              <p className="course-text-muted text-sm">{COURSES_UI.study.certificateReadyBody}</p>
            )
          ) : isLessonPesquisaMode && !pesquisaModeItem && courseSlug && payload ? (
            <article className="panel p-6">
              <p className="text-sm text-red-400">{COURSES_UI.study.pesquisaModeLessonNotFound}</p>
              <p className="course-text-faint mt-2 font-mono text-xs">{pesquisaLessonSlug}</p>
              <button type="button" className="btn-secondary mt-4" onClick={() => goLesson("")}>
                {COURSES_UI.study.fichamentoBackLesson}
              </button>
            </article>
          ) : isLessonPesquisaMode && pesquisaModeItem && courseSlug && payload ? (
            <LessonPesquisaMode
              item={pesquisaModeItem}
              displayTitle={activeLessonNote?.displayTitle ?? pesquisaModeItem.title}
              onExitLessonView={() => goLesson(pesquisaModeItem.slug)}
              onOpenFichamentoMode={() => {
                markPesquisaHandoffToFichamento(pesquisaModeItem.slug);
                goLesson(fichamentoAulaPath(pesquisaModeItem.slug));
              }}
              onPrev={
                pesquisaModeItem.prev ? () => goLesson(pesquisaAulaPath(pesquisaModeItem.prev!)) : undefined
              }
              onNext={
                pesquisaModeItem.next ? () => goLesson(pesquisaAulaPath(pesquisaModeItem.next!)) : undefined
              }
            />
          ) : isLessonFichamentoMode && !fichamentoModeItem && courseSlug && payload ? (
            <article className="panel p-6">
              <p className="text-sm text-red-400">{COURSES_UI.study.fichamentoModeLessonNotFound}</p>
              <p className="course-text-faint mt-2 font-mono text-xs">{fichamentoLessonSlug}</p>
              <button type="button" className="btn-secondary mt-4" onClick={() => goLesson("")}>
                {COURSES_UI.study.fichamentoBackLesson}
              </button>
            </article>
          ) : isLessonFichamentoMode && fichamentoModeItem && courseSlug && payload ? (
            <LessonFichamentoMode
              courseSlug={courseSlug}
              item={fichamentoModeItem}
              displayTitle={activeLessonNote?.displayTitle ?? fichamentoModeItem.title}
              noteHtml={activeLessonNote?.html ?? payload.lessonNotes[fichamentoModeItem.slug]?.html}
              videoSrc={
                videoFile(fichamentoModeItem.id) ? apiAssetUrl(videoFile(fichamentoModeItem.id)!) : null
              }
              pdfSrc={lessonPdfSrc(
                fichamentoModeItem,
                payload.curriculum.documentBase,
                payload.videoManifest.files
              )}
              telegram={payload.telegram}
              telegramMessageMap={payload.telegramMessageMap}
              fichamentoJson={fichamento?.lessons[fichamentoModeItem.slug]?.docJson}
              fichamentoHtml={fichamento?.lessons[fichamentoModeItem.slug]?.docHtml}
              onExitLessonView={() => goLesson(fichamentoModeItem.slug)}
              onOpenPesquisaFullscreen={() => goLesson(pesquisaAulaPath(fichamentoModeItem.slug))}
              onPrev={
                fichamentoModeItem.prev
                  ? () => goLesson(fichamentoAulaPath(fichamentoModeItem.prev!))
                  : undefined
              }
              onNext={
                fichamentoModeItem.next
                  ? () => goLesson(fichamentoAulaPath(fichamentoModeItem.next!))
                  : undefined
              }
            />
          ) : !activeItem && !activeBonus ? (
            <div className="course-study__welcome panel p-5 sm:p-8">
              <CourseCover
                title={payload.course.title}
                coverUrl={payload.course.coverUrl}
                courseSlug={payload.course.slug}
                className="course-cover--welcome"
              />
              <h2 className="text-2xl font-bold">{payload.course.title}</h2>
              {payload.course.summary ? <p className="course-text-muted mt-3 text-sm leading-relaxed">{payload.course.summary}</p> : null}
              <p className="course-text-subtle mt-4 text-sm leading-relaxed">{COURSES_UI.study.welcomeHint}</p>
              {items[0] ? (
                <button type="button" className="btn-primary mt-6" onClick={() => goLesson(items[0].slug)}>
                  {COURSES_UI.study.startButton}
                </button>
              ) : null}
              {courseComplete && certificate ? (
                <button type="button" className="btn-secondary mt-3" onClick={() => goLesson("certificado")}>
                  {COURSES_UI.study.certificateOpen}
                </button>
              ) : null}
            </div>
          ) : activeBonus ? (
            <article className="panel p-6 md:p-8">
              <h2 className="text-xl font-bold">{activeBonus.title}</h2>
              {activeBonus.html ? (
                <div className="course-lesson-prose mt-4 text-sm" dangerouslySetInnerHTML={{ __html: sanitizeHtml(activeBonus.html) }} />
              ) : null}
            </article>
          ) : activeItem && courseSlug ? (
            <LessonPanel
              courseSlug={courseSlug}
              item={activeItem}
              note={activeLessonNote ?? payload.lessonNotes[activeItem.slug]}
              documentBase={payload.curriculum.documentBase}
              mediaFiles={payload.videoManifest.files}
              videoSrc={videoFile(activeItem.id) ? apiAssetUrl(videoFile(activeItem.id)!) : null}
              telegram={payload.telegram}
              telegramMessageMap={payload.telegramMessageMap}
              done={completed.has(activeItem.slug)}
              onToggleDone={(d) => void toggleDone(activeItem.slug, d)}
              fichamentoSlot={
                <LessonFichamentoBlock
                  courseSlug={courseSlug}
                  lessonSlug={activeItem.slug}
                  lessonTitle={activeLessonNote?.displayTitle ?? activeItem.title}
                  initialJson={fichamento?.lessons[activeItem.slug]?.docJson}
                  initialHtml={fichamento?.lessons[activeItem.slug]?.docHtml}
                />
              }
              onOpenPesquisaMode={() => goLesson(pesquisaAulaPath(activeItem.slug))}
              onOpenFichamentoMode={() => goLesson(fichamentoAulaPath(activeItem.slug))}
            />
          ) : null}

          {pesquisaModeItem && isLessonPesquisaMode ? (
            <nav className="mt-4 flex flex-col-reverse gap-3 border-t border-white/10 pt-4 sm:flex-row sm:flex-wrap sm:justify-between lg:hidden">
              {pesquisaModeItem.prev ? (
                <button
                  type="button"
                  className="btn-secondary inline-flex w-full min-h-11 items-center justify-center gap-1 sm:w-auto"
                  onClick={() => goLesson(pesquisaAulaPath(pesquisaModeItem.prev!))}
                >
                  <ChevronLeft className="h-4 w-4" /> Anterior
                </button>
              ) : (
                <span className="hidden sm:block" />
              )}
              {pesquisaModeItem.next ? (
                <button
                  type="button"
                  className="btn-primary inline-flex w-full min-h-11 items-center justify-center gap-1 sm:w-auto"
                  onClick={() => goLesson(pesquisaAulaPath(pesquisaModeItem.next!))}
                >
                  Próxima <ChevronRight className="h-4 w-4" />
                </button>
              ) : null}
            </nav>
          ) : fichamentoModeItem && isLessonFichamentoMode ? (
            <nav className="mt-4 flex flex-col-reverse gap-3 border-t border-white/10 pt-4 sm:flex-row sm:flex-wrap sm:justify-between lg:hidden">
              {fichamentoModeItem.prev ? (
                <button
                  type="button"
                  className="btn-secondary inline-flex w-full min-h-11 items-center justify-center gap-1 sm:w-auto"
                  onClick={() => goLesson(fichamentoAulaPath(fichamentoModeItem.prev!))}
                >
                  <ChevronLeft className="h-4 w-4" /> Anterior
                </button>
              ) : (
                <span className="hidden sm:block" />
              )}
              {fichamentoModeItem.next ? (
                <button
                  type="button"
                  className="btn-primary inline-flex w-full min-h-11 items-center justify-center gap-1 sm:w-auto"
                  onClick={() => goLesson(fichamentoAulaPath(fichamentoModeItem.next!))}
                >
                  Próxima <ChevronRight className="h-4 w-4" />
                </button>
              ) : null}
            </nav>
          ) : activeItem ? (
            <nav className="mt-6 flex flex-col-reverse gap-3 border-t border-white/10 pt-4 sm:flex-row sm:flex-wrap sm:justify-between">
              {activeItem.prev ? (
                <button
                  type="button"
                  className="btn-secondary inline-flex w-full min-h-11 items-center justify-center gap-1 sm:w-auto"
                  onClick={() => goLesson(activeItem.prev!)}
                >
                  <ChevronLeft className="h-4 w-4" /> Anterior
                </button>
              ) : (
                <span className="hidden sm:block" />
              )}
              {activeItem.next ? (
                <button
                  type="button"
                  className="btn-primary inline-flex w-full min-h-11 items-center justify-center gap-1 sm:w-auto"
                  onClick={() => goLesson(activeItem.next!)}
                >
                  Próxima <ChevronRight className="h-4 w-4" />
                </button>
              ) : null}
            </nav>
          ) : null}
        </main>
      </div>

      {studyFocusMode && !isStudyImmersiveRoute ? (
        <button
          type="button"
          className="course-study__focus-exit btn-secondary"
          onClick={() => setStudyFocusMode(false)}
        >
          {COURSES_UI.study.studyFocusExit}
        </button>
      ) : null}
    </div>
  );
}

function lessonStatusClass(isActive: boolean, isDone: boolean) {
  const classes: string[] = [];
  if (isActive) classes.push("is-active");
  if (isDone) classes.push("is-done");
  else if (!isActive) classes.push("is-pending");
  return classes.join(" ");
}

function lessonKindLabel(
  item: Pick<CurriculumItem, "type">,
  hasVideo: boolean | undefined,
  isYoutube: boolean | undefined
) {
  if (item.type === "document") return COURSES_UI.study.lessonDocument;
  if (item.type === "article") return COURSES_UI.study.lessonReading;
  if (isYoutube) return COURSES_UI.study.lessonYoutube;
  if (hasVideo) return COURSES_UI.study.lessonVideo;
  return COURSES_UI.study.lessonTelegram;
}

function TocLessonLink({
  item,
  lessonNumber,
  biblePage,
  isActive,
  isDone,
  hasVideo,
  isYoutube,
  onOpen,
  onToggleDone
}: {
  item: Pick<CurriculumItem, "slug" | "id" | "title" | "type" | "sectionTitle">;
  lessonNumber?: number;
  biblePage?: number | null;
  isActive: boolean;
  isDone: boolean;
  hasVideo?: boolean;
  isYoutube?: boolean;
  onOpen: () => void;
  onToggleDone: (done: boolean) => void;
}) {
  const status = lessonStatusClass(isActive, isDone);
  const kind = lessonKindLabel(item, hasVideo, isYoutube);
  const showCode = /^F\d/i.test(item.id);
  const TypeIcon = item.type === "video" ? PlayCircle : FileText;

  return (
    <button type="button" className={`course-study__toc-link w-full ${status}`} onClick={onOpen}>
      <span className="course-study__toc-row">
        <span
          role="checkbox"
          aria-checked={isDone}
          aria-label={isDone ? COURSES_UI.study.lessonCompleted : COURSES_UI.study.lessonPending}
          tabIndex={0}
          className="course-study__toc-status"
          onClick={(e) => {
            e.stopPropagation();
            onToggleDone(!isDone);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              onToggleDone(!isDone);
            }
          }}
        >
          {isDone ? <Check className="h-3 w-3 stroke-[3]" aria-hidden /> : null}
          {!isDone && !isActive ? <Circle className="h-2 w-2 fill-white/15 stroke-none" aria-hidden /> : null}
        </span>
        <span className="course-study__lesson-type" aria-hidden>
          <TypeIcon className="h-4 w-4" strokeWidth={1.75} />
        </span>
        <span className="course-study__toc-body">
          <span className="course-study__toc-title line-clamp-2">{item.title}</span>
          <span className="course-study__toc-meta">
            {lessonNumber != null ? (
              <span className="course-study__lesson-index">{String(lessonNumber).padStart(2, "0")}</span>
            ) : null}
            <span className="course-study__lesson-kind">{kind}</span>
            {biblePage != null ? (
              <span className="course-study__lesson-page">p. {biblePage}</span>
            ) : null}
            {showCode ? <span className="course-study__lesson-code">{item.id}</span> : null}
            {isActive ? <span className="course-study__toc-badge course-study__toc-badge--active">{COURSES_UI.study.statusActive}</span> : null}
          </span>
        </span>
      </span>
    </button>
  );
}

function countDone(lessons: CurriculumItem[], completed: Set<string>) {
  return lessons.filter((l) => completed.has(l.slug)).length;
}

type ModuleGroup = {
  module: number;
  title: string;
  sections: Map<number, CurriculumItem[]>;
};

function isOrphanDocument(item: CurriculumItem) {
  return item.type === "document" && (item.module == null || item.module < 1);
}

function buildModuleGroups(items: CurriculumItem[]) {
  let currentModule: number | null = null;
  const groups: ModuleGroup[] = [];

  for (const item of items) {
    if (isOrphanDocument(item)) continue;
    const mod = item.module ?? 0;
    if (mod !== currentModule) {
      groups.push({ module: mod, title: item.moduleTitle ?? COURSES_UI.study.moduleLabel(mod), sections: new Map() });
      currentModule = mod;
    }
    const g = groups[groups.length - 1];
    const sec = item.section ?? 0;
    if (!g.sections.has(sec)) g.sections.set(sec, []);
    g.sections.get(sec)!.push(item);
  }

  return groups;
}

function moduleLessonsFlat(group: ModuleGroup) {
  return [...group.sections.values()].flat();
}

function sectionLabelDiffers(group: ModuleGroup, sectionTitle: string | undefined) {
  const t = sectionTitle?.trim();
  if (!t) return false;
  const mt = group.title.trim();
  return t !== mt && !mt.endsWith(t) && !t.startsWith("Aula ");
}

function TocTree({
  items,
  bonus,
  activeSlug,
  completed,
  showBiblePages,
  moduleRepsByNumber,
  moduleRepetitionToast,
  hasVideo,
  isYoutube,
  onSelect,
  onSelectBonus,
  onModuleFichamento,
  onToggleDone,
  onStartModuleRepetition
}: {
  items: CurriculumItem[];
  bonus: { slug: string; title: string }[];
  activeSlug: string;
  completed: Set<string>;
  showBiblePages?: boolean;
  moduleRepsByNumber: Map<number, ModuleRepetitionState>;
  moduleRepetitionToast: { moduleNumber: number; cycleNumber: number } | null;
  hasVideo: (id: string) => boolean;
  isYoutube: (id: string) => boolean;
  onSelect: (slug: string) => void;
  onSelectBonus: (slug: string) => void;
  onModuleFichamento: (moduleNumber: number) => void;
  onToggleDone: (slug: string, done: boolean) => void;
  onStartModuleRepetition: (moduleNumber: number) => void;
}) {
  const groups = buildModuleGroups(items);
  const docs = items.filter((i) => isOrphanDocument(i));

  function renderLessonList(lessons: CurriculumItem[]) {
    return (
      <ul className="course-study__lesson-list">
        {lessons.map((item, i) => (
            <li key={item.slug}>
              <TocLessonLink
                item={item}
                lessonNumber={i + 1}
                biblePage={showBiblePages ? tanarBiblePageForLesson(item.slug, item.sectionTitle) : null}
                isActive={activeSlug === item.slug}
                isDone={completed.has(item.slug)}
                hasVideo={hasVideo(item.id)}
                isYoutube={isYoutube(item.id)}
                onOpen={() => onSelect(item.slug)}
                onToggleDone={(done) => onToggleDone(item.slug, done)}
              />
            </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="course-study__module-stack">
      {docs.length ? (
        <details className="course-study__module-block" open={docs.some((d) => d.slug === activeSlug)}>
          <ModuleSummary
            showIndex={false}
            title={COURSES_UI.study.lessonDocument}
            done={countDone(docs, completed)}
            total={docs.length}
          />
          <div className="course-study__module-body">
            <ul className="course-study__lesson-list">
              {docs.map((item, i) => (
                <li key={item.slug}>
                  <TocLessonLink
                    item={item}
                    lessonNumber={i + 1}
                    isActive={activeSlug === item.slug}
                    isDone={completed.has(item.slug)}
                    onOpen={() => onSelect(item.slug)}
                    onToggleDone={(done) => onToggleDone(item.slug, done)}
                  />
                </li>
              ))}
            </ul>
          </div>
        </details>
      ) : null}

      {groups.map((g, gi) => {
        const lessons = moduleLessonsFlat(g);
        const moduleDone = countDone(lessons, completed);
        const moduleTotal = lessons.length;
        const moduleComplete = moduleTotal > 0 && moduleDone === moduleTotal;
        const containsActive = lessons.some((l) => l.slug === activeSlug);
        const moduleRep = moduleRepsByNumber.get(g.module);
        const sectionEntries = [...g.sections.entries()];
        const singleSection =
          sectionEntries.length === 1 ||
          sectionEntries.every(([, ls]) => !sectionLabelDiffers(g, ls[0]?.sectionTitle));

        return (
          <details
            key={g.module}
            className={`course-study__module-block ${moduleComplete ? "is-module-complete" : ""}`}
            open={containsActive || gi < 2}
          >
            <ModuleSummary
              moduleIndex={g.module}
              title={g.title}
              done={moduleDone}
              total={moduleTotal}
            />
            <div className="course-study__module-body">
              {singleSection ? (
                renderLessonList(lessons)
              ) : (
                sectionEntries.map(([sec, sectionLessons]) => {
                  const label = sectionLessons[0]?.sectionTitle ?? `Seção ${sec}`;
                  const sectionActive = sectionLessons.some((l) => l.slug === activeSlug);
                  const sectionDone = countDone(sectionLessons, completed);
                  const sectionTotal = sectionLessons.length;
                  return (
                    <details
                      key={sec}
                      className={`course-study__section-block ${sectionDone === sectionTotal && sectionTotal > 0 ? "is-section-complete" : ""}`}
                      open={sectionActive}
                    >
                      <SectionSummary title={label} done={sectionDone} total={sectionTotal} />
                      <div className="course-study__section-body">{renderLessonList(sectionLessons)}</div>
                    </details>
                  );
                })
              )}
              {moduleRep ? (
                <ModuleRepetitionBlock
                  rep={moduleRep}
                  toastCycle={
                    moduleRepetitionToast?.moduleNumber === g.module ? moduleRepetitionToast.cycleNumber : null
                  }
                  onStartNext={() => onStartModuleRepetition(g.module)}
                />
              ) : null}
              <button
                type="button"
                className="fichamento-module-link fichamento-no-print"
                onClick={() => onModuleFichamento(g.module)}
              >
                {COURSES_UI.study.fichamentoOpenModule} →
              </button>
            </div>
          </details>
        );
      })}

      {bonus.length ? (
        <details
          className="course-study__module-block"
          open={bonus.some((b) => activeSlug === `bonus/${b.slug}`)}
        >
          <ModuleSummary
            moduleIndex={groups.length + 1}
            title={COURSES_UI.study.bonusModule}
            done={0}
            total={bonus.length}
          />
          <div className="course-study__module-body">
            <ul className="course-study__lesson-list">
              {bonus.map((b, i) => (
                <li key={b.slug}>
                  <button
                    type="button"
                    className={`course-study__toc-link w-full text-left ${activeSlug === `bonus/${b.slug}` ? "is-active" : ""}`}
                    onClick={() => onSelectBonus(b.slug)}
                  >
                    <span className="course-study__toc-row">
                      <span className="course-study__lesson-type" aria-hidden>
                        <FileText className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      <span className="course-study__toc-body">
                        <span className="course-study__toc-title line-clamp-2">{b.title}</span>
                        <span className="course-study__toc-meta">
                          <span className="course-study__lesson-index">{String(i + 1).padStart(2, "0")}</span>
                          <span className="course-study__lesson-kind">{COURSES_UI.study.bonusModule}</span>
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </details>
      ) : null}
    </div>
  );
}

function ModuleRepetitionBlock({
  rep,
  toastCycle,
  onStartNext
}: {
  rep: ModuleRepetitionState;
  toastCycle: number | null;
  onStartNext: () => void;
}) {
  return (
    <div className="course-study__module-repetition course-text-muted">
      <p className="course-study__module-repetition-eyebrow">{COURSES_UI.study.repetitionModuleScope}</p>
      <p className="text-brand-primary">{COURSES_UI.study.repetitionCycle(rep.activeCycle)}</p>
      <p>
        {COURSES_UI.study.repetitionLabel}: <strong>{rep.completedCount}</strong>
        {!rep.unlimited && rep.goalMax != null
          ? ` · ${COURSES_UI.study.repetitionGoalProgress(rep.completedCount, rep.goalMax)}`
          : rep.unlimited
            ? ` · ${COURSES_UI.adminCourses.repetitionUnlimited}`
            : null}
      </p>
      {toastCycle ? (
        <p className="font-medium text-green-400">{COURSES_UI.study.repetitionJustDone(toastCycle)}</p>
      ) : null}
      {rep.canStartNext && !rep.goalReached ? (
        <div className="space-y-1 pt-1">
          <button type="button" className="btn-primary w-full text-xs" onClick={onStartNext}>
            {COURSES_UI.study.repetitionStartNext}
          </button>
          <p className="course-text-faint text-[0.65rem] leading-snug">
            {COURSES_UI.study.repetitionModuleStartHint}
          </p>
        </div>
      ) : rep.goalReached ? (
        <p className="text-brand-primary">{COURSES_UI.study.repetitionGoalDone}</p>
      ) : null}
    </div>
  );
}

function SectionSummary({ title, done, total }: { title: string; done: number; total: number }) {
  const complete = total > 0 && done === total;

  return (
    <summary className="course-study__section-summary">
      <span className="course-study__section-summary-main">
        <ChevronDown className="course-study__section-chevron h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="course-study__section-title line-clamp-2">{title}</span>
      </span>
      <span className={`course-study__section-count ${complete ? "is-complete" : ""}`}>
        {COURSES_UI.study.moduleProgress(done, total)}
      </span>
    </summary>
  );
}

function ModuleSummary({
  moduleIndex = 1,
  showIndex = true,
  title,
  done,
  total
}: {
  moduleIndex?: number;
  showIndex?: boolean;
  title: string;
  done: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const complete = total > 0 && done === total;

  return (
    <summary className="course-study__module-summary">
      <span className="course-study__module-summary-main">
        <ChevronDown className="course-study__module-chevron h-4 w-4 shrink-0" aria-hidden />
        {showIndex ? (
          <span className="course-study__module-index">{String(moduleIndex).padStart(2, "0")}</span>
        ) : null}
        <span className="course-study__module-title line-clamp-2">{title}</span>
      </span>
      <span className="course-study__module-stats">
        <span className={`course-study__module-count ${complete ? "is-complete" : ""}`}>
          {COURSES_UI.study.moduleProgress(done, total)} {COURSES_UI.study.moduleLessonsWord(total)}
        </span>
        <span className="course-study__module-progress" aria-hidden>
          <span className="course-study__module-progress-fill" style={{ width: `${pct}%` }} />
        </span>
      </span>
    </summary>
  );
}

function resolveCourseMediaUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return apiAssetUrl(url.startsWith("/") ? url : `/${url}`);
}

function lessonPdfSrc(
  item: CurriculumItem,
  documentBase: string,
  mediaFiles: Record<string, string>
): string | null {
  if (item.type !== "document") return null;
  const fromManifest = mediaFiles[item.id]?.trim();
  if (fromManifest) return resolveCourseMediaUrl(fromManifest);
  return resolveCourseMediaUrl(`${documentBase}/${item.id}.pdf`);
}

function LessonPanel({
  courseSlug,
  item,
  note,
  documentBase,
  mediaFiles,
  videoSrc,
  telegram,
  telegramMessageMap,
  done,
  onToggleDone,
  fichamentoSlot,
  onOpenPesquisaMode,
  onOpenFichamentoMode
}: {
  courseSlug: string;
  item: CurriculumItem;
  note?: { html?: string; displayTitle?: string };
  documentBase: string;
  mediaFiles: Record<string, string>;
  videoSrc: string | null;
  telegram: TelegramConfig;
  telegramMessageMap: Record<string, number>;
  done: boolean;
  onToggleDone: (done: boolean) => void;
  fichamentoSlot?: ReactNode;
  onOpenPesquisaMode?: () => void;
  onOpenFichamentoMode?: () => void;
}) {
  const title = note?.displayTitle ?? item.title;
  const pdfSrc = lessonPdfSrc(item, documentBase, mediaFiles);

  return (
    <article className="panel p-4 sm:p-6 md:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="course-text-subtle text-xs">{item.breadcrumb.join(" › ")}</p>
          <h2 className="mt-2 text-xl font-bold text-[var(--course-fg)]">{title}</h2>
          <p className="mt-1 font-mono text-sm text-brand-primary">{item.id}</p>
        </div>
        {onOpenPesquisaMode || onOpenFichamentoMode ? (
          <div className="course-study__lesson-head-actions shrink-0">
            {onOpenPesquisaMode ? (
              <button type="button" className="btn-secondary text-sm" onClick={onOpenPesquisaMode}>
                {COURSES_UI.study.pesquisaModeOpen}
              </button>
            ) : null}
            {onOpenFichamentoMode ? (
              <button type="button" className="btn-primary text-sm" onClick={onOpenFichamentoMode}>
                {COURSES_UI.study.fichamentoModeOpen}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-6">
        <LessonConsumo
          courseSlug={courseSlug}
          item={item}
          displayTitle={title}
          noteHtml={note?.html}
          videoSrc={videoSrc}
          pdfSrc={pdfSrc}
          telegram={telegram}
          telegramMessageMap={telegramMessageMap}
          proseClassName="course-lesson-prose mt-6 border-t border-[var(--app-border)] pt-6 text-sm"
        />
      </div>

      {fichamentoSlot}

      <div className={`course-study__lesson-complete ${done ? "is-done" : ""}`}>
        <div className="course-study__lesson-complete-head">
          <div>
            <p className="text-sm font-semibold text-[var(--course-fg)]">
              {done ? COURSES_UI.study.lessonCompleted : COURSES_UI.study.lessonPending}
            </p>
            <p className="course-text-subtle mt-1 text-xs leading-relaxed">
              {done
                ? "Progresso salvo na sua conta. Você pode desmarcar se quiser rever a aula depois."
                : "Ao terminar de assistir, marque a aula para atualizar a trilha na barra lateral."}
            </p>
          </div>
          <button
            type="button"
            className={done ? "btn-secondary min-h-11 text-sm" : "btn-primary min-h-11 text-sm"}
            onClick={() => onToggleDone(!done)}
          >
            {done ? COURSES_UI.study.markUndone : COURSES_UI.study.markDone}
          </button>
        </div>
      </div>
    </article>
  );
}
