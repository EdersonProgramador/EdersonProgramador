import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Play, Youtube } from "lucide-react";
import { LAUNCH_FUNNEL_COPY } from "@ederson-agencia/shared";
import { BrandLogo } from "../../brand/BrandLogo";
import { scrollToLandingTop } from "../../../lib/landing-scroll";
import { isDirectVideoUrl } from "../../../lib/direct-video";
import { useLeadCaptureOptional } from "../lead-capture-context";

const vsl = LAUNCH_FUNNEL_COPY.heroVsl;

const envVideoId = import.meta.env.VITE_FUNNEL_VSL_YOUTUBE_ID as string | undefined;
const envVideoUrl = import.meta.env.VITE_FUNNEL_VSL_VIDEO_URL as string | undefined;

const presentationSlides = [
  {
    image: "/portfolio/administrative-dashboard.png",
    title: "Painel administrativo",
    description: "Uma visão central para acompanhar clientes, projetos e a operação da agência."
  },
  {
    image: "/course-covers/tanar-tanakh.jpg",
    title: "Tanakh — experiência de leitura",
    description: "Conteúdo editorial apresentado em uma experiência digital dedicada."
  },
  {
    image: "/course-covers/praticas-leitura-escrita-academicas-usp.png",
    title: "Leitura e escrita acadêmicas",
    description: "Material educacional com identidade visual própria para a comunidade USP."
  },
  {
    image: "/course-covers/enem-cronograma-felipe-araujo.png",
    title: "Preparação para o ENEM",
    description: "Um projeto educacional organizado para apoiar a jornada de estudos."
  },
  {
    image: "/course-covers/fl-formula-de-lancamento.png",
    title: "Fórmula de Lançamento",
    description: "Uma apresentação digital alinhada à estratégia de lançamento."
  }
];

