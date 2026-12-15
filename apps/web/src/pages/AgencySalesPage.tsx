import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import "./agency-sales.css";

/**
 * Página de vendas do pacote de agentes em arquivos.
 * Layout/estrutura remodelados a partir de referência de mercado;
 * textos, marca e oferta são próprios. Sem depoimentos nem resultados
 * inventados: perfis e cenários são aplicações honestas do produto.
 *
 * VSL: quando o vídeo estiver pronto, preencher VSL_EMBED_URL com a URL
 * de embed (ex.: https://www.youtube-nocookie.com/embed/VIDEO_ID).
 * A CSP já permite youtube-nocookie/youtube em frame-src. Sem autoplay.
 */
const VSL_EMBED_URL: string | null = null;

function usePageMeta(title: string, description: string) {
  useEffect(() => {
    document.title = title;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", description);
  }, [title, description]);
}

function Cta({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <Link to="/comprar" className={`cta${wide ? " wide" : ""}`}>
      {children}
    </Link>
  );
}

function Trust() {
  return (
    <ul className="trust">
      <li><span className="ck">✓</span> Arquivos prontos para instalar</li>
      <li><span className="ck">✓</span> Entrega pela Academia após aprovação</li>
      <li><span className="ck">✓</span> Você aprova tudo</li>
      <li><span className="ck">✓</span> Bônus: Guia 50 Claude Skills</li>
    </ul>
  );
}

function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Ederson Almeida — agentes de IA">
      <span className="mark">E</span>
      <span className="name">Ederson Almeida</span>
      <span className="sub">Agentes de IA</span>
    </Link>
  );
}

function MockChat({ ask, answer }: { ask: string; answer: string }) {
  return (
    <div className="mock">
      <div className="bar"><i /><i /><i /></div>
      <div className="bubble me">{ask}</div>
      <div className="bubble ai">{answer}</div>
    </div>
  );
}

const PROFILES = [
  {
    tag: "Dono de comércio",
    title: "A vitrine anda sem você parar o balcão",
    text: "Peça a pesquisa dos concorrentes do bairro, os textos das ofertas e o roteiro dos próximos posts. Os agentes preparam; você confere e aprova entre um atendimento e outro."
  },
  {
    tag: "Prestador de serviço",
    title: "Proposta, página e anúncio na mesma conversa",
    text: "Descreva o serviço uma vez. O time escreve a página de apresentação, monta a oferta e planeja a campanha para você revisar antes de qualquer publicação."
  },
  {
    tag: "Afiliado e criador",
    title: "Conteúdo em série, sem começar do zero",
    text: "Os agentes pesquisam o que está em alta no seu nicho, escrevem roteiros e legendas e organizam o calendário. Você grava ou publica o que aprovou."
  },
  {
    tag: "Quem está começando",
    title: "Estrutura pronta antes da primeira venda",
    text: "Mesmo sem produto definido, você usa os times para pesquisar mercado, desenhar a oferta e montar a primeira página — sem contratar ninguém para isso."
  }
];

const DELIVERABLES = [
  {
    title: "O anúncio planejado",
    text: "O time de mídia monta público, ângulo, texto e criativo da campanha. Você lê, ajusta o orçamento e aprova antes de subir qualquer coisa.",
    mock: (
      <div className="mock">
        <div className="bar"><i /><i /><i /></div>
        <div className="adbox">
          <div className="thumb" />
          <div className="skl g" style={{ width: "72%" }} />
          <div className="skl" style={{ width: "92%" }} />
          <div className="skl" style={{ width: "58%" }} />
        </div>
      </div>
    )
  },
  {
    title: "O conteúdo escrito",
    text: "Roteiro de vídeo, legenda, carrossel e e-mail saem do time de copy na sua voz. Você pede o tema e recebe o material pronto para revisar.",
    mock: <MockChat ask="Roteiro de 30s sobre o produto novo" answer="Pronto: gancho, demonstração e chamada final. Quer a versão para Stories também?" />
  },
  {
    title: "A página montada",
    text: "O time de criação e o de tecnologia estruturam a página de vendas a partir da sua oferta: seções, textos e caminho até o botão de compra ou contato.",
    mock: (
      <div className="mock">
        <div className="bar"><i /><i /><i /></div>
        <div className="skl g" style={{ width: "64%", height: 16 }} />
        <div className="skl" style={{ width: "88%" }} />
        <div className="skl" style={{ width: "76%" }} />
        <div className="chiprow" style={{ marginTop: 16 }}>
          <span className="chip">OFERTA</span>
          <span className="chip">FAQ</span>
          <span className="chip">BOTÃO</span>
        </div>
      </div>
    )
  },
  {
    title: "A oferta desenhada",
    text: "Sem produto ainda? O time de pesquisa levanta o mercado e o de copy desenha promessa, mecanismo e respostas às objeções mais comuns.",
    mock: (
      <div className="mock">
        <div className="bar"><i /><i /><i /></div>
        <div className="chart">
          <i style={{ height: "34%" }} /><i style={{ height: "52%" }} />
          <i style={{ height: "44%" }} /><i className="hot" style={{ height: "82%" }} />
          <i style={{ height: "63%" }} /><i className="hot" style={{ height: "100%" }} />
        </div>
      </div>
    )
  }
];

