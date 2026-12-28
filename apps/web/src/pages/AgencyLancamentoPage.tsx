import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  MessagesSquare,
  Rocket,
  ShieldCheck,
  X
} from "lucide-react";
import { submitLeadCapture } from "../lib/submit-lead-capture";
import "./agency-lancamento.css";

const WHATSAPP_URL =
  "https://wa.me/5591984533302?text=" +
  encodeURIComponent(
    "Olá, Ederson! Quero fazer a conta de margem do meu produto e conhecer o Lançamento Ponta a Ponta."
  );

const DELIVERABLES = [
  ["Entender seu produto e público", "Diagnóstico, concorrentes, dores, objeções e a conta de margem e custo máximo por venda."],
  ["Criar a estratégia", "Canal, funil, metas de teste e plano de 30 dias."],
  ["Traçar a entrada no mercado", "Ordem de lançamento, calendário e critério de matar ou escalar campanha."],
  ["Criar seu posicionamento", "Frase, promessa central, tom de voz e ângulos."],
  ["Criar seus diferenciais", "Diferenciais reais com prova, virando argumento de página e anúncio."],
  ["Fazer suas páginas de vendas", "Página publicada e responsiva, medição instalada e testada como cliente."],
  ["Desenhar a oferta", "Preço, bônus que fazem sentido, garantia honesta e condições."],
  ["Fazer seus scripts", "Anúncios, vídeo curto, WhatsApp e respostas às objeções."],
  ["Gerir todo o seu tráfego", "Campanhas montadas, tracking validado antes de gastar, otimização semanal e relatório claro."]
];

const WEEKS = [
  ["Semana 1", "Imersão + estratégia", "Diagnóstico, estratégia e plano de entrada."],
  ["Semana 2", "Posicionamento + oferta", "Posicionamento, diferenciais e oferta desenhada."],
  ["Semana 3", "Página + scripts", "Página publicada e medida, scripts e criativos."],
  ["Semana 4", "Tráfego + teste", "Campanhas no ar, tracking validado e primeiro relatório."],
  ["Mês 2+", "Gestão", "Otimização semanal, novos testes, relatório e call quinzenal."]
];

const FAQ = [
  ["Você garante que vende?", "Não. Garanto os 9 entregáveis, medição validada e relatório honesto do que funcionou e do que não funcionou."],
  ["Quanto preciso de verba de anúncio?", "A verba é separada do fee e fica na sua conta, paga direto à Meta ou ao Google. A conta de margem na conversa inicial define o mínimo do seu caso."],
  ["De quem são as contas?", "Suas, desde o dia 1: contas de anúncio, página, scripts e dados. Se sair, leva tudo."],
  ["O que depende de mim?", "Aprovar posicionamento, oferta e criativos em até 48h por rodada e liberar os acessos."]
];