function PresentationSlider({ onOpenCapture }: { onOpenCapture?: () => void }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % presentationSlides.length);
    }, 6500);

    return () => window.clearInterval(timer);
  }, [paused]);

  const showPrevious = () => {
    setActiveIndex((index) => (index - 1 + presentationSlides.length) % presentationSlides.length);
  };
  const showNext = () => {
    setActiveIndex((index) => (index + 1) % presentationSlides.length);
  };

  return (
    <div
      className="funnel-presentation"
      role="region"
      aria-label="Apresentação de projetos"
      aria-roledescription="carrossel"
      tabIndex={0}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          showPrevious();
        }
        if (event.key === "ArrowRight") {
          event.preventDefault();
          showNext();
        }
      }}
    >
      {presentationSlides.map((slide, index) => {
        const isActive = index === activeIndex;

        return (
          <div
            key={slide.image}
            className={`funnel-presentation__slide${isActive ? " is-active" : ""}`}
            role="group"
            aria-hidden={!isActive}
            aria-label={`${index + 1} de ${presentationSlides.length}: ${slide.title}`}
            aria-roledescription="slide"
          >
            <img src={slide.image} alt={slide.title} />
            <div className="funnel-presentation__shade" />
            <div className="funnel-presentation__caption">
              <span className="funnel-presentation__eyebrow">Projetos em destaque</span>
              <h2>{slide.title}</h2>
              <p>{slide.description}</p>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        className="funnel-presentation__arrow funnel-presentation__arrow--previous"
        onClick={showPrevious}
        aria-label="Projeto anterior"
      >
        <ChevronLeft aria-hidden />
      </button>
      <button
        type="button"
        className="funnel-presentation__arrow funnel-presentation__arrow--next"
        onClick={showNext}
        aria-label="Próximo projeto"
      >
        <ChevronRight aria-hidden />
      </button>

      <div className="funnel-presentation__controls">
        <span className="funnel-presentation__count">
          {String(activeIndex + 1).padStart(2, "0")} / {String(presentationSlides.length).padStart(2, "0")}
        </span>
        <div className="funnel-presentation__dots" aria-label="Escolher projeto">
          {presentationSlides.map((slide, index) => (
            <button
              key={slide.image}
              type="button"
              className={`funnel-presentation__dot${index === activeIndex ? " is-active" : ""}`}
              onClick={() => setActiveIndex(index)}
              aria-label={`Mostrar projeto: ${slide.title}`}
              aria-current={index === activeIndex ? "true" : undefined}
            />
          ))}
        </div>
        {onOpenCapture ? (
          <button type="button" className="funnel-vsl__play" onClick={onOpenCapture}>
            <Play className="h-4 w-4 fill-current" aria-hidden />
            {vsl.primaryCta}
          </button>
        ) : (
          <a href="#contato" className="funnel-vsl__play">
            <Play className="h-4 w-4 fill-current" aria-hidden />
            {vsl.primaryCta}
          </a>
        )}
      </div>
    </div>
  );
}

export function FunnelHeroVsl() {
  const capture = useLeadCaptureOptional();
  const videoId = (envVideoId?.trim() || vsl.youtubeVideoId || "").trim();
  const directVideo = isDirectVideoUrl(envVideoUrl) ? envVideoUrl!.trim() : null;
  const youtubeUrl = /^[a-zA-Z0-9_-]{11}$/.test(videoId)
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
    : null;

  return (
    <section id="topo" className="funnel-hero scroll-mt-0" data-mood-track="trust">
      <div className="landing-container relative z-[1] flex flex-col items-center text-center">
        <a
          href="#topo"
          className="funnel-hero__logo mb-0.5 inline-flex"
          aria-label="Ederson Programador — início"
          onClick={(event) => {
            event.preventDefault();
            scrollToLandingTop();
          }}
        >
          <BrandLogo size="md" className="funnel-hero__logo-mark" />
        </a>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400/90">
          Da ideia ao lançamento com <span className="funnel-hero__neon">maestria</span>
        </p>
        <h1 className="funnel-hero__headline mx-auto mt-3 max-w-4xl">
          Descubra como <mark className="funnel-hero__mark">empresários</mark> e pessoas comuns estão
          transformando ideias simples em <mark className="funnel-hero__mark">negócios lucrativos</mark>.
        </h1>
        <p className="funnel-hero__sub mx-auto">{vsl.subhead}</p>

        <div className="funnel-vsl mx-auto mt-8 w-full max-w-3xl">
          {directVideo ? (
            <video src={directVideo} controls playsInline preload="metadata" className="absolute inset-0 h-full w-full object-contain" aria-label="Apresentação App do Zero ao Lançamento" />
          ) : youtubeUrl ? (
            <div
              className="funnel-vsl__overlay"
              style={{
                backgroundImage: `linear-gradient(rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.72)), url('/funnel/parceria-fechada.svg')`,
                backgroundSize: "cover",
                backgroundPosition: "center"
              }}
            >
              <p className="max-w-md text-sm text-white/80">{vsl.videoHint}</p>
              <a className="funnel-vsl__play" href={youtubeUrl} target="_blank" rel="noopener noreferrer">
                <Play className="h-5 w-5 fill-current" aria-hidden />
                {vsl.videoCta} no YouTube
              </a>
            </div>
          ) : (
            <PresentationSlider onOpenCapture={capture?.openCapture} />
          )}
        </div>

        <a
          href="https://www.youtube.com/@edersonprogramador"
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex items-center justify-center gap-2 text-xs font-semibold text-white/50 hover:text-white"
        >
          <Youtube className="h-4 w-4" aria-hidden />
          {vsl.youtubeLabel}
        </a>

        <div className="mt-8 flex w-full max-w-xl flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
          {capture ? (
            <button
              type="button"
              className="btn-primary btn-primary--urgent funnel-vsl__play w-full sm:w-auto"
              onClick={() => capture.openCapture()}
            >
              {vsl.primaryCta}
              <ArrowRight className="ml-2 h-4 w-4" />
            </button>
          ) : (
            <a href="#contato" className="btn-primary btn-primary--urgent funnel-vsl__play w-full sm:w-auto">
              {vsl.primaryCta}
            </a>
          )}
          <a href="#pacotes" className="btn-secondary w-full sm:w-auto">
            {vsl.secondaryCta}
          </a>
        </div>
      </div>
    </section>
  );
}
