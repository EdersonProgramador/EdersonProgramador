import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { submitLeadCapture } from "../lib/submit-lead-capture";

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
    name: "Pesquisa local",
    text: "Olhamos seu bairro, seus concorrentes próximos e o que o cliente da região procura no Google antes de comprar."
  },
  {
    icon: "✎",
    name: "Textos que vendem sem exagero",
    text: "Descrição do Google, mensagens do WhatsApp, legendas e chamadas escritas na linguagem do seu cliente, sem promessa milagrosa."
  },
  {
    icon: "✦",
    name: "Criação com IA, revisão humana",
    text: "Artes, posts e Reels produzidos com inteligência artificial e revisados antes de publicar. A foto real do seu comércio prova a oferta."
  },
  {
    icon: "➤",
    name: "Mídia e divulgação",
    text: "Organização dos canais onde seu cliente já está. Anúncio pago só entra quando você aprova a verba e vê a campanha antes."
  },
  {
    icon: "⚙",
    name: "Tecnologia e automação",
    text: "Página de link, catálogo no WhatsApp Business, respostas rápidas e estrutura pronta para o cliente chamar sem fricção."
  },
  {
    icon: "▦",
    name: "Leitura dos números",
    text: "Acompanhamos o que foi publicado, o que gerou conversa e o que ajustar. Decisão com dado, não com achismo."
  }
];

const FAQ = [
  {
    q: "Preciso aparecer em vídeo?",
    a: "Não. Dá para divulgar com foto real do comércio, dos produtos e do atendimento, com artes e Reels produzidos com IA. Se um dia você quiser aparecer, a gente adapta."
  },
  {
    q: "Precisa pagar mensalidade?",
    a: "Não na implantação. O Sprint é pagamento único de R$ 497 no Pix, sem mensalidade obrigatória. Se depois fizer sentido continuar com acompanhamento mensal, isso é uma conversa separada, com valor combinado antes."
  },
  {
    q: "O prazo de 72 horas depende de quê?",
    a: "Das informações que só você tem: acessos do Google e do WhatsApp, fotos do comércio e dos produtos e a aprovação do material. Com isso em mãos, a entrega é em até 72 horas."
  },
  {
    q: "Atende qual região?",
    a: "O foco é Ananindeua e Belém, onde conhecemos o comércio local de perto. Comércios de outras cidades podem ser avaliados caso a caso, porque quase tudo é feito online."
  },
  {
    q: "O que vocês precisam de mim?",
    a: "Acessos, fotos, informações básicas do negócio (horário, endereço, produtos e preços) e a sua aprovação. Você aprova, a agência executa. Nada vai ao ar sem você ver antes."
  },
  {
    q: "Vocês garantem vendas?",
    a: "Não, e desconfie de quem garante. O que entregamos é estrutura profissional pronta para ser encontrado no Google, atender bem no WhatsApp e divulgar com constância. Venda depende também de preço, atendimento e produto."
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
                Agência para pequenos comércios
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
            to="/captura"
            className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
          >
            Entrar no grupo
          </Link>
        </div>
      </header>
      <main>{children}</main>
      <footer className="border-t border-white/10 bg-black/40">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-sm text-zinc-400 md:grid-cols-3">
          <div>
            <p className="font-bold text-zinc-100">Ederson Almeida</p>
            <p className="mt-2">
              Agência de IA, branding e marketing para pequenos comércios de
              Ananindeua e Belém. Autor de “IA no Balcão”.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Link className="hover:text-white" to="/vendas">Página de vendas</Link>
            <Link className="hover:text-white" to="/captura">Grupo no WhatsApp</Link>
            <Link className="hover:text-white" to="/cursos">Cursos</Link>
            <Link className="hover:text-white" to="/crm-produto">Produto CRM</Link>
          </div>
          <div className="flex flex-col gap-2">
            <Link className="hover:text-white" to="/login">Área do cliente</Link>
            <Link className="hover:text-white" to="/agencia/admin">Painel da agência</Link>
            <a className="hover:text-white" href="/privacidade">Política de Privacidade</a>
          </div>
        </div>
        <p className="border-t border-white/5 px-5 py-4 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()} Ederson Samuel de Sousa Almeida. Sem promessa de
          vendas: estrutura, constância e transparência.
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
        to="/captura"
        className="rounded-full bg-emerald-400 px-7 py-3.5 font-bold text-emerald-950 transition hover:bg-emerald-300"
      >
        Quero entrar no grupo
      </Link>
      <Link
        to="/vendas"
        className="rounded-full border border-white/20 px-7 py-3.5 font-bold text-white transition hover:border-emerald-400/60"
      >
        Ver a oferta completa
      </Link>
    </div>
  );
}

