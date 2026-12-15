import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { submitLeadCapture } from "../lib/submit-lead-capture";

/**
 * VSL da página de vendas. Quando o vídeo estiver pronto, basta preencher
 * com a URL de embed (ex.: https://www.youtube-nocookie.com/embed/VIDEO_ID).
 * O frame-src da CSP já permite youtube-nocookie/youtube. Sem autoplay.
 */
const VSL_EMBED_URL: string | null = null;

const WHATSAPP_GROUP_URL =
  "https://chat.whatsapp.com/JLrwZInE35f8I5hbBgAvkb?s=sw&p=i&iam=2";

function usePageMeta(title: string, description: string) {
  useEffect(() => {
    document.title = title;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", description);
  }, [title, description]);
}

const TEAMS = [
  {
    icon: "◎",
    name: "Time de pesquisa",
    text: "Os agentes pesquisam mercado, concorrentes, público e oportunidades, e entregam o resumo pronto para você decidir."
  },
  {
    icon: "✎",
    name: "Time de copy",
    text: "Os agentes escrevem páginas, anúncios, e-mails, legendas e roteiros na sua voz. Você lê, ajusta se quiser e aprova."
  },
  {
    icon: "✦",
    name: "Time de criação",
    text: "Os agentes criam ideias, roteiros, artes e campanhas completas a partir de uma conversa. Você só escolhe e aprova."
  },
  {
    icon: "➤",
    name: "Time de mídia",
    text: "Os agentes planejam campanhas, públicos, criativos e testes de anúncio. Nada vai ao ar sem a sua aprovação."
  },
  {
    icon: "⚙",
    name: "Time de tecnologia",
    text: "Os agentes montam páginas, automações, integrações e estrutura técnica, explicando cada passo em linguagem simples."
  },
  {
    icon: "▦",
    name: "Time de dados",
    text: "Os agentes organizam números, leem resultados e apontam o próximo ajuste. Decisão com dado, não com achismo."
  }
];

