import { useEffect, useState, type FormEvent } from "react";
import { submitLeadCapture } from "../lib/submit-lead-capture";

type Variant = "implantacao" | "autoatendimento";

const PRICING: Record<
  Variant,
  { badge: string; implantacao: string; gestao: string; campaign: string; note: string }
> = {
  implantacao: {
    badge: "Implantação feita pela agência — até 7 dias úteis",
    implantacao: "R$ 1.997",
    gestao: "R$ 697/mês",
    campaign: "lly-implantacao",
    note: "50% na assinatura e 50% só no teste aprovado. Primeiro mês de gestão incluso. Fundador, 3 primeiros: implantação R$ 1.497 + gestão R$ 497/mês, em troca de depoimento e números anonimizados."
  },
  autoatendimento: {
    badge: "Autoatendimento — acesso antecipado, sem cobrança agora",
    implantacao: "Sem taxa de implantação",
    gestao: "R$ 197/mês",
    campaign: "lly-autoatendimento",
    note: "Preço de lançamento, sujeito a ajuste por Ederson. Você se cadastra na lista de acesso antecipado e o acesso é liberado por ordem de cadastro no lançamento. Nada é cobrado agora."
  }
};

const DELIVERABLES = [
  {
    title: "Atendimento no número oficial",
    text: "WhatsApp pela API oficial da Meta, sem número pirata. Instagram e Messenger entram quando as contas profissionais estiverem ligadas."
  },
  {
    title: "Resposta na hora, todo dia",
    text: "Saudação imediata, menu de opções e respostas às perguntas repetidas: preço, horário, endereço, agendamento e catálogo ou cardápio, quando houver."
  },
  {
    title: "Qualificação de quem quer comprar",
    text: "Perguntas certas para separar curioso de comprador, com resumo pronto para quem fecha a venda na sua empresa."
  },
  {
    title: "Follow-up de quem some",
    text: "Lembrete automático em 1 dia e em 3 dias para quem parou no meio da conversa, respeitando quem pedir para parar."
  },
  {
    title: "Caixa de entrada e treinamento",
    text: "Painel único para a equipe assumir a conversa quando for hora de humano, com treinamento de até 1 hora para quem atende."
  },
  {
    title: "Teste de ponta a ponta",
    text: "Mensagem real, fluxo completo, transferência para humano e follow-up conferidos antes de divulgar o número."
  }
];

const STEPS_IMPLANTACAO = [
  "Você deixa nome, e-mail e WhatsApp no formulário desta página.",
  "Ederson entra em contato, entende o atendimento da sua empresa e confirma se o LLY serve para o seu caso.",
  "Com acessos, número e informações da empresa em mãos, a implantação leva até 7 dias úteis.",
  "Você testa o fluxo funcionando. A segunda parcela só é paga no teste aprovado."
];


const STEPS_AUTOATENDIMENTO = [
  "Você deixa nome, e-mail e WhatsApp no formulário desta página e entra na lista de acesso antecipado.",
  "No lançamento, o acesso é liberado por ordem de cadastro. Nada é cobrado antes disso.",
  "Você cria sua conta, conecta o WhatsApp oficial da sua empresa e monta o fluxo seguindo os tutoriais.",
  "Suporte básico em horário comercial para dúvidas de configuração. Tarifas da Meta e IA ficam por conta da sua empresa."
];

