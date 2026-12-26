import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { submitLeadCapture } from "../lib/submit-lead-capture";

const WHATSAPP_GROUP_URL =
  "https://chat.whatsapp.com/JLrwZInE35f8I5hbBgAvkb?s=sw&p=i&iam=2";
const AMAZON_BOOK_URL = "https://www.amazon.com.br/dp/B0HWF4NMJJ";

const MAIN_LINKS = [
  { label: "Blog", href: "https://www.edersonprogramador.com.br" },
  { label: "Instagram — @edersonalmeidaoficial", href: "https://www.instagram.com/edersonalmeidaoficial" },
  { label: "YouTube — @edersonalmeidaoficial", href: "https://www.youtube.com/@edersonalmeidaoficial" },
  { label: "TikTok — @edersonalmeidaoficial", href: "https://www.tiktok.com/@edersonalmeidaoficial" }
];

type Product = {
  slug: string;
  name: string;
  description: string;
  price: string;
  cta: string;
  href?: string;
  internal?: boolean;
  image?: string;
  imageAlt?: string;
  featured?: boolean;
};

const PRODUCTS: Product[] = [
  {
    slug: "ia-no-trabalho",
    name: "IA no Trabalho: 30 prompts para pequenos negócios",
    description:
      "E-book com 30 comandos prontos para atendimento, vendas, conteúdo, anúncios e gestão, mais 15 mensagens de WhatsApp de bônus para preencher e revisar.",
    price: "R$ 27",
    cta: "Conhecer o e-book",
    href: "/ia-no-trabalho",
    featured: true
  },
  {
    slug: "pacote-agentes",
    name: "Pacote de Agentes de IA em arquivos",
    description:
      "19 agentes em 6 times (Pesquisa, Copy, Criação, Mídia, Tecnologia e Dados) para Claude, Cursor, Muse e OpenBot, com guia de instalação e o Guia 50 Claude Skills de bônus de lançamento.",
    price: "R$ 397",
    cta: "Conhecer e comprar",
    href: "/vendas",
    internal: true
  },
  {
    slug: "lancamento-ponta-a-ponta",
    name: "Lançamento Ponta a Ponta",
    description:
      "Estratégia, posicionamento, páginas de vendas, oferta, scripts e gestão de tráfego, em método de 4 semanas. Verba de mídia do cliente separada, sem garantia de faturamento.",
    price: "Implantação R$ 4.997 + gestão R$ 2.497/mês · Fundador (3 primeiros): R$ 3.497 + R$ 1.997/mês",
    cta: "Quero conhecer"
  },
  {
    slug: "lly",
    name: "LLY — Atendimento Especializado para Sua Empresa",
    description:
      "Atendimento automático no WhatsApp oficial da empresa: resposta na hora, qualificação e follow-up, com implantação em até 7 dias úteis e garantia de entrega.",
    price: "Implantação R$ 1.997 + gestão R$ 697/mês · Fundador (3 primeiros): R$ 1.497 + R$ 497/mês",
    cta: "Conhecer o LLY",
    href: "/lly",
    internal: true
  },
  {
    slug: "lly-autoatendimento",
    name: "LLY Autoatendimento",
    description:
      "Você cria a conta, conecta o WhatsApp oficial da sua empresa e monta o fluxo por conta própria, com tutoriais. Acesso antecipado por ordem de cadastro, sem cobrança agora.",
    price: "R$ 197/mês no lançamento (preço sujeito a ajuste), sem taxa de implantação",
    cta: "Entrar na lista de acesso antecipado",
    href: "/lly-autoatendimento",
    internal: true
  },
  {
    slug: "sprint-497",
    name: "Sprint de implantação",
    description:
      "Google otimizado + WhatsApp Business com catálogo + página de link + 6 posts, com entrega em até 72h após acessos e fotos. Sem mensalidade obrigatória.",
    price: "R$ 497 no Pix",
    cta: "Quero o sprint"
  },
  {
    slug: "pacote-mensal-comercios",
    name: "Pacote mensal para comércios locais",
    description:
      "Perfil no Google + WhatsApp Business + página/cardápio com botão de WhatsApp + 8 a 12 posts e Reels com IA por mês.",
    price: "Valor sob consulta",
    cta: "Quero conhecer"
  },
  {
    slug: "livro-ia-no-balcao",
    name: "Livro IA no Balcão",
    description:
      "IA no Balcão: como um pequeno comércio vende mais com IA, de Ederson Samuel de Sousa Almeida. À venda na Amazon.",
    price: "R$ 29,90",
    cta: "Comprar na Amazon",
    href: AMAZON_BOOK_URL,
    image: "/images/links/capa-ia-no-balcao.jpg",
    imageAlt: "Capa do livro IA no Balcão"
  }
];

