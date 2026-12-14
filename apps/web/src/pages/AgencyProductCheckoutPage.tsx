import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError, apiPost } from "../api";

const WHATSAPP_GROUP_URL =
  "https://chat.whatsapp.com/JLrwZInE35f8I5hbBgAvkb?s=sw&p=i&iam=2";

function usePageMeta(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#05070d] text-zinc-100 antialiased">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link to="/vendas" className="font-bold">
            Ederson Almeida <span className="text-sky-400">· Agentes de IA</span>
          </Link>
          <a className="text-sm text-zinc-400 hover:text-white" href="/privacidade">
            Privacidade
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-12">{children}</main>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-sky-400";

export function AgencyProductCheckoutPage() {
  const [searchParams] = useSearchParams();
  const testToken = searchParams.get("teste") ?? undefined;
  const isTest = !!testToken;
  usePageMeta(isTest ? "Teste de compra — R$ 3,97" : "Comprar o pacote de agentes — R$ 397");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiPost<{ checkoutUrl: string; externalReference: string; accessToken: string }>(
        "/public/product/checkout",
        { name, email, whatsapp, acceptTerms: true, ...(testToken ? { testToken } : {}) }
      );
      sessionStorage.setItem(
        `product-order-${res.externalReference}`,
        JSON.stringify({ accessToken: res.accessToken })
      );
      window.location.href = res.checkoutUrl;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível abrir o pagamento. Tente de novo.");
      setBusy(false);
    }
  }

  return (
    <Shell>
      <p className="text-sm font-bold uppercase tracking-widest text-sky-400">Checkout seguro · Mercado Pago</p>
      <h1 className="mt-3 text-4xl font-extrabold leading-tight">
        Pacote de agentes de IA por <span className="text-sky-400">{isTest ? "R$ 3,97 (teste)" : "R$ 397"}</span> à vista
      </h1>
      <p className="mt-4 text-zinc-300">
        Arquivos prontos para instalar no Claude, Cursor, Muse ou OpenBot. Depois do pagamento
        aprovado, o download é liberado nesta página e enviado para o seu e-mail.
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Nome completo</span>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">E-mail (recebe o download)</span>
          <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">WhatsApp com DDD</span>
          <input className={inputClass} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} required autoComplete="tel" inputMode="tel" placeholder="(91) 99999-9999" />
        </label>
        <label className="flex items-start gap-3 text-sm text-zinc-300">
          <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-1" required />
          <span>
            Concordo com o uso dos meus dados para processar a compra e entregar o produto, conforme a{" "}
            <a className="underline" href="/privacidade">Política de Privacidade</a>.
          </span>
        </label>
        {error ? <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p> : null}
        <button
          type="submit"
          disabled={busy || !accept}
          className="w-full rounded-full bg-sky-500 px-6 py-4 text-base font-extrabold uppercase tracking-wide text-white transition hover:bg-sky-400 disabled:opacity-50"
        >
          {busy ? "Abrindo pagamento…" : isTest ? "Pagar R$ 3,97 no Mercado Pago (teste)" : "Pagar R$ 397 no Mercado Pago"}
        </button>
        <p className="text-center text-xs text-zinc-500">
          Pagamento processado pelo Mercado Pago. O download só é liberado após a confirmação do pagamento.
        </p>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-400">
        Ainda não quer comprar?{" "}
        <a className="font-semibold text-emerald-400 underline" href={WHATSAPP_GROUP_URL} target="_blank" rel="noreferrer">
          Entre no grupo do WhatsApp
        </a>{" "}
        e acompanhe as novidades.
      </p>
    </Shell>
  );
}

type OrderStatus = {
  status: string;
  downloadAvailable?: boolean;
  downloadUrl?: string;
  downloadExpiresAt?: string;
  downloadsLeft?: number;
};

