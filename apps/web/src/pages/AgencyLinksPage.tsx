import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent
} from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  AtSign,
  BookMarked,
  BookOpen,
  Bot,
  Check,
  Instagram,
  MessagesSquare,
  Music2,
  Newspaper,
  Rocket,
  Sparkles,
  Store,
  X,
  Youtube,
  Zap,
  type LucideIcon
} from "lucide-react";
import { submitLeadCapture } from "../lib/submit-lead-capture";
import "./agency-links.css";

const WHATSAPP_GROUP_URL =
  "https://chat.whatsapp.com/JLrwZInE35f8I5hbBgAvkb?s=sw&p=i&iam=2";
const AMAZON_BOOK_URL = "https://www.amazon.com.br/dp/B0HWF4NMJJ";

type Product = {
  slug: string;
  name: string;
  description: string;
  price: string;
  cta: string;
  href?: string;
  internal?: boolean;
  /* Página estática fora do React Router (ex.: /ia-no-trabalho):
     precisa de navegação completa, senão o clique cai na rota "*". */
  staticPage?: boolean;
  image: string;
  imageAlt: string;
  icon: LucideIcon;
  accent: string;
  accent2: string;
  badge?: string;
  featured?: boolean;
  imageFit?: "cover" | "contain";
};

/* Ordem pedida por Ederson: primeiro IA no Trabalho e IA no Balcão,
   depois os demais produtos da agência. */
const PRODUCTS: Product[] = [
  {
    slug: "ia-no-trabalho",
    name: "IA no Trabalho: 30 prompts para pequenos negócios",
    description:
      "E-book com 30 comandos prontos para atendimento, vendas, conteúdo, anúncios e gestão, mais 15 mensagens de WhatsApp de bônus para preencher e revisar.",
    price: "R$ 27",
    cta: "Conhecer o e-book",
    href: "/ia-no-trabalho",
    staticPage: true,
    image: "/images/links/ia-no-trabalho.svg",
    imageAlt: "Arte do e-book IA no Trabalho, com 30 prompts prontos",
    icon: BookOpen,
    accent: "#1d4ed8",
    accent2: "#0891b2",
    badge: "Novo",
    featured: true
  },
  {
    slug: "livro-ia-no-balcao",
    name: "IA no Balcão",
    description:
      "Como um pequeno comércio vende mais com IA. Livro de Ederson Almeida, à venda na Amazon.",
    price: "R$ 29,90",
    cta: "Comprar na Amazon",
    href: AMAZON_BOOK_URL,
    image: "/images/links/capa-ia-no-balcao.jpg",
    imageAlt: "Capa do livro IA no Balcão",
    icon: BookMarked,
    accent: "#b45309",
    accent2: "#ea580c",
    badge: "Livro",
    featured: true,
    imageFit: "contain"
  },
  {
    slug: "pacote-agentes",
    name: "Pacote de Agentes de IA em arquivos",
    description:
      "19 agentes em 6 times (Pesquisa, Copy, Criação, Mídia, Tecnologia e Dados) para Claude, Cursor, Muse e OpenBot, com guia de instalação e o Guia 50 Claude Skills de bônus de lançamento.",
    price: "R$ 397",
    cta: "Conhecer e comprar",
    href: "/vendas",
    internal: true,
    image: "/images/agentes/mockup-notebook-agentes.webp",
    imageAlt: "Notebook com os agentes de IA do pacote",
    icon: Bot,
    accent: "#2563eb",
    accent2: "#4f46e5"
  },
  {
    slug: "lancamento-ponta-a-ponta",
    name: "Lançamento Ponta a Ponta",
    description:
      "Estratégia, posicionamento, páginas de vendas, oferta, scripts e gestão de tráfego, em método de 4 semanas. Verba de mídia do cliente separada, sem garantia de faturamento.",
    price: "Implantação R$ 4.997 + gestão R$ 2.497/mês · Fundador (3 primeiros): R$ 3.497 + R$ 1.997/mês",
    cta: "Conhecer o Lançamento",
    href: "/lancamento",
    internal: true,
    image: "/images/links/lancamento-ponta-a-ponta.svg",
    imageAlt: "Arte do Lançamento Ponta a Ponta, com gráfico de crescimento",
    icon: Rocket,
    accent: "#9333ea",
    accent2: "#c026d3"
  },
  {
    slug: "lly",
    name: "LLY — Atendimento Especializado para Sua Empresa",
    description:
      "Atendimento automático no WhatsApp oficial da empresa: resposta na hora, qualificação e follow-up, com implantação em até 7 dias úteis e garantia de entrega.",
    price: "Implantação R$ 1.997 + gestão R$ 697/mês · Fundador (3 primeiros): R$ 1.497 + R$ 497/mês",
    cta: "Conhecer o LLY",
    href: "/lly",
    internal: true,
    image: "/images/links/lly.svg",
    imageAlt: "Arte do LLY, com conversa de atendimento automático no WhatsApp",
    icon: MessagesSquare,
    accent: "#059669",
    accent2: "#16a34a"
  },
  {
    slug: "lly-autoatendimento",
    name: "LLY Autoatendimento",
    description:
      "Você cria a conta, conecta o WhatsApp oficial da sua empresa e monta o fluxo por conta própria, com tutoriais. Acesso antecipado por ordem de cadastro, sem cobrança agora.",
    price: "R$ 197/mês no lançamento (preço sujeito a ajuste), sem taxa de implantação",
    cta: "Entrar na lista de acesso antecipado",
    href: "/lly-autoatendimento",
    internal: true,
    image: "/images/links/lly-autoatendimento.svg",
    imageAlt: "Arte do LLY Autoatendimento, com fluxo de atendimento montado pelo usuário",
    icon: Sparkles,
    accent: "#0284c7",
    accent2: "#2563eb"
  },
  {
    slug: "sprint-497",
    name: "Sprint de implantação",
    description:
      "Google otimizado + WhatsApp Business com catálogo + página de link + 6 posts, com entrega em até 72h após acessos e fotos. Sem mensalidade obrigatória.",
    price: "R$ 497 no Pix",
    cta: "Quero o sprint",
    image: "/images/links/sprint-implantacao.svg",
    imageAlt: "Arte do Sprint de implantação em até 72 horas",
    icon: Zap,
    accent: "#ea580c",
    accent2: "#f59e0b"
  },
  {
    slug: "pacote-mensal-comercios",
    name: "Pacote mensal para comércios locais",
    description:
      "Perfil no Google + WhatsApp Business + página/cardápio com botão de WhatsApp + 8 a 12 posts e Reels com IA por mês.",
    price: "Valor sob consulta",
    cta: "Quero conhecer",
    image: "/images/links/pacote-mensal-comercios.svg",
    imageAlt: "Arte do pacote mensal para comércios locais, com fachada de loja",
    icon: Store,
    accent: "#e11d48",
    accent2: "#db2777"
  }
];

