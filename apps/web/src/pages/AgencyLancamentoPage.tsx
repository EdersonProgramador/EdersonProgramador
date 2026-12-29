import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Check,
  Compass,
  Fingerprint,
  Gem,
  LayoutTemplate,
  Megaphone,
  MessagesSquare,
  Package,
  Rocket,
  Route,
  ScrollText,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Target,
  X,
  type LucideIcon
} from "lucide-react";
import { submitLeadCapture } from "../lib/submit-lead-capture";
import "./agency-lancamento.css";

const WHATSAPP_URL =
  "https://wa.me/5591984533302?text=" +
  encodeURIComponent(
    "Olá, Ederson! Quero fazer a conta de margem do meu produto e conhecer o Lançamento Ponta a Ponta."
  );

type Deliverable = {
  icon: LucideIcon;
  title: string;
  benefit: string;
  accent: string;
  accent2: string;
};

const DELIVERABLES: Deliverable[] = [
  {
    icon: SearchCheck,
    title: "Entender seu produto e público",
    benefit:
      "Diagnóstico de concorrentes, dores e objeções — e a conta que quase ninguém faz antes de anunciar: margem e custo máximo por venda. Você sabe até onde pode pagar por um cliente sem sair no prejuízo.",
    accent: "#2563eb",
    accent2: "#0891b2"
  },
  {
    icon: Compass,
    title: "Criar a estratégia",
    benefit:
      "Canal certo, funil desenhado, metas de teste e plano de 30 dias. Nada de postar no escuro torcendo para o algoritmo ajudar.",
    accent: "#7c3aed",
    accent2: "#c026d3"
  },
  {
    icon: Route,
    title: "Traçar a entrada no mercado",
    benefit:
      "Ordem de lançamento, calendário e critério claro para matar o que não funciona e escalar o que funciona — decidido antes, não no desespero.",
    accent: "#db2777",
    accent2: "#f59e0b"
  },
  {
    icon: Fingerprint,
    title: "Criar seu posicionamento",
    benefit:
      "Frase que o cliente entende em segundos, promessa central, tom de voz e ângulos de venda. Quem não se posiciona, vira só mais um no feed.",
    accent: "#0891b2",
    accent2: "#059669"
  },
  {
    icon: Gem,
    title: "Criar seus diferenciais",
    benefit:
      "Diferenciais reais, com prova, transformados em argumento de página e de anúncio. É o que faz o cliente escolher você — e não o mais barato.",
    accent: "#d97706",
    accent2: "#dc2626"
  },
  {
    icon: LayoutTemplate,
    title: "Fazer suas páginas de vendas",
    benefit:
      "Página publicada, rápida no celular, com medição instalada e testada como cliente antes de ir ao ar. Anúncio sem página que converte é dinheiro jogado fora.",
    accent: "#2563eb",
    accent2: "#7c3aed"
  },
  {
    icon: Package,
    title: "Desenhar a oferta",
    benefit:
      "Preço, bônus que fazem sentido e condições claras. Oferta bem desenhada vende o mesmo produto por mais — sem precisar baixar preço.",
    accent: "#059669",
    accent2: "#0891b2"
  },
  {
    icon: ScrollText,
    title: "Fazer seus scripts",
    benefit:
      "Textos de anúncio, roteiro de vídeo curto, mensagens de WhatsApp e respostas prontas para as objeções que travam a venda.",
    accent: "#c026d3",
    accent2: "#db2777"
  },
  {
    icon: BarChart3,
    title: "Gerir todo o seu tráfego",
    benefit:
      "Campanhas montadas com tracking validado antes de gastar um real, otimização semanal e relatório que você entende: quanto entrou, quanto custou, o que muda.",
    accent: "#dc2626",
    accent2: "#f59e0b"
  }
];