const PAINS = [
  {
    icon: "◷",
    title: "Você depende de gente",
    items: [
      "Cada tarefa espera um especialista diferente",
      "O retorno vem no ritmo de quem foi contratado",
      "A conta dos serviços chega todo mês, entregando ou não"
    ]
  },
  {
    icon: "✎",
    title: "Você tentou aprender tudo",
    items: [
      "Curso de copy, curso de anúncio, curso de automação",
      "Um pouco de cada assunto, nada saindo por inteiro",
      "Horas de aula antes da primeira peça pronta"
    ]
  },
  {
    icon: "◎",
    title: "Você usa IA solta",
    items: [
      "Uma conversa genérica para cada tarefa, sem método",
      "Explicar contexto, tom e objetivo toda vez, do zero",
      "Quem junta as peças e confere tudo continua sendo você"
    ]
  }
];

const FUNCTIONS = [
  {
    n: "FUNÇÃO 01",
    title: "Quem pesquisa e escreve",
    text: "Alguém que levante mercado, concorrentes e público, desenhe a oferta e escreva página, anúncio, e-mail e conteúdo — na sua voz, não num texto genérico."
  },
  {
    n: "FUNÇÃO 02",
    title: "Quem cria as peças",
    text: "Alguém que transforme o texto aprovado em página montada, roteiro pronto, arte descrita e campanha estruturada, sem fila de espera por ajuste."
  },
  {
    n: "FUNÇÃO 03",
    title: "Quem anuncia e mede",
    text: "Alguém que planeje a campanha, organize os números e aponte o próximo ajuste com base no que aconteceu, não em achismo."
  }
];

const SCENES = [
  { cls: "a", tag: "Comércio local", title: "Ofertas da semana sem travar a loja", text: "Pesquisa do bairro, textos das promoções e roteiros de post preparados pelos agentes para você aprovar." },
  { cls: "b", tag: "Serviços", title: "Da indicação à página de captação", text: "Oferta desenhada, página estruturada e mensagens de atendimento escritas a partir de uma conversa." },
  { cls: "c", tag: "Conteúdo", title: "Calendário cheio, ideia nunca em branco", text: "Temas pesquisados, roteiros e legendas em série, organizados por semana para você só gravar e publicar." },
  { cls: "d", tag: "Afiliados", title: "Produto novo, campanha desenhada", text: "Ângulos de anúncio, textos e criativos planejados pelo time de mídia antes de você gastar o primeiro real." },
  { cls: "e", tag: "Tecnologia", title: "Automação explicada passo a passo", text: "Páginas, integrações e fluxos de atendimento montados com instruções claras, sem você virar programador." },
  { cls: "f", tag: "Dados", title: "Número lido, decisão tomada", text: "Resultados organizados e o próximo ajuste apontado: o que repetir, o que pausar e o que testar." }
];