export function AgencyHomePage() {
  usePageMeta(
    "Ederson Almeida — Agência de IA para pequenos comércios",
    "Estrutura pronta de Google, WhatsApp, página e conteúdo com IA para pequenos comércios de Ananindeua e Belém. Você aprova, a agência executa."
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
            Ananindeua e Belém · pequenos comércios
          </p>
          <h1 className="mt-6 max-w-4xl text-4xl font-black leading-[1.05] md:text-6xl">
            Seu comércio com estrutura de agência, sem você virar especialista
            em marketing.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-zinc-300">
            Google otimizado, WhatsApp Business com catálogo, página de link e
            conteúdo produzido com IA e revisado por gente. Você aprova, a
            agência executa — e você continua cuidando do balcão.
          </p>
          <div className="mt-9">
            <CtaButtons />
          </div>
          <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-zinc-400">
            <li>✓ Implantação em até 72h após acessos e fotos</li>
            <li>✓ Sem mensalidade obrigatória</li>
            <li>✓ Nada publica sem sua aprovação</li>
          </ul>
        </div>
      </section>

      <Section eyebrow="O problema" title="O cliente procura no Google e chama no WhatsApp. Seu comércio está pronto para isso?">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Perfil abandonado no Google", "Foto antiga, horário errado e nenhuma resposta às avaliações. O cliente escolhe o concorrente do lado."],
            ["WhatsApp bagunçado", "Sem catálogo, sem resposta rápida e preço só no “chama no privado”. Cada demora é uma venda que esfria."],
            ["Sem constância para divulgar", "Você sabe que precisa postar, mas o dia no balcão consome tudo. A divulgação vira tarefa de domingo à noite."]
          ].map(([title, text]) => (
            <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section eyebrow="Como trabalhamos" title="Seis frentes trabalhando juntas pelo seu comércio">
        <TeamsGrid />
      </Section>

      <Section eyebrow="Implantação" title="Comece pelo Sprint: estrutura pronta em até 72 horas">
        <div className="grid items-center gap-8 rounded-3xl border border-emerald-400/25 bg-emerald-400/[0.06] p-8 md:grid-cols-[1fr_auto] md:p-10">
          <div>
            <p className="leading-relaxed text-zinc-300">
              Google otimizado, WhatsApp Business com catálogo, página de link
              e 6 posts prontos. Pagamento único de{" "}
              <strong className="text-white">R$ 497 no Pix</strong>, 3 vagas em
              dezembro, sem mensalidade obrigatória e sem promessa de vendas.
            </p>
            <p className="mt-3 text-sm text-zinc-400">
              O prazo conta a partir do envio dos acessos e das fotos.
            </p>
          </div>
          <Link
            to="/vendas"
            className="rounded-full bg-emerald-400 px-7 py-3.5 text-center font-bold text-emerald-950 transition hover:bg-emerald-300"
          >
            Ver detalhes da oferta
          </Link>
        </div>
      </Section>

      <Section eyebrow="Quem faz" title="Ederson Almeida, autor de “IA no Balcão”">
        <p className="max-w-3xl leading-relaxed text-zinc-300">
          Trabalho com tecnologia e estudo como a inteligência artificial pode
          ajudar quem vende no balcão, na feira e no bairro — sem complicar. A
          agência nasceu dessa ideia: traduzir IA para a rotina real do pequeno
          comércio, com entrega visível e preço claro.
        </p>
      </Section>

      <Section eyebrow="Perguntas frequentes" title="Antes de chamar, tire a dúvida">
        <FaqList />
        <div className="mt-10">
          <CtaButtons />
        </div>
      </Section>
    </Shell>
  );
}

export function AgencySalesPage() {
  usePageMeta(
    "Sprint de implantação R$ 497 — Agência Ederson Almeida",
    "Google otimizado, WhatsApp Business com catálogo, página de link e 6 posts em até 72h após acessos e fotos. R$ 497 no Pix, sem mensalidade obrigatória."
  );
  const deliverables = [
    "Perfil no Google otimizado: fotos, horário, descrição e categorias certas",
    "WhatsApp Business configurado com catálogo de produtos ou serviços",
    "Página de link própria para bio, status e divulgação",
    "6 posts prontos para publicar, com artes e legendas revisadas",
    "Textos de atendimento: saudação, respostas rápidas e mensagens prontas",
    "Entrega organizada, com o que foi feito e os próximos passos sugeridos"
  ];
  const comparison: Array<[string, string, string, string]> = [
    ["Quem executa", "Você, sozinho, depois do expediente", "Você, testando ferramenta por ferramenta", "A agência executa; você aprova"],
    ["Tempo para sair do zero", "Semanas de estudo antes do primeiro post", "Dias juntando peças que não conversam", "Estrutura pronta em até 72h após acessos e fotos"],
    ["Custo para começar", "Curso + seu tempo, sem garantia de aplicar", "Assinaturas soltas que somam todo mês", "R$ 497 uma única vez, sem mensalidade obrigatória"],
    ["Visão do negócio", "Genérica, feita para qualquer um", "Nenhuma: a IA não conhece seu bairro", "Pesquisa local de Ananindeua e Belém"]
  ];
  return (
    <Shell>
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_50%_-10%,rgba(52,211,153,0.25),transparent)]"
        />
        <div className="relative mx-auto max-w-4xl px-5 pb-16 pt-16 text-center md:pt-24">
          <p className="inline-flex rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-emerald-300">
            3 vagas em dezembro · Ananindeua e Belém
          </p>
          <h1 className="mt-6 text-4xl font-black leading-[1.05] md:text-6xl">
            Estrutura profissional pronta para o seu comércio vender pelo
            Google e pelo WhatsApp.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-zinc-300">
            Implantação completa em até 72 horas após acessos e fotos: Google
            otimizado, WhatsApp Business com catálogo, página de link e 6
            posts. Pagamento único de <strong className="text-white">R$ 497 no Pix</strong>,
            sem mensalidade obrigatória.
          </p>
          <div className="mt-9 flex justify-center">
            <CtaButtons />
          </div>
          <p className="mt-5 text-sm text-zinc-400">
            Sem promessa de vendas. Estrutura, constância e transparência —
            nada publica sem você aprovar.
          </p>
        </div>
      </section>

      <Section eyebrow="Você reconhece?" title="Três caminhos que costumam travar o pequeno comércio">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Contratar uma agência tradicional", "Contrato longo, mensalidade pesada para quem está começando e reunião atrás de reunião antes de qualquer entrega."],
            ["Aprender tudo sozinho", "Curso, vídeo e tutorial depois de fechar a loja. O conhecimento vem, mas o tempo do balcão não espera."],
            ["Juntar IA solta", "Uma ferramenta para arte, outra para texto, outra para vídeo. No fim, sobra assinatura paga e nenhuma estrutura montada."]
          ].map(([title, text]) => (
            <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{text}</p>
            </article>
          ))}
        </div>
        <p className="mt-8 max-w-3xl leading-relaxed text-zinc-300">
          O Sprint é o quarto caminho: uma estrutura pronta, feita para o seu
          comércio, com pesquisa local, textos, criação com IA revisada,
          tecnologia e leitura de números trabalhando juntos. Você aprova, a
          agência executa.
        </p>
      </Section>

      <Section eyebrow="O mecanismo" title="Seis frentes, uma estrutura só">
        <TeamsGrid />
      </Section>

      <Section eyebrow="O que entra" title="Tudo que o Sprint de implantação entrega">
        <div className="grid gap-8 md:grid-cols-2">
          <ul className="space-y-3">
            {deliverables.map((item) => (
              <li key={item} className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-5 py-4 text-sm leading-relaxed">
                <span className="font-black text-emerald-400">✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="rounded-3xl border border-emerald-400/25 bg-emerald-400/[0.06] p-8">
            <p className="text-sm font-bold uppercase tracking-widest text-emerald-300">
              Investimento
            </p>
            <p className="mt-3 text-5xl font-black">
              R$ 497
              <span className="ml-2 text-base font-semibold text-zinc-400">no Pix, uma vez</span>
            </p>
            <ul className="mt-6 space-y-2 text-sm text-zinc-300">
              <li>✓ 3 vagas em dezembro</li>
              <li>✓ Entrega em até 72h após acessos e fotos</li>
              <li>✓ Sem mensalidade obrigatória</li>
              <li>✓ Você aprova tudo antes de publicar</li>
            </ul>
            <Link
              to="/captura"
              className="mt-8 block rounded-full bg-emerald-400 px-7 py-3.5 text-center font-bold text-emerald-950 transition hover:bg-emerald-300"
            >
              Entrar no grupo e garantir a vaga
            </Link>
            <p className="mt-4 text-center text-xs text-zinc-400">
              O grupo no WhatsApp é o canal para tirar dúvidas e fechar a
              implantação, sem compromisso ao entrar.
            </p>
          </div>
        </div>
      </Section>

      <Section eyebrow="Comparando com honestidade" title="Curso, IA solta ou estrutura pronta?">
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-white/[0.06] text-zinc-200">
              <tr>
                <th className="px-5 py-4 font-bold">Critério</th>
                <th className="px-5 py-4 font-bold">Aprender sozinho</th>
                <th className="px-5 py-4 font-bold">IA solta</th>
                <th className="px-5 py-4 font-bold text-emerald-300">Sprint da agência</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map((row) => (
                <tr key={row[0]} className="border-t border-white/5 align-top">
                  <th className="px-5 py-4 font-semibold text-zinc-200">{row[0]}</th>
                  <td className="px-5 py-4 text-zinc-400">{row[1]}</td>
                  <td className="px-5 py-4 text-zinc-400">{row[2]}</td>
                  <td className="px-5 py-4 text-zinc-100">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section eyebrow="Como funciona" title="Do primeiro contato à estrutura no ar">
        <ol className="grid gap-4 md:grid-cols-4">
          {[
            ["1. Você entra no grupo", "Deixa nome, e-mail e WhatsApp e entra no grupo para tirar dúvidas sem compromisso."],
            ["2. Conversa rápida", "Entendemos seu comércio, região e o que você já tem de Google, WhatsApp e redes."],
            ["3. Acessos e fotos", "Você envia os acessos e as fotos. É daqui que contam as 72 horas."],
            ["4. Entrega e aprovação", "Você recebe tudo organizado, aprova e a estrutura entra no ar."]
          ].map(([title, text]) => (
            <li key={title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section eyebrow="Quem faz" title="Ederson Almeida, autor de “IA no Balcão”">
        <p className="max-w-3xl leading-relaxed text-zinc-300">
          Escrevi “IA no Balcão” para traduzir inteligência artificial para a
          rotina de quem vende no comércio local. A agência aplica exatamente
          isso: tecnologia a serviço do balcão, com preço claro, entrega
          visível e nenhuma promessa que eu não possa cumprir.
        </p>
      </Section>

      <Section eyebrow="Perguntas frequentes" title="O que perguntam antes de fechar">
        <FaqList />
      </Section>

      <section className="mx-auto max-w-4xl px-5 pb-20 text-center">
        <h2 className="text-3xl font-black leading-tight md:text-4xl">
          Seu comércio pronto para ser encontrado, chamado e lembrado.
        </h2>
        <p className="mx-auto mt-4 max-w-2xl leading-relaxed text-zinc-300">
          Entre no grupo, tire suas dúvidas e, se fizer sentido, garanta uma
          das 3 vagas de dezembro do Sprint de R$ 497.
        </p>
        <div className="mt-8 flex justify-center">
          <CtaButtons />
        </div>
      </section>
    </Shell>
  );
}

export function AgencyCapturePage() {
  usePageMeta(
    "Entre no grupo no WhatsApp — Agência Ederson Almeida",
    "Deixe nome, e-mail e WhatsApp para entrar no grupo e tirar dúvidas sobre a implantação para pequenos comércios."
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
        campaign: "grupo-whatsapp-captura",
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
            Entre no grupo e tire suas dúvidas sem compromisso
          </h1>
          <p className="mt-4 text-center leading-relaxed text-zinc-300">
            Deixe seus dados para a gente saber quem você é e qual é o seu
            comércio. Na tela seguinte está o botão de entrada do grupo.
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
                Autorizo o contato da agência por WhatsApp e e-mail sobre a
                implantação e conteúdos para pequenos comércios, conforme a{" "}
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
              Seus dados ficam só com a agência. Sem spam e sem venda de dados.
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
    "Cadastro recebido. Toque no botão para entrar no grupo no WhatsApp da agência."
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
            grupo no WhatsApp, se apresentar com o nome do seu comércio e tirar
            suas dúvidas sobre a implantação.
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
              <strong className="text-white">2.</strong> Diga seu nome, o nome do comércio e o bairro.
            </li>
            <li className="rounded-xl border border-white/10 bg-white/[0.04] px-5 py-4">
              <strong className="text-white">3.</strong> A gente responde por lá e combina os próximos passos.
            </li>
          </ol>
          <p className="mt-10 text-sm text-zinc-400">
            Quer rever a oferta?{" "}
            <Link to="/vendas" className="font-semibold text-emerald-300 underline">
              Voltar para a página de vendas
            </Link>
          </p>
        </div>
      </section>
    </Shell>
  );
}