const PAINS = [
  {
    title: "Você posta, mas ninguém compra",
    text: "Conteúdo sem estratégia vira entretenimento gratuito. Curtida não paga boleto — e você já percebeu isso."
  },
  {
    title: "Já impulsionou e o dinheiro sumiu",
    text: "Anúncio sem página de vendas, sem medição e sem oferta clara só compra clique. O problema raramente é o anúncio: é tudo o que vem depois dele."
  },
  {
    title: "Sua oferta é difícil de explicar",
    text: "Se o cliente precisa pensar para entender o que você vende e por que vale o preço, ele desiste. Oferta confusa não vende nem com tráfego bom."
  }
];

const WEEKS = [
  ["Semana 1", "Imersão + estratégia", "Diagnóstico do produto e do público, conta de margem, estratégia e plano de entrada no mercado."],
  ["Semana 2", "Posicionamento + oferta", "Posicionamento, diferenciais com prova e a oferta desenhada para vender sem desconto."],
  ["Semana 3", "Página + scripts", "Página de vendas publicada e medida, scripts de anúncio, vídeo e WhatsApp prontos."],
  ["Semana 4", "Tráfego + teste", "Campanhas no ar com tracking validado, primeiro teste rodando e relatório com número real."],
  ["Mês 2+", "Gestão contínua", "Otimização semanal, novos testes, relatório claro e call quinzenal para decidir o próximo passo."]
];

const FAQ = [
  [
    "Você garante que vai vender?",
    "Não — e desconfie de quem garante. O que eu garanto são os 9 entregáveis no prazo, medição validada antes de gastar e relatório honesto do que funcionou e do que não funcionou. Venda depende de produto, preço, mercado e verba; meu trabalho é tirar o achismo dessa conta."
  ],
  [
    "Quanto preciso de verba de anúncio?",
    "A verba de mídia é separada do meu fee, fica na sua conta e é paga direto à Meta ou ao Google. O valor mínimo do seu caso sai da conta de margem que fazemos na conversa inicial, antes de qualquer proposta. Nenhuma campanha sobe e nenhuma verba aumenta sem você aprovar antes."
  ],
  [
    "Preciso ter o produto pronto?",
    "Pronto ou quase pronto. Se ainda é só uma ideia, o Lançamento não é o próximo passo — e eu te falo isso na conversa, sem te vender o serviço. Se a conta de margem não fechar, também te falo antes."
  ],
  [
    "Em quanto tempo fica pronto?",
    "A implantação leva 4 semanas: estratégia na primeira, posicionamento e oferta na segunda, página e scripts na terceira, tráfego e primeiro teste na quarta. Depois, a gestão contínua otimiza semana a semana."
  ],
  [
    "E se você atrasar a entrega?",
    "Garantia de entrega: se eu não entregar qualquer um dos 9 itens no prazo combinado por culpa minha, você não paga a parcela correspondente até eu entregar. Resultado de venda, esse não é garantido por ninguém sério."
  ],
  [
    "De quem são as contas e os dados?",
    "Suas, desde o dia 1: contas de anúncio, página, scripts e dados ficam no seu nome. Se um dia sair, leva tudo com você."
  ],
  [
    "O que depende de mim?",
    "Aprovar posicionamento, oferta e criativos em até 48h por rodada e liberar os acessos necessários. O resto — estratégia, página, scripts e tráfego — é comigo."
  ]
];