const TEAMS = [
  {
    name: "Time de pesquisa",
    img: "/images/agentes/agente-pesquisa.webp",
    color: "#22d3ee",
    alt: "Bonequinho do agente de pesquisa com lupa",
    headline: "Você diz o mercado. Eles trazem o mapa.",
    items: [
      "Pesquisa concorrentes, público e preços praticados",
      "Levanta o que está em alta no seu nicho e na sua região",
      "Resume referências de anúncios e conteúdos que funcionam",
      "Entrega o resumo pronto para você decidir o rumo"
    ],
    value: "o trabalho de um pesquisador de mercado, dentro da conversa",
    ask: "Pesquise meus concorrentes aqui no bairro",
    answer: "Mapa pronto: 6 concorrentes, preços, pontos fracos e 3 brechas para a sua oferta."
  },
  {
    name: "Time de copy",
    img: "/images/agentes/agente-copy.webp",
    color: "#a78bfa",
    alt: "Bonequinho do agente de copy com caneta gigante",
    headline: "Você conta a ideia. Eles escrevem.",
    items: [
      "Desenha a oferta: promessa, mecanismo e objeções respondidas",
      "Escreve página, anúncio, e-mail e mensagens de atendimento",
      "Produz roteiros, legendas e textos de conteúdo na sua voz",
      "Reaproveita o que você já aprovou, sem recomeçar do zero"
    ],
    value: "o trabalho de um copywriter dedicado ao seu negócio",
    ask: "Escreva a página da minha oferta nova",
    answer: "Estrutura pronta: promessa, prova do método, FAQ e chamada final. Revisa comigo?"
  },
  {
    name: "Time de criação",
    img: "/images/agentes/agente-criacao.webp",
    color: "#f472b6",
    alt: "Bonequinho do agente de criação com câmera",
    headline: "Você aprova o texto. Eles fazem a peça.",
    items: [
      "Monta a estrutura da página sobre um modelo profissional",
      "Descreve artes, criativos e roteiros de vídeo completos",
      "Organiza campanhas inteiras a partir de um único pedido",
      "Ajusta a peça na conversa, sem fila de espera"
    ],
    value: "o trabalho de designer e editor, sem depender de agenda",
    ask: "Monte o criativo da campanha de sábado",
    answer: "Três versões prontas: arte descrita, texto e formato para feed e Stories."
  },
  {
    name: "Time de mídia",
    img: "/images/agentes/agente-midia.webp",
    color: "#fb923c",
    alt: "Bonequinho do agente de mídia com megafone",
    headline: "Você dá o ok. Eles preparam o ar.",
    items: [
      "Planeja campanha, público, orçamento e testes",
      "Escreve os anúncios e organiza os criativos",
      "Agenda o conteúdo e mantém o calendário andando",
      "Nada é publicado ou gasto sem a sua aprovação"
    ],
    value: "o trabalho de gestor de tráfego e social media, com você no comando",
    ask: "Planeje um teste de anúncio com pouco orçamento",
    answer: "Plano pronto: público, 2 ângulos e critério para pausar ou escalar. Aprova?"
  },
  {
    name: "Time de tecnologia",
    img: "/images/agentes/agente-tecnologia.webp",
    color: "#34d399",
    alt: "Bonequinho do agente de tecnologia com laptop",
    headline: "Você pede a ligação. Eles fazem funcionar.",
    items: [
      "Monta páginas, formulários e caminhos de contato",
      "Liga WhatsApp, checkout e ferramentas em fluxos claros",
      "Cria automações e painéis explicados passo a passo",
      "Indica o que vale instalar — e o que é gasto à toa"
    ],
    value: "o trabalho de um programador traduzido para linguagem simples",
    ask: "Ligue o formulário da página no meu WhatsApp",
    answer: "Fluxo desenhado e testado. Te mostro cada passo antes de ativar."
  },
  {
    name: "Time de dados",
    img: "/images/agentes/agente-dados.webp",
    color: "#fbbf24",
    alt: "Bonequinho do agente de dados com gráficos",
    headline: "Você pergunta. Eles mostram o que funcionou.",
    items: [
      "Organiza números de campanha, conteúdo e vendas",
      "Aponta qual peça e qual canal trouxeram retorno",
      "Confere cada entrega antes de você usar",
      "Sugere o próximo teste com base no histórico"
    ],
    value: "o trabalho de um analista olhando seus números toda semana",
    ask: "O que funcionou melhor este mês?",
    answer: "Resumo pronto: melhor canal, peça vencedora e o ajuste que eu faria agora."
  }
];

const EXTRAS = [
  { icon: "🎁", title: "Bônus: Guia 50 Claude Skills", text: "As 50 skills que valem a pena instalar, organizadas por categoria, com o kit inicial de 7 para quem está começando e como combinar cada skill com os times de agentes. Liberado na Academia junto com o pacote." },
  { icon: "▦", title: "Guia de instalação", text: "Passo a passo para configurar os arquivos no Claude, no Cursor, no Muse e no OpenBot, sem conhecimento técnico prévio." },
  { icon: "✦", title: "Método de conversa", text: "Como pedir, revisar e aprovar cada entrega para os agentes trabalharem com o contexto do seu negócio, não no genérico." },
  { icon: "◎", title: "Organização dos times", text: "Cada agente com função, limites e ordem de trabalho definidos: você sabe quem chamar para cada tipo de tarefa." },
  { icon: "➤", title: "Roteiros de partida", text: "Primeiros pedidos prontos para a primeira semana: pesquisa, oferta, página e conteúdo saindo do papel em sequência." },
  { icon: "⚙", title: "Atualizações do pacote", text: "Melhorias nos arquivos e nos times são comunicadas no grupo, para o seu pacote não ficar parado no tempo." },
  { icon: "✎", title: "Suporte no grupo", text: "Travou na instalação ou num pedido? Pergunte no grupo do WhatsApp e destrave sem ficar sozinho com o problema." }
];