export function AgencyLinksPage() {
  const [selected, setSelected] = useState<Product | null>(null);
  const [done, setDone] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Ederson Almeida — Links e produtos da agência";
    const meta = document.querySelector('meta[name="description"]');
    if (meta)
      meta.setAttribute(
        "content",
        "Links de Ederson Almeida e produtos da agência: e-book IA no Trabalho, pacote de agentes de IA, Lançamento Ponta a Ponta, sprint de implantação, pacote mensal para comércios e o livro IA no Balcão."
      );
  }, []);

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

  const inputClass =
    "w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600";

  return (
    <main className="min-h-screen bg-white text-slate-900">
      <div className="mx-auto max-w-xl px-5 pb-16 pt-12">
        <header className="text-center">
          <img
            src="/images/links/ederson-almeida.jpg"
            alt="Ederson Samuel de Sousa Almeida"
            className="mx-auto h-28 w-28 rounded-full border-4 border-blue-100 object-cover"
          />
          <h1 className="mt-4 text-2xl font-black text-blue-900">
            Ederson Samuel de Sousa Almeida
          </h1>
          <p className="mt-1 text-sm font-semibold text-blue-600">
            @edersonalmeidaoficial
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-600">
            Agência de IA para pequenos negócios e autor de{" "}
            <em>IA no Balcão</em>. Links e produtos em um só lugar.
          </p>
        </header>

        <nav aria-label="Links" className="mt-8 space-y-3">
          {MAIN_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="block rounded-2xl border border-blue-200 bg-blue-50 px-5 py-3.5 text-center font-bold text-blue-800 transition hover:bg-blue-100"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <section aria-label="Produtos da agência" className="mt-12">
          <h2 className="text-center text-xl font-black text-blue-900">
            Produtos da agência
          </h2>
          <div className="mt-6 space-y-4">
            {PRODUCTS.map((product) => (
              <article
                key={product.slug}
                className={
                  product.featured
                    ? "rounded-3xl border-2 border-blue-300 bg-blue-50 p-5 shadow-sm shadow-blue-100"
                    : "rounded-3xl border border-blue-100 bg-white p-5 shadow-sm shadow-blue-100"
                }
              >
                {product.featured ? (
                  <span className="mb-3 inline-block rounded-full bg-blue-600 px-3 py-1 text-xs font-black uppercase tracking-wide text-white">
                    Novo
                  </span>
                ) : null}
                <div className="flex gap-4">
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.imageAlt ?? ""}
                      className="h-28 w-auto shrink-0 rounded-lg border border-blue-100 object-cover"
                      loading="lazy"
                    />
                  ) : null}
                  <div>
                    <h3 className="font-black text-blue-900">{product.name}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {product.description}
                    </p>
                    <p className="mt-2 text-sm font-bold text-blue-700">
                      {product.price}
                    </p>
                  </div>
                </div>
                {product.href && product.internal ? (
                  <Link
                    to={product.href}
                    className="mt-4 block rounded-full bg-blue-600 px-6 py-3 text-center font-bold text-white transition hover:bg-blue-700"
                  >
                    {product.cta}
                  </Link>
                ) : product.href ? (
                  <a
                    href={product.href}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 block rounded-full bg-blue-600 px-6 py-3 text-center font-bold text-white transition hover:bg-blue-700"
                  >
                    {product.cta}
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => openCapture(product)}
                    className="mt-4 w-full rounded-full bg-blue-600 px-6 py-3 font-bold text-white transition hover:bg-blue-700"
                  >
                    {product.cta}
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>

        <footer className="mt-12 text-center text-xs text-slate-500">
          <p>Sem promessa milagrosa: resultado depende da sua oferta e das suas decisões.</p>
          <p className="mt-2">
            <a href="/privacidade" className="font-semibold text-blue-700 underline">
              Política de Privacidade
            </a>
          </p>
        </footer>
      </div>

      {selected ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-blue-950/50 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={`Quero conhecer: ${selected.name}`}
        >
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-xl">
            {done ? (
              <div className="text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-2xl font-black text-white">
                  ✓
                </span>
                <h2 className="mt-4 text-xl font-black text-blue-900">
                  Obrigado! Dados registrados.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Recebemos seu interesse em <strong>{selected.name}</strong>.
                  Toque no botão abaixo para entrar no grupo no WhatsApp e
                  falar com a gente por lá.
                </p>
                <a
                  href={WHATSAPP_GROUP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 block rounded-full bg-blue-600 px-6 py-3.5 font-bold text-white transition hover:bg-blue-700"
                >
                  Entrar no grupo do WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="mt-3 w-full rounded-full border border-blue-200 px-6 py-3 font-bold text-blue-800 transition hover:bg-blue-50"
                >
                  Voltar aos links
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-black text-blue-900">
                      Quero conhecer
                    </h2>
                    <p className="mt-0.5 text-sm font-semibold text-blue-600">
                      {selected.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    aria-label="Fechar"
                    className="rounded-full border border-blue-200 px-3 py-1 font-bold text-blue-800 transition hover:bg-blue-50"
                  >
                    ✕
                  </button>
                </div>
                <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold">Seu nome</span>
                    <input
                      className={inputClass}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Como podemos te chamar?"
                      autoComplete="name"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold">E-mail</span>
                    <input
                      className={inputClass}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@exemplo.com"
                      autoComplete="email"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold">
                      WhatsApp com DDD
                    </span>
                    <input
                      className={inputClass}
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="(91) 99999-9999"
                      autoComplete="tel"
                    />
                  </label>
                  <label className="flex items-start gap-3 text-sm leading-relaxed text-slate-600">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-1 h-4 w-4 shrink-0 accent-blue-600"
                    />
                    <span>
                      Autorizo o contato por WhatsApp e e-mail sobre este
                      produto e conteúdos relacionados, conforme a{" "}
                      <a href="/privacidade" className="font-semibold text-blue-700 underline">
                        Política de Privacidade
                      </a>
                      . Posso pedir para sair quando quiser.
                    </span>
                  </label>
                  {error ? (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      <p>{error}</p>
                      <a
                        href={WHATSAPP_GROUP_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-block rounded-full bg-blue-600 px-5 py-2.5 font-bold text-white transition hover:bg-blue-700"
                      >
                        Entrar direto no grupo
                      </a>
                    </div>
                  ) : null}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-full bg-blue-600 px-7 py-3.5 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? "Registrando..." : "Enviar e continuar"}
                  </button>
                  <p className="text-center text-xs text-slate-500">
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
