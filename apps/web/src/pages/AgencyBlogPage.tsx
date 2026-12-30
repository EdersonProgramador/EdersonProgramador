import { useEffect, useRef } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock3,
  MessageCircle,
  Newspaper
} from "lucide-react";
import articlesData from "./blog/articles.json";
import { ADSENSE_ARTICLE_SLOT, ADSENSE_PUBLISHER_ID } from "./blog/adsense";
import "./agency-blog.css";

/**
 * Blog da agência em /blog — conteúdo de IA para pequenos negócios.
 * Artigos centralizados em ./blog/articles.json (fácil de expandir:
 * novo artigo = novo objeto no JSON; o postbuild gera a página estática,
 * o sitemap e os metadados a partir dele).
 */

export type BlogArticle = (typeof articlesData)[number] & {
  /** ID do vídeo do YouTube do tema (opcional): player após a introdução. */
  youtubeId?: string;
};

export const BLOG_ARTICLES: BlogArticle[] = articlesData;
const SITE = "https://www.edersonprogramador.com.br";
const WHATSAPP_URL =
  "https://wa.me/5591984533302?text=Ol%C3%A1%2C%20Ederson!%20Vim%20pelo%20blog%20e%20quero%20saber%20mais%20sobre%20a%20ag%C3%AAncia.";

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function setMeta(selector: string, attr: string, value: string) {
  const el = document.head.querySelector(selector);
  if (el) el.setAttribute(attr, value);
}