const COMPARISON: Array<[string, string, string, string, string]> = [
  ["Quem executa", "O time contratado", "Você, depois de estudar", "Você, juntando as peças", "Os agentes; você aprova"],
  ["Tempo até a primeira peça", "Semanas, com fila", "Meses de curso", "Horas em cada ferramenta", "Minutos de conversa"],
  ["Pesquisa o seu mercado", "Às vezes", "Não", "Não", "Sim, o time de pesquisa"],
  ["Prepara a campanha", "Sim, no ritmo deles", "Não", "Não", "Sim, com sua aprovação"],
  ["Lembra do que você aprovou", "Depende de quem atende", "Não", "Não", "Sim, no método do pacote"],
  ["O que fica com você", "Enquanto você paga", "O certificado", "Arquivos soltos", "Os agentes instalados"]
];

const FAQ = [
  { q: "O que exatamente eu recebo?", a: "Um pacote de arquivos de agentes e instruções, organizado em seis times — pesquisa, copy, criação, mídia, tecnologia e dados — com guia de instalação para Claude, Cursor, Muse e OpenBot. De bônus de lançamento, o Guia 50 Claude Skills em PDF, liberado na Academia junto com o pacote. Você instala, conversa e aprova; os agentes executam." },
  { q: "Quem faz o trabalho: você ou os agentes?", a: "Os agentes. Eu sou o criador do pacote: organizei os times, as instruções e o método. Depois de instalar, quem pesquisa, escreve, cria, planeja mídia, monta tecnologia e lê os dados são os agentes, na sua conversa." },
  { q: "Preciso saber programar?", a: "Não para usar. A instalação é guiada passo a passo e o uso é por conversa: você pede em linguagem simples, o agente entrega, você aprova ou pede ajuste." },
  { q: "Funciona em quais plataformas?", a: "O pacote traz arquivos de configuração para Claude, Cursor, Muse e OpenBot, com o caminho de instalação de cada uma. Não prometemos compatibilidade além desses arquivos de configuração." },
  { q: "Preciso pagar alguma plataforma além do pacote?", a: "Você usa a plataforma que já tem ou escolher assinar — Claude, Cursor, Muse ou OpenBot têm planos próprios, contratados direto com cada empresa. O pacote é o conjunto de agentes que roda dentro dela." },
  { q: "Qual é o preço e como compro?", a: "R$ 397 no Pix ou no cartão em até 12x, no checkout transparente do site, sem redirecionar: você preenche seus dados e paga na própria página. Com o pagamento aprovado, o produto é liberado na Academia, na conta do e-mail que você usou na compra — é com esse e-mail que você entra e baixa o pacote e o guia bônus. Se preferir conhecer antes, o grupo do WhatsApp continua aberto, sem compromisso." },
  { q: "Preciso aparecer em vídeo ou foto?", a: "Não. Os agentes escrevem roteiros e descrevem peças com ou sem você na câmera. A decisão de aparecer é sua, não uma exigência do método." },
  { q: "Serve para o meu tipo de negócio?", a: "O pacote foi desenhado para quem vende produto, serviço ou conteúdo e precisa executar marketing sem montar equipe: comércio local, prestador de serviço, afiliado, criador e quem está começando. A pesquisa inicial adapta os times ao seu mercado." },
  { q: "Os agentes garantem vendas ou resultados?", a: "Não, e desconfie de quem garante. Os agentes executam pesquisa, copy, criação, mídia, tecnologia e dados com método e velocidade. Resultado também depende da sua oferta, do seu mercado e das suas decisões de aprovação." },
  { q: "E se eu travar na instalação?", a: "O guia é passo a passo e o grupo do WhatsApp existe para destravar: você pergunta, mostra onde parou e recebe a orientação para concluir a configuração." }
];

function Manifesto() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll("p"));
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle("on", e.isIntersecting)),
      { threshold: 0.55 }
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return (
    <div className="manifesto" ref={ref}>
      <p>Para tirar uma ideia do papel, o caminho comum cobra caro dos dois lados: <strong>contratar e esperar</strong>, ou <strong>aprender tudo e fazer sozinho</strong>.</p>
      <p>E quem tenta a IA solta descobre rápido: uma ferramenta escreve, outra desenha, outra anuncia — <strong>e quem junta tudo continua sendo você</strong>.</p>
      <p>É esse meio do caminho que trava. A resposta não é mais uma ferramenta: é <span className="grad">um time inteiro de agentes</span>, instalado na plataforma que você já usa.</p>
      <p>Você conversa. Os agentes pesquisam, escrevem, criam, planejam e medem. <strong>Você só aprova.</strong></p>
    </div>
  );
}