/* Redes sociais só no final da página, como pedido. */
const SOCIAL_LINKS: {
  label: string;
  handle: string;
  href: string;
  icon: LucideIcon;
  accent: string;
  accent2: string;
}[] = [
  {
    label: "Instagram",
    handle: "@edersonalmeidaoficial",
    href: "https://www.instagram.com/edersonalmeidaoficial",
    icon: Instagram,
    accent: "#db2777",
    accent2: "#f59e0b"
  },
  {
    label: "YouTube",
    handle: "@edersonalmeidaoficial",
    href: "https://www.youtube.com/@edersonalmeidaoficial",
    icon: Youtube,
    accent: "#dc2626",
    accent2: "#ea580c"
  },
  {
    label: "TikTok",
    handle: "@edersonalmeidaoficial",
    href: "https://www.tiktok.com/@edersonalmeidaoficial",
    icon: Music2,
    accent: "#0f172a",
    accent2: "#0891b2"
  },
  {
    label: "Blog",
    handle: "edersonprogramador.com.br",
    href: "https://www.edersonprogramador.com.br",
    icon: Newspaper,
    accent: "#2563eb",
    accent2: "#4f46e5"
  }
];

function accentStyle(product: { accent: string; accent2: string }): CSSProperties {
  return {
    "--acc": product.accent,
    "--acc2": product.accent2
  } as CSSProperties;
}