export function AgencyProductThanksPage() {
  usePageMeta("Compra do pacote de agentes");
  const [params] = useSearchParams();
  const ref = params.get("ref") ?? "";
  const [state, setState] = useState<OrderStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tries = useRef(0);

  const check = useCallback(async () => {
    if (!ref) {
      setError("Pedido não identificado. Se você pagou, o link de download também vai para o seu e-mail.");
      return;
    }
    let accessToken = "";
    try {
      accessToken = JSON.parse(sessionStorage.getItem(`product-order-${ref}`) ?? "{}").accessToken ?? "";
    } catch {
      accessToken = "";
    }
    if (!accessToken) {
      setError("Não encontramos a sessão desta compra neste aparelho. Se o pagamento foi aprovado, o link de download foi enviado para o seu e-mail.");
      return;
    }
    try {
      const res = await apiPost<OrderStatus>("/public/product/orders/status", {
        externalReference: ref,
        accessToken
      });
      setState(res);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível conferir o pedido agora.");
    }
  }, [ref]);

  useEffect(() => {
    void check();
    const timer = window.setInterval(() => {
      tries.current += 1;
      if (tries.current > 20) {
        window.clearInterval(timer);
        return;
      }
      void check();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [check]);

  const paid = state?.status === "PAID";
  const failed = state?.status === "FAILED" || params.get("status") === "failure";

  return (
    <Shell>
      {paid ? (
        <>
          <p className="text-sm font-bold uppercase tracking-widest text-emerald-400">Pagamento confirmado</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight">Seu pacote de agentes está liberado</h1>
          <p className="mt-4 text-zinc-300">
            Baixe o ZIP e guarde o arquivo. Dentro dele, comece pelo README e pelo guia de instalação
            da sua plataforma. O mesmo link também foi enviado para o seu e-mail.
          </p>
          {state?.downloadAvailable && state.downloadUrl ? (
            <a
              href={state.downloadUrl}
              className="mt-8 inline-block rounded-full bg-sky-500 px-8 py-4 text-base font-extrabold uppercase tracking-wide text-white transition hover:bg-sky-400"
            >
              Baixar o pacote de agentes
            </a>
          ) : (
            <p className="mt-8 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              O link de download expirou ou atingiu o limite de usos. Fale com o suporte informando o e-mail da compra.
            </p>
          )}
          {state?.downloadsLeft !== undefined ? (
            <p className="mt-3 text-xs text-zinc-500">Downloads restantes neste link: {state.downloadsLeft}</p>
          ) : null}
        </>
      ) : failed && !state ? (
        <>
          <h1 className="text-4xl font-extrabold leading-tight">Pagamento não concluído</h1>
          <p className="mt-4 text-zinc-300">Nenhuma cobrança foi confirmada. Você pode tentar de novo quando quiser.</p>
          <Link to="/comprar" className="mt-8 inline-block rounded-full bg-sky-500 px-8 py-4 font-extrabold uppercase tracking-wide text-white hover:bg-sky-400">
            Tentar comprar de novo
          </Link>
        </>
      ) : (
        <>
          <p className="text-sm font-bold uppercase tracking-widest text-sky-400">Aguardando confirmação</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight">Estamos confirmando seu pagamento</h1>
          <p className="mt-4 text-zinc-300">
            Assim que o Mercado Pago confirmar, o download aparece aqui automaticamente e o link vai
            para o seu e-mail. Pode deixar esta página aberta.
          </p>
          <button onClick={() => void check()} className="mt-8 rounded-full border border-white/20 px-6 py-3 font-bold hover:bg-white/10">
            Conferir agora
          </button>
        </>
      )}
      {error ? <p className="mt-6 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p> : null}
      <p className="mt-10 text-sm text-zinc-400">
        Bônus de comunidade:{" "}
        <a className="font-semibold text-emerald-400 underline" href={WHATSAPP_GROUP_URL} target="_blank" rel="noreferrer">
          entrar no grupo do WhatsApp
        </a>
        .
      </p>
    </Shell>
  );
}