export function AgencyLancamentoPage() {
  const rootRef = useRef<HTMLElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Lançamento Ponta a Ponta — Ederson Almeida";
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previous = meta?.content;
    if (meta) {
      meta.content =
        "Estratégia, posicionamento, página de vendas, oferta, scripts e gestão de tráfego em 4 semanas. Preço de fundador para os 3 primeiros: R$ 3.497 + R$ 1.997/mês. Sem garantia de faturamento.";
    }
    return () => {
      if (meta && previous !== undefined) meta.content = previous;
    };
  }, []);

  /* Reveal suave ao rolar, mesmo padrão da página de links. */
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

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Informe seu nome.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return setError("Informe um e-mail válido.");
    if (phone.replace(/\D/g, "").length < 10)
      return setError("Informe seu WhatsApp com DDD.");
    if (!consent) return setError("É preciso autorizar o contato para continuar.");
    setSubmitting(true);
    try {
      await submitLeadCapture({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        campaign: "lancamento-ponta-a-ponta",
        consentLgpd: true
      });
      setDone(true);
    } catch {
      setError(
        "Não conseguimos registrar seus dados agora. Chame direto no WhatsApp (91) 98453-3302."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="lanc" ref={rootRef}>
      <div className="wrap">
        <header className="hero reveal in">
          <p className="hero-badge">
            <Sparkles size={15} aria-hidden /> Preço de fundador — só para os 3 primeiros
          </p>
          <p className="eyebrow">
            <Rocket size={15} aria-hidden /> Lançamento Ponta a Ponta
          </p>
          <h1>
            Seu produto é bom.
            <br />
            <span className="grad">O mercado é que ainda não sabe.</span>
          </h1>
          <p className="lead">
            Em 4 semanas, eu monto tudo o que falta entre o seu produto e a
            primeira venda organizada: estratégia, posicionamento, oferta,
            página de vendas, scripts e tráfego gerido. Um serviço só, um
            responsável só — sem você virar refém de cinco fornecedores que
            não se falam.
          </p>
          <div className="hero-ctas">
            <a className="cta primary" href="#captura">
              Fazer a conta de margem sem custo <ArrowRight size={18} aria-hidden />
            </a>
            <a className="cta ghost" href={WHATSAPP_URL} target="_blank" rel="noreferrer">
              <MessagesSquare size={18} aria-hidden /> WhatsApp (91) 98453-3302
            </a>
          </div>
          <div className="chips" aria-label="Resumo do serviço">
            <span className="chip"><Target size={14} aria-hidden /> 9 entregáveis</span>
            <span className="chip"><Rocket size={14} aria-hidden /> Implantação em 4 semanas</span>
            <span className="chip"><ShieldCheck size={14} aria-hidden /> Contas e dados são seus</span>
          </div>
          <p className="honest">
            <ShieldCheck size={17} aria-hidden /> Sem promessa de faturamento:
            quem promete venda garantida está mentindo. O que eu garanto é
            estrutura profissional, teste organizado e relatório claro.
          </p>
        </header>

        <section className="section" aria-label="O problema">
          <p className="eyebrow reveal">O problema</p>
          <h2 className="reveal">Produto parado não é falta de qualidade. É falta de estrutura.</h2>
          <p className="sub reveal">
            Se você se reconhece em alguma destas situações, o gargalo não é o
            seu produto — é o caminho entre ele e o cliente.
          </p>
          <div className="pain-grid">
            {PAINS.map((pain, i) => (
              <article
                key={pain.title}
                className="pain reveal"
                style={{ "--d": `${i * 90}ms` } as CSSProperties}
              >
                <span className="pain-icon"><Megaphone size={20} aria-hidden /></span>
                <h3>{pain.title}</h3>
                <p>{pain.text}</p>
              </article>
            ))}
          </div>
          <p className="bridge reveal">
            O <strong>Lançamento Ponta a Ponta</strong> existe para fechar
            exatamente esse caminho — do diagnóstico ao anúncio rodando, com
            medição em cada etapa.
          </p>
        </section>

        <section className="section" aria-label="Método em 4 semanas">
          <p className="eyebrow reveal">O método</p>
          <h2 className="reveal">Quatro semanas. Ponta a ponta.</h2>
          <p className="sub reveal">
            Nada de “vamos postando e vendo”. Cada semana entrega uma peça, e
            a seguinte só começa com a anterior aprovada por você.
          </p>
          <div className="weeks">
            {WEEKS.map(([when, phase, desc], i) => (
              <div
                key={when}
                className="week reveal"
                style={{ "--d": `${i * 70}ms` } as CSSProperties}
              >
                <span className="when">{when}</span>
                <div>
                  <h3>{phase}</h3>
                  <p>{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="section" aria-label="Os 9 entregáveis">
          <p className="eyebrow reveal">O que você recebe</p>
          <h2 className="reveal">Os 9 entregáveis</h2>
          <p className="sub reveal">
            Ao final da implantação, seu produto tem posicionamento claro,
            oferta desenhada, página publicada, scripts prontos e campanhas no
            ar com medição validada — para você descobrir, com número real,
            quanto custa vender o seu produto.
          </p>
          <ol className="grid">
            {DELIVERABLES.map((item, i) => (
              <li
                key={item.title}
                className="card reveal"
                style={
                  {
                    "--acc": item.accent,
                    "--acc2": item.accent2,
                    "--d": `${(i % 3) * 90}ms`
                  } as CSSProperties
                }
              >
                <div className="card-top">
                  <span className="icon-chip">
                    <item.icon size={24} aria-hidden />
                  </span>
                  <span className="num">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.benefit}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section" aria-label="Para quem é">
          <p className="eyebrow reveal">Antes de continuar</p>
          <h2 className="reveal">Isso é para você?</h2>
          <div className="fit">
            <div className="fit-card yes reveal">
              <h3><Check size={19} aria-hidden /> Para quem é</h3>
              <ul>
                <li>Tem produto, digital ou físico, pronto ou quase pronto.</li>
                <li>Tem margem para anunciar e verba de mídia separada do fee.</li>
                <li>Quer estrutura profissional e número real, não achismo.</li>
                <li>Topa aprovar as etapas em até 48h por rodada.</li>
              </ul>
              <p>Se a conta de margem não fechar, eu te falo antes de vender o serviço.</p>
            </div>
            <div className="fit-card no reveal" style={{ "--d": "90ms" } as CSSProperties}>
              <h3><X size={19} aria-hidden /> Para quem não é</h3>
              <ul>
                <li>Quer garantia de faturamento ou venda prometida.</li>
                <li>Ainda não tem produto — só uma ideia.</li>
                <li>Quer que a verba de anúncio saia do fee.</li>
                <li>Procura “post bonitinho” sem estratégia por trás.</li>
              </ul>
              <p>Sem julgamento: só não é o momento certo para este serviço.</p>
            </div>
          </div>
        </section>

        <section className="section" aria-label="Investimento">
          <p className="eyebrow reveal">Investimento</p>
          <h2 className="reveal">Preço de fundador para os 3 primeiros</h2>
          <p className="sub reveal">
            Estou abrindo as primeiras implantações com condição especial em
            troca de depoimento e permissão de usar os números de forma
            anonimizada. Quando fechar os 3, volta ao preço cheio.
          </p>
          <div className="offer reveal">
            <p className="offer-badge">
              <BadgeCheck size={16} aria-hidden /> Fundador — 3 primeiros clientes
            </p>
            <div className="offer-cols">
              <div className="offer-col">
                <h3>Implantação · 4 semanas</h3>
                <p className="was">De <s>R$ 4.997</s></p>
                <p className="now">R$ 3.497</p>
                <p className="offer-note">
                  Os 9 entregáveis completos. 50% na assinatura, 50% na página
                  publicada. Inclui a gestão do primeiro mês de teste.
                </p>
              </div>
              <div className="offer-plus" aria-hidden>+</div>
              <div className="offer-col">
                <h3>Gestão contínua</h3>
                <p className="was">De <s>R$ 2.497/mês</s></p>
                <p className="now">R$ 1.997<span>/mês</span></p>
                <p className="offer-note">
                  Otimização semanal, novos criativos em texto, relatório
                  semanal e call quinzenal. Mínimo de 3 meses.
                </p>
              </div>
            </div>
            <a className="cta primary offer-cta" href="#captura">
              Quero uma das vagas de fundador <ArrowRight size={18} aria-hidden />
            </a>
            <ul className="notes">
              <li>
                <Check size={16} aria-hidden /> Verba de mídia é sempre sua,
                separada do fee, paga direto à Meta ou ao Google na sua conta.
                Nenhuma campanha sobe e nenhuma verba aumenta sem você aprovar antes.
              </li>
              <li>
                <Check size={16} aria-hidden /> Garantia de entrega: se eu não
                entregar qualquer um dos 9 itens no prazo combinado por culpa
                minha, você não paga a parcela correspondente até entregar.
                Resultado de venda não é garantido.
              </li>
            </ul>
          </div>
        </section>

        <section className="section" aria-label="Quem faz">
          <p className="eyebrow reveal">Quem faz</p>
          <h2 className="reveal">Você fala com quem executa</h2>
          <p className="sub reveal">
            Ederson Almeida, de Ananindeua/PA, autor de{" "}
            <em>IA no Balcão — como um pequeno comércio vende mais com IA</em>.
            A execução usa agentes de IA na pesquisa e nas variações; a
            decisão e a relação com o cliente são dele, sem intermediário.
            Suas contas, página, scripts e dados são seus desde o dia 1 — se
            sair, leva tudo.
          </p>
        </section>

        <section className="section" aria-label="Perguntas frequentes">
          <p className="eyebrow reveal">Objeções respondidas</p>
          <h2 className="reveal">Perguntas frequentes</h2>
          <div className="faq">
            {FAQ.map(([q, a], i) => (
              <details
                key={q}
                className="reveal"
                style={{ "--d": `${i * 50}ms` } as CSSProperties}
              >
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="captura" className="capture reveal" aria-label="Conversa de 15 minutos">
          <p className="eyebrow">Próximo passo</p>
          <h2>Conversa de 15 minutos, sem custo</h2>
          <p className="sub">
            Antes de qualquer proposta, fazemos a conta de margem do seu
            produto: quanto ele pode custar por venda sem sair no prejuízo. Se
            a conta não fechar, eu te falo na hora — e você não gasta nada.
            Deixe seus dados ou chame direto no WhatsApp{" "}
            <a href={WHATSAPP_URL} target="_blank" rel="noreferrer">(91) 98453-3302</a>.
          </p>
          {done ? (
            <p className="done" role="status">
              <BadgeCheck size={20} aria-hidden /> Dados recebidos. Te chamo no
              WhatsApp para marcar a conversa. Se preferir, já chama você:{" "}
              <a href={WHATSAPP_URL} target="_blank" rel="noreferrer">(91) 98453-3302</a>.
            </p>
          ) : (
            <form onSubmit={onSubmit} noValidate>
              <label className="field">
                <span>Nome</span>
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Seu nome" />
              </label>
              <label className="field">
                <span>E-mail</span>
                <input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="voce@empresa.com.br" />
              </label>
              <label className="field">
                <span>WhatsApp com DDD</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" placeholder="(91) 90000-0000" />
              </label>
              <label className="consent">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>Autorizo o contato sobre o Lançamento Ponta a Ponta, conforme a <a href="/privacidade">política de privacidade</a>.</span>
              </label>
              {error ? <p className="error" role="alert">{error}</p> : null}
              <button type="submit" className="cta primary submit" disabled={submitting}>
                {submitting ? "Enviando…" : "Quero a conversa de 15 minutos"}
                <ArrowRight size={18} aria-hidden />
              </button>
              <p className="fineprint">
                Sem spam e sem compromisso: a conversa é para fazer a conta,
                não para te empurrar contrato.
              </p>
            </form>
          )}
        </section>

        <footer className="foot">
          <p>
            Ederson Almeida · Agência de IA ·{" "}
            <Link to="/links">todos os produtos</Link> ·{" "}
            <a href="/privacidade">privacidade</a>
          </p>
          <p className="foot-note">
            Sem promessa de faturamento. Resultados dependem de produto,
            preço, mercado e verba de mídia.
          </p>
        </footer>
      </div>
    </main>
  );
}