export function AgencyLlyPage({ variant }: { variant: Variant }) {
  const pricing = PRICING[variant];
  const [done, setDone] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title =
      variant === "autoatendimento"
        ? "LLY Autoatendimento — Atendimento Especializado para Sua Empresa"
        : "LLY — Atendimento Especializado para Sua Empresa";
    const meta = document.querySelector('meta[name="description"]');
    if (meta)
      meta.setAttribute(
        "content",
        "LLY: atendimento automático no WhatsApp oficial da sua empresa, com resposta na hora, qualificação e follow-up. Implantação em até 7 dias úteis, sem garantia de vendas e com garantia de entrega."
      );
  }, [variant]);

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
        campaign: pricing.campaign,
        consentLgpd: true
      });
      setDone(true);
    } catch {
      setError(
        "Não conseguimos registrar seus dados agora. Tente de novo em alguns minutos."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600";

  return (
    <main className="min-h-screen bg-white text-slate-900">
      <div className="mx-auto max-w-3xl px-5 pb-20 pt-12">
        <header className="text-center">
          <p className="inline-block rounded-full bg-blue-50 px-4 py-1.5 text-sm font-bold text-blue-700">
            {pricing.badge}
          </p>
          <h1 className="mt-5 text-3xl font-black leading-tight text-blue-900 sm:text-4xl">
            LLY — Atendimento Especializado para Sua Empresa
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600">
            {variant === "autoatendimento"
              ? "Você cria a conta, conecta o WhatsApp oficial da sua empresa e monta o fluxo por conta própria, com tutoriais passo a passo."
              : "Seu WhatsApp respondendo na hora, qualificando o cliente e chamando você só na hora de fechar."}
          </p>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600">
            {variant === "autoatendimento"
              ? "A plataforma ainda está em lançamento: o cadastro nesta página é a lista de acesso antecipado. Quando liberar, você entra por ordem de cadastro, conecta seu número oficial e configura com os tutoriais. Sem cobrança agora e sem promessa de conta ativa imediata."
              : "Cliente chama à noite ou no movimento, ninguém responde, e de manhã ele já comprou do concorrente. O LLY responde na hora, tira as dúvidas repetidas e entrega o cliente pronto para a sua equipe fechar."}
          </p>
          <a
            href="#quero"
            className="mt-7 inline-block rounded-full bg-blue-600 px-8 py-3.5 font-bold text-white transition hover:bg-blue-700"
          >
            {variant === "autoatendimento" ? "Quero entrar na lista de acesso antecipado" : "Quero o LLY na minha empresa"}
          </a>
        </header>

        <section aria-label="O que está incluso" className="mt-14">
          <h2 className="text-center text-2xl font-black text-blue-900">
            {variant === "autoatendimento" ? "O que você configura por conta própria" : "O que eu implanto para você"}
          </h2>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            {DELIVERABLES.map((item) => (
              <article
                key={item.title}
                className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm shadow-blue-100"
              >
                <h3 className="font-black text-blue-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {item.text}
                </p>
              </article>
            ))}
          </div>
          <p className="mt-5 text-center text-sm leading-relaxed text-slate-600">
            Agente de IA com respostas livres é opcional, usando chave de IA
            da própria empresa, paga por uso direto ao fornecedor.
          </p>
        </section>

        <section aria-label="Como funciona" className="mt-14">
          <h2 className="text-center text-2xl font-black text-blue-900">
            Como funciona
          </h2>
          <ol className="mx-auto mt-7 max-w-xl space-y-3">
            {(variant === "autoatendimento" ? STEPS_AUTOATENDIMENTO : STEPS_IMPLANTACAO).map((step, index) => (
              <li
                key={step}
                className="flex gap-3 rounded-2xl border border-blue-100 bg-blue-50 px-5 py-4 text-sm leading-relaxed text-slate-700"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 font-black text-white">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-label="Investimento"
          className="mt-14 rounded-3xl border border-blue-100 bg-white p-6 text-center shadow-sm shadow-blue-100"
        >
          <h2 className="text-2xl font-black text-blue-900">Investimento</h2>
          {variant === "autoatendimento" ? (
            <p className="mt-2 text-sm font-bold text-blue-700">
              Preço de lançamento do autoatendimento, sujeito a ajuste.
              Cadastro na lista de acesso antecipado, sem cobrança agora.
            </p>
          ) : (
            <p className="mt-2 text-sm font-bold text-blue-700">
              Fundador, 3 primeiros: implantação R$ 1.497 + gestão
              R$ 497/mês.
            </p>
          )}
          <p className="mt-5 text-sm font-semibold text-slate-600">
            {variant === "autoatendimento" ? "Implantação" : "Implantação feita pela agência"}
          </p>
          <p className="text-4xl font-black text-blue-900">
            {pricing.implantacao}
          </p>
          <p className="mt-3 text-sm font-semibold text-slate-600">
            {variant === "autoatendimento" ? "Assinatura mensal" : "Gestão e suporte"}
          </p>
          <p className="text-2xl font-black text-blue-900">{pricing.gestao}</p>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-slate-600">
            {pricing.note}{" "}
            {variant === "autoatendimento"
              ? "Inclui tutoriais de configuração e suporte básico em horário comercial. A configuração do fluxo é feita por você."
              : "Gestão com mínimo de 3 meses: monitoramento, ajustes de fluxo, relatório mensal de conversas e suporte em horário comercial."}
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-600">
            {variant === "autoatendimento"
              ? "Fora da assinatura, sempre por conta da sua empresa e pagos direto ao fornecedor: tarifas de mensagem da Meta e consumo de IA, quando houver."
              : "Fora do preço, sempre por conta da sua empresa e pagos direto ao fornecedor: hospedagem do servidor, tarifas de mensagem da Meta e consumo de IA, quando houver. Nada disso é revendido com margem escondida."}
          </p>
        </section>

        <section aria-label="Garantia e limites" className="mt-10">
          <div className="rounded-3xl border border-blue-100 bg-blue-50 p-6">
            <h2 className="text-xl font-black text-blue-900">
              Garantia de entrega, sem promessa milagrosa
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {variant === "autoatendimento"
                ? "No autoatendimento, quem configura é você, com tutoriais e suporte básico. "
                : "Se o fluxo não estiver funcionando no teste combinado, você não paga a segunda parcela. "}
              Não há garantia de vendas,
              faturamento ou número de clientes: quem fecha a venda continua
              sendo a sua empresa. O LLY garante o atendimento respondendo,
              qualificando e chamando a sua equipe na hora certa.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              Para implantar, a empresa precisa de um número de WhatsApp que
              possa virar canal oficial, acessos ao Gerenciador de Negócios
              da Meta e as informações reais de serviços, horários e
              endereço.
            </p>
          </div>
        </section>

        <section id="quero" aria-label="Quero o LLY" className="mt-14">
          <div className="mx-auto max-w-md rounded-3xl border border-blue-100 bg-white p-6 shadow-sm shadow-blue-100">
            {done ? (
              <div className="text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-2xl font-black text-white">
                  ✓
                </span>
                <h2 className="mt-4 text-xl font-black text-blue-900">
                  Obrigado! Dados registrados.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Recebemos seu interesse no{" "}
                  <strong>
                    LLY{variant === "autoatendimento" ? " Autoatendimento (lista de acesso antecipado)" : " (implantação feita pela agência)"}
                  </strong>
                  .{" "}
                  {variant === "autoatendimento"
                    ? "Você entrou na lista e será avisado por ordem de cadastro quando o acesso for liberado. Nada foi cobrado."
                    : "Ederson entra em contato pelo WhatsApp e e-mail que você informou."}
                </p>
              </div>
            ) : (
              <>
                <h2 className="text-center text-xl font-black text-blue-900">
                  {variant === "autoatendimento"
                    ? "Lista de acesso antecipado"
                    : "Quero o LLY na minha empresa"}
                </h2>
                <p className="mt-1 text-center text-sm text-slate-600">
                  {variant === "autoatendimento"
                    ? "Deixe seus dados para entrar na fila do lançamento. Sem cobrança agora."
                    : "Deixe seus dados e Ederson entra em contato."}
                </p>
                <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold">
                      Seu nome
                    </span>
                    <input
                      className={inputClass}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Como podemos te chamar?"
                      autoComplete="name"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold">
                      E-mail
                    </span>
                    <input
                      className={inputClass}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@empresa.com.br"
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
                      Autorizo o contato por WhatsApp e e-mail sobre o LLY e
                      conteúdos relacionados, conforme a{" "}
                      <a
                        href="/privacidade"
                        className="font-semibold text-blue-700 underline"
                      >
                        Política de Privacidade
                      </a>
                      . Posso pedir para sair quando quiser.
                    </span>
                  </label>
                  {error ? (
                    <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {error}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-full bg-blue-600 px-7 py-3.5 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? "Registrando..." : variant === "autoatendimento" ? "Entrar na lista de acesso antecipado" : "Enviar e falar com o Ederson"}
                  </button>
                  <p className="text-center text-xs text-slate-500">
                    Seus dados ficam só com o Ederson. Sem spam e sem venda de
                    dados.
                  </p>
                </form>
              </>
            )}
          </div>
        </section>

        <footer className="mt-12 text-center text-xs text-slate-500">
          <p>
            LLY é um serviço da agência de Ederson Samuel de Sousa Almeida,
            autor de <em>IA no Balcão</em>. Resultado depende da sua oferta e
            das suas decisões.
          </p>
          <p className="mt-2">
            <a href="/privacidade" className="font-semibold text-blue-700 underline">
              Política de Privacidade
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