export function AgencyLinksPage() {
  const [selected, setSelected] = useState<Product | null>(null);
  const [done, setDone] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    document.title = "Ederson Almeida — Links e produtos da agência";
    const meta = document.querySelector('meta[name="description"]');
    if (meta)
      meta.setAttribute(
        "content",
        "Links de Ederson Almeida e produtos da agência: e-book IA no Trabalho, livro IA no Balcão, pacote de agentes de IA, Lançamento Ponta a Ponta, sprint de implantação e pacote mensal para comércios."
      );
  }, []);

  /* Reveal suave ao rolar; sem IntersectionObserver, mostra tudo. */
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
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    items.forEach((el) => observer.observe(el));
    /* Rede de segurança: nada fica invisível se o observer falhar. */
    const fallback = window.setTimeout(() => {
      items.forEach((el) => el.classList.add("in"));
    }, 3000);
    return () => {
      window.clearTimeout(fallback);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!selected) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setSelected(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  function openCapture(product: Product) {
    setSelected(product);
    setDone(false);
    setError(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setError(null);
    if (name.trim().length < 2) return setError("Informe seu nome.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return setError("Informe um e-mail válido.");
    if (phone.replace(/\D/g, "").length < 10)
      return setError("Informe seu WhatsApp com DDD.");
    if (!consent)
      return setError("É preciso autorizar o contato para continuar.");
    setSubmitting(true);
    try {
      await submitLeadCapture({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        campaign: `links-${selected.slug}`,
        consentLgpd: true
      });
      setDone(true);
    } catch {
      setError(
        "Não conseguimos registrar seus dados agora. Você pode entrar direto no grupo pelo botão abaixo e falar com a gente por lá."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="lp" ref={rootRef}>
      <div className="wrap">
        <header className="head reveal in">
          <div className="avatar-ring">
            <img src="/images/links/ederson-almeida.jpg" alt="Ederson Almeida" />
          </div>
          <h1>
            Ederson <span className="grad">Almeida</span>
          </h1>
          <p className="handle">
            <AtSign size={15} aria-hidden /> edersonalmeidaoficial
          </p>
          <p className="bio">
            Agência de IA para pequenos negócios e autor de{" "}
            <em>IA no Balcão</em>. Produtos e links em um só lugar.
          </p>
          <div className="chips" aria-label="Áreas de atuação">
            <span className="chip">
              <Bot size={14} aria-hidden /> IA para pequenos negócios
            </span>
            <span className="chip">
              <BookMarked size={14} aria-hidden /> Autor
            </span>
            <span className="chip">
              <Rocket size={14} aria-hidden /> Lançamentos
            </span>
          </div>
        </header>

        <section className="section" aria-label="Produtos da agência">
          <p className="eyebrow reveal">Comece por aqui</p>
          <h2 className="reveal">Produtos da agência</h2>
          <p className="sub reveal">
            Guias, agentes e implantação para o seu negócio vender com IA.
          </p>
          <div className="grid">
            {PRODUCTS.map((product, index) => {
              const Icon = product.icon;
              const ctaContent = (
                <>
                  {product.cta}
                  <ArrowRight size={18} aria-hidden />
                </>
              );
              return (
                <article
                  key={product.slug}
                  className={`card reveal${product.featured ? " featured" : ""}`}
                  style={
                    {
                      ...accentStyle(product),
                      "--d": `${(index % 2) * 90}ms`
                    } as CSSProperties
                  }
                >
                  <div className={`media${product.imageFit === "contain" ? " contain" : ""}`}>
                    <img
                      src={product.image}
                      alt={product.imageAlt}
                      loading={index < 2 ? "eager" : "lazy"}
                    />
                    {product.badge ? (
                      <span className="badge">{product.badge}</span>
                    ) : null}
                    <span className="icon-chip" aria-hidden>
                      <Icon size={25} />
                    </span>
                  </div>
                  <div className="body">
                    <h3>{product.name}</h3>
                    <p className="desc">{product.description}</p>
                    <p className="price">{product.price}</p>
                    {product.href && product.internal ? (
                      <Link to={product.href} className="cta">
                        {ctaContent}
                      </Link>
                    ) : product.href && product.staticPage ? (
                      <a href={product.href} className="cta">
                        {ctaContent}
                      </a>
                    ) : product.href ? (
                      <a
                        href={product.href}
                        target="_blank"
                        rel="noreferrer"
                        className="cta"
                      >
                        {ctaContent}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openCapture(product)}
                        className="cta"
                      >
                        {ctaContent}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="section" aria-label="Redes sociais">
          <p className="eyebrow reveal">Acompanhe</p>
          <h2 className="reveal">Redes sociais</h2>
          <nav className="social-grid" aria-label="Redes sociais e blog">
            {SOCIAL_LINKS.map((link, index) => {
              const Icon = link.icon;
              return (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  className="social reveal"
                  style={
                    {
                      ...accentStyle(link),
                      "--d": `${index * 70}ms`
                    } as CSSProperties
                  }
                >
                  <span className="s-icon" aria-hidden>
                    <Icon size={23} />
                  </span>
                  <span>
                    <span className="s-name">{link.label}</span>
                    <span className="s-handle" style={{ display: "block" }}>
                      {link.handle}
                    </span>
                  </span>
                  <ArrowUpRight size={18} className="s-arrow" aria-hidden />
                </a>
              );
            })}
          </nav>
        </section>

        <footer className="foot reveal">
          <p>Sem promessa milagrosa: resultado depende da sua oferta e das suas decisões.</p>
          <p style={{ marginTop: 8 }}>
            <a href="/privacidade">Política de Privacidade</a>
          </p>
        </footer>
      </div>

      {selected ? (
        <div
          className="overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Quero conhecer: ${selected.name}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <div className="modal">
            {done ? (
              <div style={{ textAlign: "center" }}>
                <span className="done-check" aria-hidden>
                  <Check size={32} />
                </span>
                <h2 style={{ marginTop: 18 }}>Obrigado! Dados registrados.</h2>
                <p className="m-text">
                  Recebemos seu interesse em <strong>{selected.name}</strong>.
                  Toque no botão abaixo para entrar no grupo no WhatsApp e
                  falar com a gente por lá.
                </p>
                <a
                  href={WHATSAPP_GROUP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="submit"
                  style={{ "--acc": "#059669", "--acc2": "#16a34a" } as CSSProperties}
                >
                  Entrar no grupo do WhatsApp
                  <ArrowRight size={18} aria-hidden />
                </a>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="ghost"
                >
                  Voltar aos links
                </button>
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 16
                  }}
                >
                  <div>
                    <h2>Quero conhecer</h2>
                    <p className="m-product">{selected.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    aria-label="Fechar"
                    className="close"
                  >
                    <X size={19} aria-hidden />
                  </button>
                </div>
                <form onSubmit={onSubmit} noValidate>
                  <label className="field">
                    <span>Seu nome</span>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Como podemos te chamar?"
                      autoComplete="name"
                    />
                  </label>
                  <label className="field">
                    <span>E-mail</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@exemplo.com"
                      autoComplete="email"
                    />
                  </label>
                  <label className="field">
                    <span>WhatsApp com DDD</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="(91) 99999-9999"
                      autoComplete="tel"
                    />
                  </label>
                  <label className="consent">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    <span>
                      Autorizo o contato por WhatsApp e e-mail sobre este
                      produto e conteúdos relacionados, conforme a{" "}
                      <a href="/privacidade">Política de Privacidade</a>. Posso
                      pedir para sair quando quiser.
                    </span>
                  </label>
                  {error ? (
                    <div className="error">
                      <p>{error}</p>
                      <a
                        href={WHATSAPP_GROUP_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="submit"
                        style={
                          {
                            "--acc": "#059669",
                            "--acc2": "#16a34a",
                            marginTop: 12
                          } as CSSProperties
                        }
                      >
                        Entrar direto no grupo
                      </a>
                    </div>
                  ) : null}
                  <button type="submit" disabled={submitting} className="submit">
                    {submitting ? "Registrando..." : "Enviar e continuar"}
                    <ArrowRight size={18} aria-hidden />
                  </button>
                  <p className="fineprint">
                    Seus dados ficam só com o Ederson. Sem spam e sem venda de dados.
                  </p>
                </form>
              </>
            )}
          </div>
        </div>
      ) : null}
    </main>
  );
}