function useReveal() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll(".sp .reveal"));
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
      { threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

export function AgencySalesPage() {
  useReveal();
  usePageMeta(
    "Agentes de IA em arquivos — Claude, Cursor, Muse e OpenBot | Ederson Almeida",
    "Instale um time de agentes de IA por R$ 397 no Pix ou cartão em até 12x, com o bônus Guia 50 Claude Skills: checkout transparente no site e entrega pela Academia. Você instala, conversa e aprova."
  );
  return (
    <div className="sp">
      {/* 1 — Hero */}
      <section className="dark grid-tex glow hero">
        <img className="bg-img" src="/images/agentes/hero-sala-de-comando.webp" alt="" aria-hidden loading="eager" />
        <div className="wrap" style={{ position: "relative", zIndex: 1 }}>
          <Logo />
          <h1>
            Da sua ideia ao trabalho pronto,
            <br />
            <span className="grad">sem ninguém no meio.</span>
          </h1>
          <p className="sub">
            Um time de <strong>agentes de IA em arquivos</strong>, instalado no seu{" "}
            <strong>Claude, Cursor, Muse ou OpenBot</strong>. Eles pesquisam, escrevem,
            criam, planejam a campanha e leem os números.{" "}
            <span className="under">Você conversa e aprova.</span>
          </p>
          <p className="grey">
            Mesmo que você nunca tenha vendido pela internet e não saiba mexer em nada disso.
          </p>
          <div className="vsl">
            {VSL_EMBED_URL ? (
              <iframe
                src={VSL_EMBED_URL}
                title="Vídeo de apresentação do pacote de agentes"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="ph">
                <span className="play" aria-hidden>▶</span>
                <b>Veja os agentes trabalhando na prática</b>
                <span>VSL em produção</span>
              </div>
            )}
          </div>

          {/* 2 — Preço + CTA + perfis */}
          <div className="hero-cta">
            <p className="price-line">
              <span className="big grad">R$ 397</span> no Pix ou cartão em até 12x
            </p>
            <div style={{ marginTop: 26 }}>
              <Cta>Quero instalar os agentes</Cta>
            </div>
            <Trust />
          </div>
          <p className="lead" style={{ margin: "84px auto 0", maxWidth: 760, color: "#d8d5cc" }}>
            Feito para quem precisa executar marketing sem montar equipe —
            e sem virar o faz-tudo da própria empresa.
          </p>
          <div className="profiles">
            {PROFILES.map((p) => (
              <article className="profile reveal" key={p.tag}>
                <span className="tag">{p.tag}</span>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3 — Entregas */}
      <section className="light pad">
        <div className="wrap">
          <div className="head-c">
            <p className="eyebrow">O que sai da conversa</p>
            <h2 style={{ marginTop: 18 }}>
              Peça. Os agentes entregam <span className="serif grad">pronto para aprovar</span>
            </h2>
            <p className="lead">
              Nada de tela em branco: cada time entrega a peça no formato de uso,
              e você decide o que vai ao ar.
            </p>
          </div>
          <div className="deliver">
            {DELIVERABLES.map((d) => (
              <article className="dcard reveal" key={d.title}>
                <div className="mock" style={{ padding: 0 }}>{d.mock}</div>
                <div className="body">
                  <h3>{d.title}</h3>
                  <p>{d.text}</p>
                </div>
              </article>
            ))}
          </div>
          <div className="center-cta">
            <Cta>Quero esse time trabalhando</Cta>
          </div>
        </div>
      </section>

      {/* 4 — Dores */}
      <section className="light pad" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="head-c">
            <p className="eyebrow grey">Você reconhece?</p>
            <h2 style={{ marginTop: 18 }}>
              Três caminhos que <span className="serif grad">travam</span> quem quer executar
            </h2>
          </div>
          <div className="pains">
            {PAINS.map((p) => (
              <article className="pain reveal" key={p.title}>
                <span className="ico" aria-hidden>{p.icon}</span>
                <h3>{p.title}</h3>
                <ul>
                  {p.items.map((i) => <li key={i}>{i}</li>)}
                </ul>
              </article>
            ))}
          </div>
          <p className="manifesto-line">
            Contratar é esperar. Aprender é demorar. IA solta é juntar peça.
            <br />
            <span className="grad">Instalar os agentes é executar.</span>
          </p>
        </div>
      </section>

      {/* 5 — Manifesto */}
      <section className="dark grid-tex pad">
        <img className="bg-img dim" src="/images/agentes/background-manifesto.webp" alt="" aria-hidden loading="lazy" />
        <div className="wrap" style={{ position: "relative", zIndex: 1 }}>
          <Manifesto />
        </div>
      </section>

      {/* 6 — Funções + produto */}
      <section className="sheet pad">
        <div className="wrap">
          <div className="head-c">
            <p className="eyebrow">O que o seu negócio precisa</p>
            <h2 style={{ marginTop: 18 }}>
              Três funções. <span className="serif grad">Um time só.</span>
            </h2>
          </div>
          <div className="funcs">
            {FUNCTIONS.map((f) => (
              <article className="func reveal" key={f.n}>
                <p className="num">{f.n}</p>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>

          <div className="product">
            <p className="eyebrow">Apresentando</p>
            <h2 style={{ margin: "18px auto 0", maxWidth: 860 }}>
              O pacote de agentes que trabalha{" "}
              <span className="serif grad">na sua conversa</span>
            </h2>
            <p className="lead" style={{ margin: "24px auto 0", maxWidth: 760, color: "var(--mut-l)" }}>
              Arquivos prontos, times organizados e método de aprovação.
              Você instala uma vez e passa a pedir o trabalho como quem pede
              para um time sentado ao seu lado.
            </p>
            <figure className="product-img reveal">
              <img src="/images/agentes/mockup-notebook-agentes.webp" alt="Notebook com painel do time de agentes de IA trabalhando" loading="lazy" />
            </figure>
            <div className="laptop" aria-hidden>
              <div className="screen">
                <div className="inner">
                  <div className="topbar">
                    <span className="dots"><i /><i /><i /></span>
                    <span className="title">Seus agentes · conversa de trabalho</span>
                  </div>
                  <div className="cols">
                    <div className="side">
                      {TEAMS.map((t, i) => (
                        <span key={t.name} className={i === 1 ? "act" : undefined}>
                          <i />{t.name.replace("Time de ", "")}
                        </span>
                      ))}
                    </div>
                    <div className="chat">
                      <div className="bubble me">Preciso lançar a oferta nova esta semana. Por onde começamos?</div>
                      <div className="bubble ai">
                        Pesquisa já levantou concorrentes e preços. Copy desenhou a oferta e a página.
                        Mídia preparou o plano de teste. Quer revisar a página primeiro?
                      </div>
                      <div className="bubble me">Mostra a página. Se estiver boa, aprovo.</div>
                      <div className="bubble ai">
                        Página pronta para revisão, com FAQ e botão de contato.
                        Nada vai ao ar sem o seu ok.
                      </div>
                      <div className="chiprow" style={{ marginTop: 18 }}>
                        <span className="chip">PESQUISA ✓</span>
                        <span className="chip">OFERTA ✓</span>
                        <span className="chip">PÁGINA ✓</span>
                        <span className="chip">CAMPANHA AGUARDANDO OK</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="base" />
            </div>
            <div className="platforms">
              <span>Instala no <b>Claude</b></span>
              <span>Instala no <b>Cursor</b></span>
              <span>Instala no <b>Muse</b></span>
              <span>Instala no <b>OpenBot</b></span>
            </div>
          </div>
        </div>
      </section>

      {/* 7 — Cenários */}
      <section className="dark pad">
        <div className="wrap">
          <div className="head-c">
            <p className="eyebrow">Na prática</p>
            <h2 style={{ marginTop: 18 }}>
              Cenários de quem usa <span className="serif grad">todos os dias</span>
            </h2>
            <p className="lead">
              Sem depoimento inventado: são as aplicações reais do pacote,
              do comércio local a quem vende conteúdo.
            </p>
          </div>
          <div className="rail">
            {SCENES.map((s, si) => (
              <article className="scene" key={s.tag}>
                <div className={`art ${s.cls}`}>
                  <img className="scene-img" src={TEAMS[si].img} alt={TEAMS[si].alt} loading="lazy" />
                  <div className="mock">
                    <div className="bar"><i /><i /><i /></div>
                    <div className="skl g" style={{ width: "58%" }} />
                    <div className="skl" style={{ width: "86%" }} />
                    <div className="skl" style={{ width: "70%" }} />
                    <div className="chiprow" style={{ marginTop: 14 }}>
                      <span className="chip">AGENTES TRABALHANDO</span>
                    </div>
                  </div>
                </div>
                <div className="body">
                  <p className="tag">{s.tag}</p>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 8 — Seis times */}
      <section className="dark2 pad" style={{ paddingTop: 20 }}>
        <div className="wrap">
          <div className="head-c" style={{ paddingBottom: 30 }}>
            <p className="eyebrow">Dentro do pacote</p>
            <h2 style={{ marginTop: 18 }}>
              Seis times de agentes, <span className="serif grad">um comando só</span>
            </h2>
          </div>
          {TEAMS.map((t, i) => (
            <div className="team reveal" key={t.name} style={{ ["--c" as string]: t.color }}>
              <div>
                <div className="kicker">
                  <span className="n">{i + 1}</span>
                  <span>{t.name}</span>
                </div>
                <h3>{t.headline}</h3>
                <ul>
                  {t.items.map((item) => <li key={item}>{item}</li>)}
                </ul>
                <p className="value">
                  É <b>{t.value}</b> — sem contratar, sem esperar fila.
                </p>
              </div>
              <div className="iface">
                <img className="team-img" src={t.img} alt={t.alt} loading="lazy" />
                <div className="head">
                  <b>{t.name}</b>
                  <span>● trabalhando</span>
                </div>
                <div className="bubble me">{t.ask}</div>
                <div className="bubble ai">{t.answer}</div>
                <div className="skl" style={{ width: "46%", marginTop: 16 }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 9 — Extras */}
      <section className="dark pad-sm">
        <div className="wrap">
          <div className="head-c">
            <p className="eyebrow">E tudo que vem junto</p>
            <h2 style={{ marginTop: 18 }}>
              Para instalar sem travar <span className="serif grad">e usar sem medo</span>
            </h2>
          </div>
          <div className="extras">
            {EXTRAS.map((e) => (
              <article className="extra reveal" key={e.title}>
                <span className="ico" aria-hidden>{e.icon}</span>
                <h3>{e.title}</h3>
                <p>{e.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 10 — Comparação */}
      <section className="light pad">
        <div className="wrap">
          <div className="head-c">
            <p className="eyebrow grey">Comparando com honestidade</p>
            <h2 style={{ marginTop: 18 }}>
              Agência, curso, IA solta <span className="serif grad">ou os agentes?</span>
            </h2>
          </div>
          <div className="tablewrap">
            <table className="cmp">
              <thead>
                <tr>
                  <th>Critério</th>
                  <th>Agência</th>
                  <th>Curso</th>
                  <th>IA solta</th>
                  <th className="win">Pacote de agentes</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row) => (
                  <tr key={row[0]}>
                    <th>{row[0]}</th>
                    <td><span className="xx">✕</span>{row[1]}</td>
                    <td><span className="xx">✕</span>{row[2]}</td>
                    <td><span className="xx">✕</span>{row[3]}</td>
                    <td className="win"><span className="ck">✓</span>{row[4]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 11 — Oferta */}
      <section className="dark grid-tex glow pad">
        <img className="bg-img dim" src="/images/agentes/background-oferta.webp" alt="" aria-hidden loading="lazy" />
        <div className="wrap" style={{ position: "relative", zIndex: 1 }}>
          <div className="head-c">
            <p className="eyebrow">A oferta</p>
            <h2 style={{ marginTop: 18 }}>
              Tudo que você leva <span className="serif grad">num pacote só</span>
            </h2>
          </div>
          <div className="ticket">
            <div className="top">
              <h3>Pacote de Agentes de IA em Arquivos</h3>
              <ul>
                {[
                  "Os seis times completos: pesquisa, copy, criação, mídia, tecnologia e dados",
                  "Arquivos de configuração para Claude, Cursor, Muse e OpenBot",
                  "Guia de instalação passo a passo, sem precisar programar",
                  "Método de conversa para pedir, revisar e aprovar cada entrega",
                  "Roteiros de partida para a primeira semana de uso",
                  "Atualizações do pacote comunicadas no grupo",
                  "Suporte de instalação e uso no grupo do WhatsApp",
                  "🎁 Bônus de lançamento: Guia 50 Claude Skills em PDF, com o kit inicial de 7 skills"
                ].map((item) => (
                  <li key={item}><span className="ck">✓</span>{item}</li>
                ))}
              </ul>
            </div>
            <div className="perf" />
            <div className="bottom">
              <p className="from">Pacote completo por</p>
              <p className="amount">
                <span className="grad">R$ 397</span> <small>Pix ou cartão em até 12x</small>
              </p>
              <p className="cond">
                Checkout transparente no site, Pix ou cartão, sem
                redirecionar. Com o pagamento aprovado, o produto é liberado
                na Academia, na conta do e-mail da compra.
              </p>
              <Cta wide>Quero o pacote por R$ 397</Cta>
              <Trust />
            </div>
          </div>
        </div>
      </section>

      {/* 12 — Bônus de lançamento */}
      <section className="dark pad-sm" style={{ overflow: "hidden" }}>
        <div className="marquee" aria-hidden>
          <div className="track">
            {Array.from({ length: 2 }).map((_, k) => (
              <span key={k} style={{ display: "contents" }}>
                {Array.from({ length: 6 }).map((__, i) => (
                  <span key={i}>Bônus de lançamento ✦ Guia 50 Claude Skills ✦</span>
                ))}
              </span>
            ))}
          </div>
        </div>
        <div className="wrap">
          <div className="bonusmock">
            <p className="eyebrow">Bônus de lançamento</p>
            <b>🎁 Guia 50 Claude Skills, liberado na Academia junto com o pacote</b>
            <p>
              As 50 skills que valem a pena instalar, organizadas em seis
              categorias, com o kit inicial de 7 para quem está começando e
              como combinar cada skill com os times de agentes: o agente
              decide, a skill ensina o como. Sem valor fictício somando um
              total que não existe — é um guia prático, em PDF, para você
              instalar só o que resolve a sua dor.
            </p>
            <div className="chiprow" style={{ justifyContent: "center" }}>
              <span className="chip">50 SKILLS CURADAS</span>
              <span className="chip">KIT INICIAL DE 7</span>
              <span className="chip">PDF NA ACADEMIA</span>
            </div>
          </div>
        </div>
      </section>

      {/* 13 — Acesso protegido */}
      <section className="dark pad-sm" style={{ paddingTop: 20 }}>
        <div className="wrap">
          <div className="seal-panel">
            <div className="seal" aria-hidden>
              <div>
                <span>Acesso</span>
                <b>Mercado Pago</b>
                <span>sem compromisso</span>
              </div>
            </div>
            <div>
              <p className="eyebrow">Compra com clareza</p>
              <h2 style={{ marginTop: 16 }}>
                Compra direta, <span className="serif grad">entrega pela Academia</span>
              </h2>
              <p>
                O caminho é simples: preencha nome, e-mail e WhatsApp e pague
                R$ 397 no Pix ou no cartão em até 12x, sem sair do site. Com a
                aprovação, o produto fica liberado na Academia, na conta do
                e-mail da compra, e você baixa o pacote por lá. Nenhuma
                promessa de resultado: método, arquivos prontos e você no
                comando da aprovação. Quer conhecer antes? O grupo do
                WhatsApp continua aberto, sem compromisso.
              </p>
              <div style={{ marginTop: 30 }}>
                <Cta>Comprar agora por R$ 397</Cta>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 14 — Autor */}
      <section className="light pad">
        <div className="wrap">
          <div className="author">
            <div className="txt">
              <p className="eyebrow">Quem criou</p>
              <h2 style={{ marginTop: 16 }}>
                Ederson Almeida, <span className="serif grad">autor de “IA no Balcão”</span>
              </h2>
              <p>
                Eu organizei os times, escrevi as instruções e desenhei o
                método de trabalho dos agentes pensando em quem vende todos
                os dias e não tem equipe de marketing.
              </p>
              <p>
                Meu papel é o de criador do pacote — não sou o executor
                contratado do seu projeto. Depois que você instala, quem
                trabalha com você, na sua plataforma e na sua conversa,
                são os agentes.
              </p>
              <p className="sign">Ederson Almeida</p>
            </div>
            <div className="art">
              <p className="role">Criador do pacote</p>
              <p className="mono">
                EA<span className="grad">.</span>
              </p>
              <p>
                Agência, conteúdo e produtos digitais para pequenos
                negócios. O pacote de agentes nasceu dessa prática:
                transformar trabalho repetido de marketing em times que
                executam por conversa.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 15 — FAQ */}
      <section className="dark pad">
        <div className="wrap">
          <div className="head-c">
            <p className="eyebrow">Perguntas frequentes</p>
            <h2 style={{ marginTop: 18 }}>
              Antes de entrar, <span className="serif grad">tire a dúvida</span>
            </h2>
          </div>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p className="ans">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 16 — CTA final */}
      <section className="dark grid-tex glow pad" style={{ paddingTop: 40 }}>
        <div className="wrap" style={{ position: "relative", zIndex: 1, textAlign: "center" }}>
          <h2 style={{ maxWidth: 820, margin: "0 auto" }}>
            Dois caminhos a partir <span className="serif grad">daqui</span>
          </h2>
          <div className="choice">
            <article className="opt dim">
              <p className="lbl">Continuar como está</p>
              <h3>Esperando gente, curso ou tempo sobrar</h3>
              <p>
                A ideia continua parada enquanto cada tarefa depende de
                alguém, de mais estudo ou de juntar ferramenta por ferramenta.
              </p>
            </article>
            <article className="opt hot">
              <p className="lbl">Instalar os agentes</p>
              <h3>Conversar, aprovar e ver o trabalho sair</h3>
              <p>
                Seis times instalados na sua plataforma por R$ 397,
                executando pesquisa, copy, criação, mídia, tecnologia e
                dados sob a sua aprovação.
              </p>
            </article>
          </div>
          <div style={{ marginTop: 52 }}>
            <Cta>Quero instalar os agentes</Cta>
            <Trust />
          </div>
        </div>
      </section>

      {/* 17 — Rodapé */}
      <footer className="dark">
        <div className="wrap">
          <Logo />
          <nav className="flinks">
            <Link to="/">Início</Link>
            <Link to="/comprar">Comprar o pacote</Link>
            <Link to="/captura">Grupo no WhatsApp (bastidores)</Link>
            <Link to="/cursos">Cursos</Link>
            <Link to="/login">Área do cliente</Link>
            <a href="/privacidade">Política de Privacidade</a>
          </nav>
          <p className="fine">
            © {new Date().getFullYear()} Ederson Samuel de Sousa Almeida. Pacote de
            agentes de IA em arquivos, sem promessa de resultados. Claude,
            Cursor, Muse e OpenBot são marcas de seus respectivos donos;
            este produto não é afiliado nem endossado por essas empresas —
            são apenas as plataformas onde os arquivos podem ser configurados.
          </p>
        </div>
      </footer>
    </div>
  );
}
