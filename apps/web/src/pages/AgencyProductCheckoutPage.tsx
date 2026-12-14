import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError, apiGet, apiPost } from "../api";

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

type MpCardFormData = {
  token: string;
  issuer_id?: string;
  payment_method_id: string;
  installments: number;
  payer?: { email?: string; identification?: { type?: string; number?: string } };
};

type MpBrickController = { unmount: () => void };
type MpGlobal = {
  MercadoPago?: new (publicKey: string, options?: { locale?: string }) => {
    bricks: () => {
      create: (brick: string, container: string, settings: unknown) => Promise<MpBrickController>;
    };
  };
};

let mpSdkPromise: Promise<void> | null = null;
function loadMercadoPagoSdk(): Promise<void> {
  if ((window as unknown as MpGlobal).MercadoPago) return Promise.resolve();
  if (!mpSdkPromise) {
    mpSdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://sdk.mercadopago.com/js/v2";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("sdk"));
      document.head.appendChild(script);
    });
  }
  return mpSdkPromise;
}

type TransparentResult = {
  externalReference: string;
  accessToken: string;
  paymentStatus: string;
  paymentStatusDetail: string | null;
  pix: { qrCode: string | null; qrCodeBase64: string | null; ticketUrl: string | null } | null;
};

export function AgencyProductCheckoutPage() {
  const [searchParams] = useSearchParams();
  const testToken = searchParams.get("teste") ?? undefined;
  const isTest = !!testToken;
  const amount = isTest ? 3.97 : 397;
  const amountLabel = isTest ? "R$ 3,97 (teste)" : "R$ 397";
  usePageMeta(isTest ? "Teste de compra — R$ 3,97" : "Comprar o pacote de agentes — R$ 397");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [accept, setAccept] = useState(false);
  const [method, setMethod] = useState<"pix" | "card">("pix");
  const [publicKey, setPublicKey] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pix, setPix] = useState<TransparentResult["pix"]>(null);
  const [copied, setCopied] = useState(false);
  const formRef = useRef({ name, email, whatsapp, accept });
  formRef.current = { name, email, whatsapp, accept };
  const brickRef = useRef<MpBrickController | null>(null);
  const pollRef = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    apiGet<{ publicKey: string | null }>("/public/product/checkout/config")
      .then((res) => { if (alive) setPublicKey(res.publicKey); })
      .catch(() => { if (alive) setPublicKey(null); });
    return () => { alive = false; };
  }, []);

  const startPolling = useCallback((externalReference: string, accessToken: string) => {
    sessionStorage.setItem(`product-order-${externalReference}`, JSON.stringify({ accessToken }));
    if (pollRef.current) window.clearInterval(pollRef.current);
    let tries = 0;
    pollRef.current = window.setInterval(async () => {
      tries += 1;
      if (tries > 90 && pollRef.current) { window.clearInterval(pollRef.current); return; }
      try {
        const res = await apiPost<{ status: string }>("/public/product/orders/status", { externalReference, accessToken });
        if (res.status === "PAID") {
          if (pollRef.current) window.clearInterval(pollRef.current);
          window.location.href = `/compra/obrigado?ref=${externalReference}`;
        }
      } catch { /* tenta de novo no próximo ciclo */ }
    }, 4000);
  }, []);

  useEffect(() => () => {
    if (pollRef.current) window.clearInterval(pollRef.current);
    brickRef.current?.unmount();
  }, []);

  const submitTransparent = useCallback(async (payment: Record<string, unknown>): Promise<TransparentResult> => {
    const f = formRef.current;
    if (!f.name.trim() || !f.email.trim() || f.whatsapp.replace(/\D/g, "").length < 10 || !f.accept) {
      throw new Error("Preencha nome, e-mail, WhatsApp e aceite os termos antes de pagar.");
    }
    const res = await apiPost<TransparentResult>("/public/product/checkout/transparent", {
      name: f.name, email: f.email, whatsapp: f.whatsapp, acceptTerms: true,
      ...(testToken ? { testToken } : {}), payment
    });
    if (res.paymentStatus === "rejected" || res.paymentStatus === "cancelled") {
      throw new Error("Pagamento recusado pelo Mercado Pago. Confira os dados ou tente outro meio de pagamento.");
    }
    startPolling(res.externalReference, res.accessToken);
    return res;
  }, [startPolling, testToken]);

  // Card Payment Brick: dados do cartão vão só para o Mercado Pago (token).
  useEffect(() => {
    if (method !== "card" || !publicKey) return;
    let cancelled = false;
    (async () => {
      try {
        await loadMercadoPagoSdk();
        const Mp = (window as unknown as MpGlobal).MercadoPago;
        if (!Mp || cancelled) return;
        const mp = new Mp(publicKey, { locale: "pt-BR" });
        brickRef.current = await mp.bricks().create("cardPayment", "cardPaymentBrick_container", {
          initialization: { amount },
          customization: {
            visual: { style: { theme: "dark" } },
            paymentMethods: { maxInstallments: isTest ? 1 : 12 }
          },
          callbacks: {
            onReady: () => undefined,
            onSubmit: (formData: MpCardFormData) =>
              new Promise<void>((resolve, reject) => {
                setBusy(true); setError(null); setNotice(null);
                submitTransparent({
                  method: "card",
                  token: formData.token,
                  paymentMethodId: formData.payment_method_id,
                  issuerId: formData.issuer_id,
                  installments: formData.installments,
                  identificationType: formData.payer?.identification?.type,
                  identificationNumber: formData.payer?.identification?.number
                })
                  .then((res) => {
                    setNotice(res.paymentStatus === "approved"
                      ? "Pagamento aprovado. Liberando seu download…"
                      : "Pagamento em análise. Assim que confirmar, o download é liberado aqui e no seu e-mail.");
                    resolve();
                  })
                  .catch((err: unknown) => {
                    setError(err instanceof Error ? err.message : "Não foi possível processar o pagamento.");
                    reject(err instanceof Error ? err : new Error("pagamento"));
                  })
                  .finally(() => setBusy(false));
              }),
            onError: () => setError("Confira os dados do cartão e tente de novo.")
          }
        });
      } catch {
        if (!cancelled) setError("Não foi possível carregar o formulário de cartão. Tente o Pix ou recarregue a página.");
      }
    })();
    return () => { cancelled = true; brickRef.current?.unmount(); brickRef.current = null; };
  }, [method, publicKey, amount, isTest, submitTransparent]);

  async function payPix() {
    if (busy) return;
    const doc = documentNumber.replace(/\D/g, "");
    if (doc.length !== 11 && doc.length !== 14) {
      setError("Informe seu CPF ou CNPJ para gerar o Pix.");
      return;
    }
    setBusy(true); setError(null); setNotice(null);
    try {
      const res = await submitTransparent({
        method: "pix",
        identificationType: doc.length === 11 ? "CPF" : "CNPJ",
        identificationNumber: doc
      });
      setPix(res.pix);
      setNotice("Pix gerado. Pague pelo QR Code ou copia e cola; a confirmação é automática nesta página.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível gerar o Pix. Tente de novo.");
    } finally { setBusy(false); }
  }

  async function payFallbackPro() {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const res = await apiPost<{ checkoutUrl: string; externalReference: string; accessToken: string }>(
        "/public/product/checkout",
        { name, email, whatsapp, acceptTerms: true, ...(testToken ? { testToken } : {}) }
      );
      sessionStorage.setItem(`product-order-${res.externalReference}`, JSON.stringify({ accessToken: res.accessToken }));
      window.location.href = res.checkoutUrl;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível abrir o pagamento. Tente de novo.");
      setBusy(false);
    }
  }

  const transparentReady = !!publicKey;

  return (
    <Shell>
      <p className="text-sm font-bold uppercase tracking-widest text-sky-400">Checkout seguro · Mercado Pago</p>
      <h1 className="mt-3 text-4xl font-extrabold leading-tight">
        Pacote de agentes de IA por <span className="text-sky-400">{amountLabel}</span> à vista
      </h1>
      <p className="mt-4 text-zinc-300">
        Arquivos prontos para instalar no Claude, Cursor, Muse ou OpenBot. Pague aqui mesmo, sem sair
        da página. O produto é entregue na Academia: o e-mail da compra vira seu login e o download
        fica liberado lá dentro.
      </p>

      <div className="mt-8 space-y-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Nome completo</span>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">E-mail (será seu login na Academia)</span>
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

        {transparentReady ? (
          <>
            <div className="grid grid-cols-2 gap-2 rounded-full border border-white/10 bg-black/30 p-1" role="tablist" aria-label="Forma de pagamento">
              {(["pix", "card"] as const).map((m) => (
                <button key={m} type="button" role="tab" aria-selected={method === m}
                  onClick={() => { setMethod(m); setError(null); }}
                  className={`rounded-full px-4 py-3 text-sm font-extrabold uppercase tracking-wide transition ${method === m ? "bg-sky-500 text-white" : "text-zinc-400 hover:text-white"}`}>
                  {m === "pix" ? "Pix" : "Cartão"}
                </button>
              ))}
            </div>

            {method === "pix" ? (
              <div className="space-y-4">
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">CPF ou CNPJ (exigido pelo Pix)</span>
                  <input className={inputClass} value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} inputMode="numeric" autoComplete="off" placeholder="Somente números" />
                </label>
                {pix?.qrCodeBase64 ? (
                  <div className="space-y-3 text-center">
                    <img src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code Pix" className="mx-auto h-56 w-56 rounded-2xl bg-white p-2" />
                    {pix.qrCode ? (
                      <>
                        <p className="break-all rounded-xl bg-black/40 px-3 py-2 text-left text-xs text-zinc-300">{pix.qrCode}</p>
                        <button type="button" className="rounded-full border border-sky-400/50 px-5 py-2 text-sm font-bold text-sky-300 hover:bg-sky-500/10"
                          onClick={() => { void navigator.clipboard?.writeText(pix.qrCode ?? ""); setCopied(true); }}>
                          {copied ? "Código copiado" : "Copiar código Pix"}
                        </button>
                      </>
                    ) : null}
                    <p className="text-sm text-zinc-400">Aguardando pagamento… esta página confirma sozinha.</p>
                  </div>
                ) : (
                  <button type="button" onClick={() => void payPix()} disabled={busy || !accept}
                    className="w-full rounded-full bg-sky-500 px-6 py-4 text-base font-extrabold uppercase tracking-wide text-white transition hover:bg-sky-400 disabled:opacity-50">
                    {busy ? "Gerando Pix…" : `Gerar Pix de ${amountLabel}`}
                  </button>
                )}
              </div>
            ) : (
              <div id="cardPaymentBrick_container" className="min-h-[320px]" />
            )}
          </>
        ) : (
          <button type="button" onClick={() => void payFallbackPro()} disabled={busy || !accept}
            className="w-full rounded-full bg-sky-500 px-6 py-4 text-base font-extrabold uppercase tracking-wide text-white transition hover:bg-sky-400 disabled:opacity-50">
            {busy ? "Abrindo pagamento…" : `Pagar ${amountLabel} no Mercado Pago`}
          </button>
        )}

        {notice ? <p className="rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{notice}</p> : null}
        {error ? <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p> : null}
        <p className="text-center text-xs text-zinc-500">
          Pagamento processado pelo Mercado Pago sem sair desta página. Dados do cartão vão direto ao
          Mercado Pago. O download só é liberado após a confirmação do pagamento.
        </p>
        {transparentReady ? (
          <p className="text-center text-xs text-zinc-500">
            Prefere pagar no ambiente do Mercado Pago?{" "}
            <button type="button" className="underline hover:text-zinc-300" onClick={() => void payFallbackPro()} disabled={busy}>
              Usar checkout alternativo
            </button>
          </p>
        ) : null}
      </div>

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
            Seu produto foi liberado na Academia, na conta do e-mail da compra. Se é seu primeiro
            acesso, crie sua senha pelo link que enviamos ao seu e-mail. Dentro do ZIP, comece pelo
            README e pelo guia de instalação da sua plataforma.
          </p>
          <a href="/academia/pacote-agentes" className="mt-8 inline-block rounded-full bg-emerald-500 px-8 py-4 text-base font-extrabold uppercase tracking-wide text-white transition hover:bg-emerald-400">
            Entrar na Academia e baixar
          </a>
          {state?.downloadAvailable && state.downloadUrl ? (
            <p className="mt-4 text-sm text-zinc-400">
              Reserva:{" "}
              <a href={state.downloadUrl} className="font-semibold text-sky-400 underline">
                baixar o ZIP direto por link temporário
              </a>
              .
            </p>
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