export function AgencyLancamentoPage() {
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
    <main className="lanc">
      <div className="wrap">
        <header className="hero">
          <p className="eyebrow">
            <Rocket size={15} aria-hidden /> Lançamento Ponta a Ponta
          </p>
          <h1>Seu produto pronto. Sua venda, ainda no achismo?</h1>
          <p className="lead">
            Do produto parado à oferta no ar: estratégia, posicionamento,
            página de vendas, scripts e tráfego gerido — num serviço só, com
            um responsável só.
          </p>
          <div className="hero-ctas">
            <a className="cta primary" href="#captura">
              Fazer a conta de margem sem custo <ArrowRight size={18} aria-hidden />
            </a>
            <a className="cta ghost" href={WHATSAPP_URL} target="_blank" rel="noreferrer">
              <MessagesSquare size={18} aria-hidden /> WhatsApp (91) 98453-3302
            </a>
          </div>
          <p className="honest">
            <ShieldCheck size={17} aria-hidden /> Sem promessa de faturamento:
            quem promete venda garantida está mentindo. O que eu garanto é
            estrutura profissional, teste organizado e relatório claro.
          </p>
        </header>

        <section aria-label="Os 9 entregáveis">
          <h2>Os 9 entregáveis</h2>
          <p className="sub">
            Em 4 semanas, seu produto ganha posicionamento claro, oferta
            desenhada, página publicada, scripts prontos e campanhas no ar com
            medição validada — para você descobrir, com número real, quanto
            custa vender o seu produto.
          </p>
          <ol className="grid">
            {DELIVERABLES.map(([title, desc], i) => (
              <li key={title} className="card">
                <span className="num">{i + 1}</span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-label="Método em 4 semanas">
          <h2>Método em 4 semanas</h2>
          <div className="weeks">
            {WEEKS.map(([when, phase, desc]) => (
              <div key={when} className="week">
                <span className="when">{when}</span>
                <div>
                  <h3>{phase}</h3>
                  <p>{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="fit" aria-label="Para quem é">
          <div className="card">
            <h3><Check size={18} aria-hidden /> Para quem é</h3>
            <p>
              Quem tem produto, digital ou físico, pronto ou quase, margem para
              anunciar e verba de mídia separada. Se a conta de margem não
              fechar, eu te falo antes de vender o serviço.
            </p>
          </div>
          <div className="card">
            <h3><X size={18} aria-hidden /> Para quem não é</h3>
            <p>
              Quem quer garantia de faturamento, não tem produto, ou quer que a
              verba de anúncio saia do fee.
            </p>
          </div>
        </section>

        <section aria-label="Investimento">
          <h2>Investimento</h2>
          <div className="founder">
            <p className="badge"><BadgeCheck size={16} aria-hidden /> Preço de fundador — só para os 3 primeiros clientes</p>
            <p className="founder-price">
              Implantação <strong>R$ 3.497</strong> + gestão{" "}
              <strong>R$ 1.997/mês</strong>
            </p>
            <p>
              Em troca de depoimento e permissão de usar os números de forma
              anonimizada. Quando fechar os 3, volta ao preço cheio.
            </p>
          </div>
          <div className="grid two">
            <div className="card">
              <h3>Implantação — 4 semanas, os 9 entregáveis</h3>
              <p className="price">R$ 4.997</p>
              <p>50% na assinatura, 50% na página publicada. Inclui a gestão do primeiro mês de teste.</p>
            </div>
            <div className="card">
              <h3>Gestão contínua</h3>
              <p className="price">R$ 2.497/mês</p>
              <p>Otimização semanal, novos criativos em texto, relatório semanal e call quinzenal. Mínimo de 3 meses.</p>
            </div>
          </div>
          <ul className="notes">
            <li><Check size={16} aria-hidden /> Verba de mídia é sempre sua, separada do fee, paga direto à Meta ou ao Google na sua conta. Nenhuma campanha sobe e nenhuma verba aumenta sem você aprovar antes.</li>
            <li><Check size={16} aria-hidden /> Garantia de entrega: se eu não entregar qualquer um dos 9 itens no prazo combinado por culpa minha, você não paga a parcela correspondente até entregar. Resultado de venda não é garantido.</li>
          </ul>
        </section>

        <section aria-label="Quem faz">
          <h2>Quem faz</h2>
          <p className="sub">
            Ederson Almeida, de Ananindeua/PA, autor de{" "}
            <em>IA no Balcão — como um pequeno comércio vende mais com IA</em>.
            Execução com agentes de IA na pesquisa e nas variações; decisão e
            relação com o cliente são dele. Suas contas, página, scripts e
            dados são seus desde o dia 1 — se sair, leva tudo.
          </p>
        </section>

        <section aria-label="Perguntas frequentes">
          <h2>Perguntas frequentes</h2>
          <div className="faq">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="captura" className="capture" aria-label="Conversa de 15 minutos">
          <h2>Conversa de 15 minutos, sem custo</h2>
          <p className="sub">
            Para fazer a conta de margem do seu produto antes de qualquer
            proposta. Deixe seus dados ou chame direto no WhatsApp{" "}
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
              <label>
                Nome
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Seu nome" />
              </label>
              <label>
                E-mail
                <input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="voce@empresa.com.br" />
              </label>
              <label>
                WhatsApp com DDD
                <input value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" placeholder="(91) 90000-0000" />
              </label>
              <label className="consent">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>Autorizo o contato sobre o Lançamento Ponta a Ponta, conforme a <Link to="/privacidade">política de privacidade</Link>.</span>
              </label>
              {error ? <p className="error" role="alert">{error}</p> : null}
              <button type="submit" className="cta primary" disabled={submitting}>
                {submitting ? "Enviando…" : "Quero a conversa de 15 minutos"}
                <ArrowRight size={18} aria-hidden />
              </button>
            </form>
          )}
        </section>

        <footer>
          <p>
            Ederson Almeida · Agência de IA ·{" "}
            <Link to="/links">todos os produtos</Link> ·{" "}
            <Link to="/privacidade">privacidade</Link>
          </p>
        </footer>
      </div>
    </main>
  );
}