/** SEO por página: title, description, canonical, OG/Twitter e JSON-LD. */
function useSeo(opts: {
  title: string;
  description: string;
  path: string;
  type?: string;
  jsonLd?: Record<string, unknown>;
}) {
  useEffect(() => {
    document.title = opts.title;
    const url = `${SITE}${opts.path}`;
    setMeta('meta[name="description"]', "content", opts.description);
    setMeta('link[rel="canonical"]', "href", url);
    setMeta('meta[property="og:title"]', "content", opts.title);
    setMeta('meta[property="og:description"]', "content", opts.description);
    setMeta('meta[property="og:url"]', "content", url);
    setMeta('meta[property="og:type"]', "content", opts.type ?? "website");
    setMeta('meta[name="twitter:title"]', "content", opts.title);
    setMeta('meta[name="twitter:description"]', "content", opts.description);
    let script = document.head.querySelector<HTMLScriptElement>(
      'script[data-blog-jsonld="true"]'
    );
    if (opts.jsonLd) {
      if (!script) {
        script = document.createElement("script");
        script.type = "application/ld+json";
        script.dataset.blogJsonld = "true";
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(opts.jsonLd);
    } else if (script) {
      script.remove();
    }
  }, [opts.title, opts.description, opts.path, opts.type, opts.jsonLd]);
}

/** Injeta o script do AdSense só quando houver publisher ID real. */
function useAdSenseScript() {
  useEffect(() => {
    if (!ADSENSE_PUBLISHER_ID) return;
    if (document.querySelector('script[src*="adsbygoogle.js"]')) return;
    const script = document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER_ID}`;
    document.head.appendChild(script);
  }, []);
}

/** Espaço de anúncio: invisível até o AdSense ser aprovado e configurado. */
function AdSenseSlot() {
  useEffect(() => {
    if (!ADSENSE_PUBLISHER_ID || !ADSENSE_ARTICLE_SLOT) return;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {
      /* anúncio é opcional: nunca quebrar a leitura do artigo */
    }
  }, []);
  if (!ADSENSE_PUBLISHER_ID || !ADSENSE_ARTICLE_SLOT) return null;
  return (
    <ins
      className="adsbygoogle blog-ad"
      style={{ display: "block" }}
      data-ad-client={ADSENSE_PUBLISHER_ID}
      data-ad-slot={ADSENSE_ARTICLE_SLOT}
      data-ad-format="auto"
      data-full-width-responsive="true"
    />
  );
}

/** Reveal suave ao rolar, mesmo padrão da página de links. */
function useReveal() {
  const rootRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>(".reveal"));
    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("in"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -6% 0px" }
    );
    items.forEach((el) => observer.observe(el));
    const fallback = window.setTimeout(() => {
      items.forEach((el) => el.classList.add("in"));
    }, 3000);
    return () => {
      window.clearTimeout(fallback);
      observer.disconnect();
    };
  }, []);
  return rootRef;
}

function BlogHeader() {
  return (
    <header className="blog-top">
      <Link to="/links" className="blog-brand">
        <span className="blog-brand-mark" aria-hidden="true">
          <Newspaper size={20} />
        </span>
        <span>
          <strong>Ederson Almeida</strong>
          <small>Agência de IA · Blog</small>
        </span>
      </Link>
      <nav className="blog-nav" aria-label="Navegação do blog">
        <Link to="/blog">Artigos</Link>
        <Link to="/sobre">Sobre</Link>
        <Link to="/links">Produtos</Link>
        <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="blog-nav-cta">
          <MessageCircle size={16} aria-hidden="true" /> WhatsApp
        </a>
      </nav>
    </header>
  );
}

function BlogFooter() {
  return (
    <footer className="blog-foot">
      <p>
        <strong>Ederson Almeida — Agência de IA</strong> · Ananindeua/Belém, Pará ·
        WhatsApp (91) 98453-3302
      </p>
      <nav aria-label="Links do rodapé">
        <Link to="/blog">Blog</Link>
        <Link to="/sobre">Sobre</Link>
        <Link to="/links">Produtos</Link>
        <a href="/privacidade">Política de Privacidade</a>
      </nav>
    </footer>
  );
}

export function AgencyBlogIndexPage() {
  const rootRef = useReveal();
  useAdSenseScript();
  useSeo({
    title: "Blog — IA para pequenos negócios | Ederson Almeida",
    description:
      "Artigos práticos de inteligência artificial para pequenos comércios: Google, WhatsApp Business, prompts, lançamento de produtos e presença digital sem promessa milagrosa.",
    path: "/blog",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: "Blog — IA para pequenos negócios",
      url: `${SITE}/blog`,
      author: { "@type": "Person", name: "Ederson Almeida" },
      publisher: { "@type": "Organization", name: "Ederson Almeida — Agência de IA" }
    }
  });
  return (
    <main className="blog" ref={rootRef}>
      <div className="blog-wrap">
        <BlogHeader />
        <section className="blog-hero reveal in">
          <p className="blog-eyebrow">Blog</p>
          <h1>
            IA para <span className="grad">pequenos negócios</span>, sem enrolação
          </h1>
          <p className="blog-hero-sub">
            O que eu ensino e implanto para comércios de Ananindeua, Belém e do Brasil:
            ser encontrado no Google, atender organizado no WhatsApp e usar inteligência
            artificial onde ela realmente ajuda.
          </p>
        </section>
        <section className="blog-grid" aria-label="Artigos">
          {BLOG_ARTICLES.map((article, i) => (
            <article
              key={article.slug}
              className="blog-card reveal"
              style={
                {
                  "--acc": article.accent,
                  "--acc2": article.accent2,
                  "--d": `${(i % 3) * 90}ms`
                } as React.CSSProperties
              }
            >
              <p className="blog-card-cat">{article.category}</p>
              <h2>
                <Link to={`/blog/${article.slug}`}>{article.title}</Link>
              </h2>
              <p className="blog-card-desc">{article.description}</p>
              <p className="blog-card-meta">
                <CalendarDays size={14} aria-hidden="true" /> {formatDate(article.date)}
                <span aria-hidden="true">·</span>
                <Clock3 size={14} aria-hidden="true" /> {article.readingMinutes} min de
                leitura
              </p>
              <Link to={`/blog/${article.slug}`} className="blog-card-link">
                Ler artigo <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </article>
          ))}
        </section>
        <BlogFooter />
      </div>
    </main>
  );
}

export function AgencyBlogArticlePage() {
  const { slug } = useParams();
  const article = BLOG_ARTICLES.find((a) => a.slug === slug);
  const rootRef = useReveal();
  useAdSenseScript();
  useSeo({
    title: article
      ? `${article.title} | Blog Ederson Almeida`
      : "Artigo não encontrado | Blog Ederson Almeida",
    description: article?.description ?? "Artigos de IA para pequenos negócios.",
    path: article ? `/blog/${article.slug}` : "/blog",
    type: "article",
    jsonLd: article
      ? {
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: article.title,
          description: article.description,
          datePublished: article.date,
          author: { "@type": "Person", name: "Ederson Almeida", url: `${SITE}/sobre` },
          publisher: {
            "@type": "Organization",
            name: "Ederson Almeida — Agência de IA"
          },
          mainEntityOfPage: `${SITE}/blog/${article.slug}`,
          ...(article.youtubeId
            ? {
                video: {
                  "@type": "VideoObject",
                  name: article.title,
                  description: article.description,
                  thumbnailUrl: `https://i.ytimg.com/vi/${article.youtubeId}/hqdefault.jpg`,
                  uploadDate: article.date,
                  embedUrl: `https://www.youtube-nocookie.com/embed/${article.youtubeId}`,
                  contentUrl: `https://youtu.be/${article.youtubeId}`
                }
              }
            : {})
        }
      : undefined
  });
  if (!article) return <Navigate to="/blog" replace />;
  const others = BLOG_ARTICLES.filter((a) => a.slug !== article.slug).slice(0, 3);
  const midIndex = Math.ceil(article.sections.length / 2);
  return (
    <main className="blog" ref={rootRef}>
      <div className="blog-wrap blog-wrap-narrow">
        <BlogHeader />
        <article
          className="blog-article reveal in"
          style={
            { "--acc": article.accent, "--acc2": article.accent2 } as React.CSSProperties
          }
        >
          <Link to="/blog" className="blog-back">
            <ArrowLeft size={16} aria-hidden="true" /> Todos os artigos
          </Link>
          <p className="blog-card-cat">{article.category}</p>
          <h1>{article.title}</h1>
          <p className="blog-article-meta">
            Por <Link to="/sobre">Ederson Almeida</Link> ·{" "}
            <time dateTime={article.date}>{formatDate(article.date)}</time> ·{" "}
            {article.readingMinutes} min de leitura
          </p>
          {article.intro.map((paragraph) => (
            <p key={paragraph.slice(0, 40)} className="blog-lead">
              {paragraph}
            </p>
          ))}
          {article.youtubeId ? (
            <figure className="blog-video">
              <div className="blog-video-frame">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${article.youtubeId}`}
                  title={`Vídeo: ${article.title}`}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
              <figcaption>
                Prefere assistir? O mesmo tema em vídeo no canal{" "}
                <a
                  href={`https://youtu.be/${article.youtubeId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  @edersonalmeidaoficial
                </a>
                .
              </figcaption>
            </figure>
          ) : null}
          {article.sections.map((section, i) => (
            <section key={section.h}>
              <h2>{section.h}</h2>
              {section.p.map((paragraph) => (
                <p key={paragraph.slice(0, 40)}>{paragraph}</p>
              ))}
              {"list" in section && section.list ? (
                <ul>
                  {section.list.map((item) => (
                    <li key={item.slice(0, 40)}>{item}</li>
                  ))}
                </ul>
              ) : null}
              {i === midIndex - 1 ? <AdSenseSlot /> : null}
            </section>
          ))}
          <aside className="blog-cta">
            <p>{article.cta.text}</p>
            {article.cta.href.startsWith("http") ? (
              <a href={article.cta.href} target="_blank" rel="noreferrer">
                {article.cta.label} <ArrowRight size={16} aria-hidden="true" />
              </a>
            ) : (
              <Link to={article.cta.href}>
                {article.cta.label} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
          </aside>
        </article>
        <section className="blog-more" aria-label="Continue lendo">
          <h2>Continue lendo</h2>
          <div className="blog-grid">
            {others.map((other) => (
              <article
                key={other.slug}
                className="blog-card reveal"
                style={
                  { "--acc": other.accent, "--acc2": other.accent2 } as React.CSSProperties
                }
              >
                <p className="blog-card-cat">{other.category}</p>
                <h3>
                  <Link to={`/blog/${other.slug}`}>{other.title}</Link>
                </h3>
                <Link to={`/blog/${other.slug}`} className="blog-card-link">
                  Ler artigo <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </section>
        <BlogFooter />
      </div>
    </main>
  );
}

export function AgencyAboutPage() {
  const rootRef = useReveal();
  useAdSenseScript();
  useSeo({
    title: "Sobre — Ederson Almeida, Agência de IA",
    description:
      "Quem é Ederson Almeida: agência de IA para pequenos negócios em Ananindeua/Belém, autor de IA no Balcão. Google, WhatsApp Business, conteúdo e lançamento de produtos.",
    path: "/sobre",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Person",
      name: "Ederson Almeida",
      jobTitle: "Fundador da Ederson Almeida — Agência de IA",
      url: `${SITE}/sobre`,
      address: {
        "@type": "PostalAddress",
        addressLocality: "Ananindeua",
        addressRegion: "PA",
        addressCountry: "BR"
      }
    }
  });
  return (
    <main className="blog" ref={rootRef}>
      <div className="blog-wrap blog-wrap-narrow">
        <BlogHeader />
        <article className="blog-article reveal in">
          <p className="blog-eyebrow">Sobre</p>
          <h1>Ederson Almeida — Agência de IA</h1>
          <p className="blog-lead">
            Eu ajudo pequenos comércios a parar de perder cliente por falta de presença
            digital: perfil no Google organizado, WhatsApp Business com catálogo, página
            de link, conteúdo com inteligência artificial e lançamento de produtos com
            página de vendas e tráfego.
          </p>
          <p>
            Sou de Ananindeua, na região metropolitana de Belém (Pará), desenvolvedor e
            autor do livro <em>IA no Balcão</em>, sobre como um pequeno comércio vende
            mais com IA sem virar programador. Também sou o criador do e-book{" "}
            <em>IA no Trabalho: 30 prompts para pequenos negócios</em>.
          </p>
          <h2>Como eu trabalho</h2>
          <p>
            Sem promessa milagrosa e sem número inventado. O trabalho é remover os
            obstáculos entre a busca do cliente e o seu WhatsApp — informação certa no
            Google, atendimento organizado, conteúdo constante e oferta clara — e
            ajustar com base no que acontece de verdade.
          </p>
          <h2>Produtos e serviços</h2>
          <ul>
            <li>
              <Link to="/ia-no-trabalho">IA no Trabalho: 30 prompts</Link> — e-book de
              R$ 27 para usar IA no dia a dia do comércio.
            </li>
            <li>
              <a
                href="https://www.amazon.com.br/dp/B0HWF4NMJJ"
                target="_blank"
                rel="noreferrer"
              >
                IA no Balcão
              </a>{" "}
              — livro na Amazon, R$ 29,90.
            </li>
            <li>Sprint de implantação — Google, WhatsApp, página de link e 6 posts em até 72 horas, R$ 497 no Pix, sem mensalidade obrigatória.</li>
            <li>Pacote mensal para comércios — presença digital contínua por R$ 2.000/mês.</li>
            <li>
              <Link to="/lancamento">Lançamento Ponta a Ponta</Link> — estratégia,
              página, oferta, scripts e tráfego em quatro semanas.
            </li>
          </ul>
          <h2>Contato</h2>
          <p>
            WhatsApp da agência:{" "}
            <a href={WHATSAPP_URL} target="_blank" rel="noreferrer">
              (91) 98453-3302
            </a>
            . Instagram, YouTube e TikTok: @edersonalmeidaoficial. Todos os produtos
            estão na <Link to="/links">página de links</Link> e os artigos no{" "}
            <Link to="/blog">blog</Link>.
          </p>
        </article>
        <BlogFooter />
      </div>
    </main>
  );
}