const FAQ = [
  {
    q: "O que exatamente eu recebo?",
    a: "Um pacote de arquivos de instruções e agentes prontos para configurar no Claude, no Cursor, no Muse e no OpenBot, com o bônus de lançamento Guia 50 Claude Skills em PDF liberado na Academia. Você instala seguindo o guia, conversa com os agentes e aprova o que eles produzem."
  },
  {
    q: "Quem faz o trabalho: você ou os agentes?",
    a: "Os agentes. Eu sou o criador do pacote: organizei os times, as instruções e o método. Depois de instalar, quem pesquisa, escreve, cria, planeja mídia, monta tecnologia e lê os dados são os agentes, na sua conversa."
  },
  {
    q: "Preciso saber programar?",
    a: "Não para usar. A instalação é guiada passo a passo e o uso é por conversa: você pede, o agente entrega, você aprova ou pede ajuste. Conhecimento técnico ajuda, mas não é requisito."
  },
  {
    q: "Funciona em quais plataformas?",
    a: "O pacote traz arquivos de configuração para Claude, Cursor, Muse e OpenBot. Cada plataforma tem seu jeito de instalar, e o guia mostra o caminho de cada uma. Não prometemos compatibilidade além desses arquivos de configuração."
  },
  {
    q: "Qual é o preço?",
    a: "R$ 397 no Pix ou no cartão em até 12x, direto no checkout do site, sem sair da página. Com o pagamento aprovado, o produto e o guia bônus são liberados na Academia, na conta do e-mail que você usou na compra. O grupo do WhatsApp é o caminho secundário: bastidores, oferta e suporte, sem compromisso ao entrar."
  },
  {
    q: "Os agentes garantem vendas ou resultados?",
    a: "Não, e desconfie de quem garante. Os agentes executam o trabalho de pesquisa, copy, criação, mídia, tecnologia e dados com método. Resultado depende também da sua oferta, do seu mercado e da sua aprovação nas decisões."
  }
];

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#070b09] text-zinc-100 antialiased">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070b09]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400 font-black text-emerald-950">
              E
            </span>
            <span className="leading-tight">
              <span className="block font-bold">Ederson Almeida</span>
              <span className="block text-xs text-zinc-400">
                Agentes de IA em arquivos
              </span>
            </span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-zinc-300 md:flex">
            <Link className="hover:text-white" to="/">Início</Link>
            <Link className="hover:text-white" to="/vendas">Oferta</Link>
            <Link className="hover:text-white" to="/cursos">Cursos</Link>
            <Link className="hover:text-white" to="/crm-produto">CRM</Link>
            <Link className="hover:text-white" to="/login">Entrar</Link>
          </nav>
          <Link
            to="/comprar"
            className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
          >
            Comprar por R$ 397
          </Link>
        </div>
      </header>
      <main>{children}</main>
      <footer className="border-t border-white/10 bg-black/40">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-sm text-zinc-400 md:grid-cols-3">
          <div>
            <p className="font-bold text-zinc-100">Ederson Almeida</p>
            <p className="mt-2">
              Criador do pacote de agentes de IA em arquivos para Claude,
              Cursor, Muse e OpenBot. Autor de “IA no Balcão”.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Link className="hover:text-white" to="/vendas">Página de vendas</Link>
            <Link className="hover:text-white" to="/comprar">Comprar o pacote</Link>
            <Link className="hover:text-white" to="/captura">Grupo no WhatsApp (bastidores e suporte)</Link>
            <Link className="hover:text-white" to="/cursos">Cursos</Link>
            <Link className="hover:text-white" to="/crm-produto">Produto CRM</Link>
          </div>
          <div className="flex flex-col gap-2">
            <Link className="hover:text-white" to="/login">Área do cliente</Link>
            <Link className="hover:text-white" to="/agencia/admin">Painel</Link>
            <a className="hover:text-white" href="/privacidade">Política de Privacidade</a>
          </div>
        </div>
        <p className="border-t border-white/5 px-5 py-4 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()} Ederson Samuel de Sousa Almeida. Sem promessa de resultados: método, arquivos prontos e você no comando da aprovação.
        </p>
      </footer>
    </div>
  );
}

function Section({
  eyebrow,
  title,
  children
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 md:py-20">
      {eyebrow ? (
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-emerald-400">
          {eyebrow}
        </p>
      ) : null}
      <h2 className="max-w-3xl text-3xl font-black leading-tight md:text-4xl">{title}</h2>
      <div className="mt-8">{children}</div>
    </section>
  );
}

function TeamsGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {TEAMS.map((team) => (
        <article
          key={team.name}
          className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition hover:border-emerald-400/40"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/15 text-xl text-emerald-300">
            {team.icon}
          </span>
          <h3 className="mt-4 text-lg font-bold">{team.name}</h3>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">{team.text}</p>
        </article>
      ))}
    </div>
  );
}

function FaqList() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {FAQ.map((item) => (
        <article key={item.q} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
          <h3 className="font-bold">{item.q}</h3>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">{item.a}</p>
        </article>
      ))}
    </div>
  );
}

function CtaButtons() {
  return (
    <div className="flex flex-wrap gap-3">
      <Link
        to="/vendas"
        className="rounded-full bg-emerald-400 px-7 py-3.5 font-bold text-emerald-950 transition hover:bg-emerald-300"
      >
        Ver o pacote e comprar
      </Link>
      <Link
        to="/captura"
        className="rounded-full border border-white/20 px-7 py-3.5 font-bold text-white transition hover:border-emerald-400/60"
      >
        Entrar no grupo (bastidores)
      </Link>
    </div>
  );
}

export function AgencyHomePage() {
  usePageMeta(
    "Ederson Almeida — Agentes de IA em arquivos para Claude, Cursor, Muse e OpenBot",
    "Pacote de agentes prontos em arquivos: pesquisa, copy, criação, mídia, tecnologia e dados trabalhando por conversa. Você instala, conversa e aprova."
  );
  return (
    <Shell>
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_80%_-10%,rgba(52,211,153,0.22),transparent),radial-gradient(40rem_24rem_at_0%_20%,rgba(52,211,153,0.10),transparent)]"
        />
        <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-16 md:pt-24">
          <p className="inline-flex rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-emerald-300">
            Claude · Cursor · Muse · OpenBot
          </p>
          <h1 className="mt-6 max-w-4xl text-4xl font-black leading-[1.05] md:text-6xl">
            Um time de agentes de IA trabalhando para você, direto na conversa.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-zinc-300">
            Você instala os arquivos, conversa e aprova. Os agentes pesquisam,
            escrevem, criam, planejam mídia, montam tecnologia e leem os
            dados. Não sou eu fazendo o trabalho por você: são os agentes,
            organizados num pacote pronto para configurar.
          </p>
          <div className="mt-9">
            <CtaButtons />
          </div>
          <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-zinc-400">
            <li>✓ Arquivos prontos para instalar</li>
            <li>✓ Uso por conversa, sem programar</li>
            <li>✓ Você aprova tudo antes de usar</li>
          </ul>
        </div>
      </section>

      <Section eyebrow="O problema" title="IA solta não é time. É só mais uma aba aberta.">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Começar do zero toda vez", "Cada conversa nova exige explicar tudo de novo: contexto, tom, objetivo. O trabalho nunca acumula."],
            ["Depender de gente para tudo", "Contratar, treinar e esperar retorno de cada especialista trava o ritmo de quem precisa executar agora."],
            ["Aprender ferramenta por ferramenta", "Um curso para copy, outro para anúncio, outro para automação. Muito estudo, pouca entrega."]
          ].map(([title, text]) => (
            <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section eyebrow="Os times" title="Seis times de agentes, cada um com função clara">
        <TeamsGrid />
      </Section>

      <Section eyebrow="Como funciona" title="Instala, conversa, aprova. Os agentes executam.">
        <ol className="grid gap-4 md:grid-cols-3">
          {[
            ["1. Você instala os arquivos", "Guia passo a passo para configurar os agentes no Claude, Cursor, Muse ou OpenBot."],
            ["2. Você conversa e pede", "Pesquisa, texto, campanha, página, análise: você pede em linguagem simples e o time certo assume."],
            ["3. Você aprova", "Os agentes entregam pronto para revisar. Nada é usado ou publicado sem a sua aprovação."]
          ].map(([title, text]) => (
            <li key={title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10 grid items-center gap-8 rounded-3xl border border-emerald-400/25 bg-emerald-400/[0.06] p-8 md:grid-cols-[1fr_auto] md:p-10">
          <div>
            <p className="leading-relaxed text-zinc-300">
              Pacote completo por <strong className="text-white">R$ 397</strong> no Pix
              ou no cartão em até 12x, direto no checkout do site.
            </p>
            <p className="mt-3 text-sm text-zinc-400">
              Com o pagamento aprovado, o produto é liberado na Academia, na
              conta do e-mail da compra. O grupo do WhatsApp fica como
              bastidores e suporte.
            </p>
          </div>
          <Link
            to="/comprar"
            className="rounded-full bg-emerald-400 px-7 py-3.5 text-center font-bold text-emerald-950 transition hover:bg-emerald-300"
          >
            Comprar agora por R$ 397
          </Link>
        </div>
      </Section>

      <Section eyebrow="Produtos" title="Vitrine de produtos">
        <div className="grid gap-4 md:grid-cols-2">
          <article className="rounded-3xl border border-emerald-400/25 bg-emerald-400/[0.06] p-8">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
              Disponível para compra direta
            </p>
            <h3 className="mt-3 text-2xl font-black">Pacote de Agentes de IA em Arquivos</h3>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              Times de pesquisa, copy, criação, mídia, tecnologia e dados em
              arquivos prontos para Claude, Cursor, Muse e OpenBot, com o
              bônus Guia 50 Claude Skills em PDF. Você instala, conversa e
              aprova; os agentes executam.
            </p>
            <p className="mt-5 text-3xl font-black">
              R$ 397 <span className="text-sm font-semibold text-zinc-400">no Pix ou cartão em até 12x · entrega pela Academia</span>
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/comprar"
                className="inline-block rounded-full bg-emerald-400 px-6 py-3 font-bold text-emerald-950 transition hover:bg-emerald-300"
              >
                Comprar agora
              </Link>
              <Link
                to="/vendas"
                className="inline-block rounded-full border border-white/20 px-6 py-3 font-bold text-white transition hover:border-emerald-400/60"
              >
                Ver a oferta completa
              </Link>
            </div>
          </article>
          <article className="rounded-3xl border border-emerald-400/25 bg-emerald-400/[0.06] p-8">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
              🎁 Bônus de lançamento
            </p>
            <h3 className="mt-3 text-2xl font-black">Guia 50 Claude Skills</h3>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              As 50 skills que valem a pena instalar, organizadas por
              categoria, com o kit inicial de 7 para quem está começando e
              como combinar cada skill com os times de agentes. Liberado na
              Academia junto com o pacote, para quem compra.
            </p>
          </article>
        </div>
      </Section>

      <Section eyebrow="Quem criou" title="Ederson Almeida, autor de “IA no Balcão”">
        <p className="max-w-3xl leading-relaxed text-zinc-300">
          Eu criei e organizei este pacote: os times, as instruções e o método
          de trabalho dos agentes. Meu papel é esse, o de criador. Depois que
          você instala, quem trabalha com você todos os dias são os agentes —
          na sua plataforma, na sua conversa, sob a sua aprovação.
        </p>
      </Section>

      <Section eyebrow="Perguntas frequentes" title="Antes de entrar, tire a dúvida">
        <FaqList />
        <div className="mt-10">
          <CtaButtons />
        </div>
      </Section>
    </Shell>
  );
}

export function AgencyCapturePage() {
  usePageMeta(
    "Entre no grupo no WhatsApp — Agência Ederson Almeida",
    "Deixe nome, e-mail e WhatsApp para entrar no grupo de bastidores do pacote de agentes de R$ 397 e receber a oferta."
  );
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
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
        campaign: "grupo-whatsapp-agentes-lancamento",
        consentLgpd: true
      });
      navigate("/obrigado");
    } catch {
      setError(
        "Não conseguimos registrar seus dados agora. Você não perdeu nada: entre direto no grupo pelo botão abaixo e fale com a gente por lá."
      );
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-white placeholder:text-zinc-500 outline-none transition focus:border-emerald-400";

  return (
    <Shell>
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(50rem_26rem_at_50%_-10%,rgba(52,211,153,0.25),transparent)]"
        />
        <div className="relative mx-auto max-w-xl px-5 pb-20 pt-16 md:pt-20">
          <p className="text-center text-xs font-bold uppercase tracking-[0.25em] text-emerald-400">
            Grupo no WhatsApp
          </p>
          <h1 className="mt-4 text-center text-3xl font-black leading-tight md:text-4xl">
            Entre no grupo de bastidores do pacote de agentes
          </h1>
          <p className="mt-4 text-center leading-relaxed text-zinc-300">
            No grupo você acompanha os bastidores, vê os agentes trabalhando,
            recebe a oferta do pacote de R$ 397 com o bônus Guia 50 Claude
            Skills e tira dúvidas. A compra é
            direta no site, quando você quiser. Na tela seguinte está o
            botão de entrada.
          </p>

          <form
            onSubmit={onSubmit}
            className="mt-10 space-y-4 rounded-3xl border border-white/10 bg-white/[0.04] p-7"
            noValidate
          >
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
              <span className="mb-1.5 block text-sm font-semibold">WhatsApp com DDD</span>
              <input
                className={inputClass}
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(91) 99999-9999"
                autoComplete="tel"
              />
            </label>
            <label className="flex items-start gap-3 text-sm leading-relaxed text-zinc-300">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-emerald-400"
              />
              <span>
                Autorizo o contato por WhatsApp e e-mail sobre o pacote de agentes e conteúdos relacionados, conforme a{" "}
                <a href="/privacidade" className="font-semibold text-emerald-300 underline">
                  Política de Privacidade
                </a>
                . Posso pedir para sair quando quiser.
              </span>
            </label>

            {error ? (
              <div className="rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-200">
                <p>{error}</p>
                <a
                  href={WHATSAPP_GROUP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-block rounded-full bg-emerald-400 px-5 py-2.5 font-bold text-emerald-950 transition hover:bg-emerald-300"
                >
                  Entrar direto no grupo
                </a>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-emerald-400 px-7 py-3.5 font-bold text-emerald-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Registrando..." : "Quero entrar no grupo"}
            </button>
            <p className="text-center text-xs text-zinc-500">
              Seus dados ficam só com o Ederson. Sem spam e sem venda de dados.
            </p>
          </form>
        </div>
      </section>
    </Shell>
  );
}

export function AgencyThanksPage() {
  usePageMeta(
    "Obrigado — entre no grupo no WhatsApp",
    "Cadastro recebido. Toque no botão para entrar no grupo no WhatsApp do pacote de agentes."
  );
  return (
    <Shell>
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(50rem_26rem_at_50%_-10%,rgba(52,211,153,0.25),transparent)]"
        />
        <div className="relative mx-auto max-w-xl px-5 pb-20 pt-16 text-center md:pt-20">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400 text-3xl font-black text-emerald-950">
            ✓
          </span>
          <h1 className="mt-6 text-3xl font-black leading-tight md:text-4xl">
            Obrigado! Falta só um toque.
          </h1>
          <p className="mt-4 leading-relaxed text-zinc-300">
            Seus dados foram registrados. Toque no botão abaixo para entrar no
            grupo no WhatsApp: lá você acompanha os bastidores, recebe a
            oferta do pacote de R$ 397 e tira suas dúvidas.
          </p>
          <a
            href={WHATSAPP_GROUP_URL}
            target="_blank"
            rel="noreferrer"
            className="mt-9 inline-block rounded-full bg-[#25d366] px-9 py-4 text-lg font-black text-emerald-950 shadow-lg shadow-emerald-500/20 transition hover:bg-[#1eb85a]"
          >
            Entrar no grupo do WhatsApp
          </a>
          <ol className="mx-auto mt-12 max-w-md space-y-3 text-left text-sm leading-relaxed text-zinc-300">
            <li className="rounded-xl border border-white/10 bg-white/[0.04] px-5 py-4">
              <strong className="text-white">1.</strong> Entre no grupo pelo botão acima.
            </li>
            <li className="rounded-xl border border-white/10 bg-white/[0.04] px-5 py-4">
              <strong className="text-white">2.</strong> Diga seu nome e em qual plataforma você usa IA: Claude, Cursor, Muse ou OpenBot.
            </li>
            <li className="rounded-xl border border-white/10 bg-white/[0.04] px-5 py-4">
              <strong className="text-white">3.</strong> Acompanhe os bastidores e a oferta. Quando quiser comprar, é direto no site, com entrega pela Academia.
            </li>
          </ol>
          <p className="mt-10 text-sm text-zinc-400">
            Já quer garantir o pacote?{" "}
            <Link to="/vendas" className="font-semibold text-emerald-300 underline">
              Ver a oferta de R$ 397
            </Link>{" "}
            ou{" "}
            <Link to="/comprar" className="font-semibold text-emerald-300 underline">
              comprar direto
            </Link>
            .
          </p>
        </div>
      </section>
    </Shell>
  );
}
