import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError, apiGet, apiPost } from "../api";
import "./agency-checkout.css";

const WHATSAPP_GROUP_URL =
  "https://chat.whatsapp.com/JLrwZInE35f8I5hbBgAvkb?s=sw&p=i&iam=2";

const MASCOTS = [
  ["agente-pesquisa", "Agente de Pesquisa"],
  ["agente-copy", "Agente de Copy"],
  ["agente-criacao", "Agente de Criação"],
  ["agente-midia", "Agente de Mídia"],
  ["agente-tecnologia", "Agente de Tecnologia"],
  ["agente-dados", "Agente de Dados"]
] as const;

const INCLUDES = [
  "19 agentes em 6 times: pesquisa, copy, criação, mídia, tecnologia e dados",
  "Arquivos prontos para Claude, Cursor, Muse e OpenBot",
  "Guia de instalação passo a passo, prompts de partida e templates",
  "Entrega na Academia, com download liberado após a confirmação"
];

function usePageMeta(title: string) {
  useEffect(() => { document.title = title; }, [title]);
}

const I = {
  lock: (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>),
  check: (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>),
  shield: (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6l7-3z"/><path d="m9 12 2 2 4-4"/></svg>),
  bolt: (<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2z"/></svg>),
  card: (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/></svg>),
  grad: (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M2 9l10-5 10 5-10 5L2 9z"/><path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5"/></svg>)
};

function maskPhone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
function maskDoc(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 14);
  if (d.length <= 11) {
    return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  }
  return d.replace(/(\d{2})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1/$2").replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

function TopBar() {
  return (
    <header className="co-top">
      <div className="co-top-in">
        <Link to="/vendas" className="co-brand">
          <img src="/images/agentes/agente-pesquisa.webp" alt="" />
          <span>Ederson Almeida<small>Pacote de Agentes de IA</small></span>
        </Link>
        <span className="co-secure">{I.lock} Ambiente seguro · Mercado Pago</span>
      </div>
    </header>
  );
}

function Summary({ amountLabel, isTest }: { amountLabel: string; isTest: boolean }) {
  return (
    <div className="co-sum-card">
      <div className="co-sum-hero">
        <img className="main" src="/images/agentes/hero-sala-de-comando.webp" alt="Time de agentes de IA trabalhando" />
        <div className="cap"><b>Pacote de Agentes de IA</b><small>Você conversa e aprova. Os agentes executam.</small></div>
      </div>
      <div className="co-mascots" aria-hidden="true">
        {MASCOTS.map(([file, label]) => (
          <img key={file} src={`/images/agentes/${file}.webp`} alt={label} title={label} loading="lazy" />
        ))}
      </div>
      <ul className="co-includes">
        {INCLUDES.map((item) => (<li key={item}>{I.check}<span>{item}</span></li>))}
      </ul>
      <div className="co-price">
        <div className="co-price-row"><span>Pacote de Agentes de IA</span><span>{amountLabel}</span></div>
        <div className="co-price-row"><span>Entrega digital (Academia)</span><span>Grátis</span></div>
        <div className="co-price-row total"><span>Total</span><b>{amountLabel}</b></div>
        <small>{isTest ? "Valor de teste interno." : "Pix à vista ou cartão em até 12x (parcelamento conforme o Mercado Pago)."}</small>
      </div>
      <div className="co-delivery">
        {I.grad}
        <span><strong>Entrega pela Academia:</strong> o e-mail da compra vira seu login e o produto fica liberado lá dentro, logo após a confirmação do pagamento.</span>
      </div>
    </div>
  );
}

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
    bricks: () => { create: (brick: string, container: string, settings: unknown) => Promise<MpBrickController> };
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
  const amount = isTest ? 0.97 : 397;
  const amountLabel = isTest ? "R$ 0,97" : "R$ 397,00";
  usePageMeta(isTest ? "Teste de compra — R$ 0,97" : "Finalizar compra — Pacote de Agentes de IA");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [accept, setAccept] = useState(false);
  const [method, setMethod] = useState<"pix" | "card">("pix");
  const [publicKey, setPublicKey] = useState<string | null | undefined>(() => {
    try { return sessionStorage.getItem("co_public_key") ?? undefined; } catch { return undefined; }
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pix, setPix] = useState<TransparentResult["pix"]>(null);
  const [pixSeconds, setPixSeconds] = useState(0);
  const [copied, setCopied] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [cardState, setCardState] = useState<"loading" | "ready" | "error">("loading");
  const [cardRetry, setCardRetry] = useState(0);
  const formRef = useRef({ name, email, whatsapp, accept });
  formRef.current = { name, email, whatsapp, accept };
  const brickRef = useRef<MpBrickController | null>(null);
  const pollRef = useRef<number | null>(null);
  const paymentRef = useRef<HTMLDivElement | null>(null);

  const errors = {
    name: name.trim().length < 3 ? "Informe seu nome completo." : "",
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? "Informe um e-mail válido. Ele será seu login na Academia." : "",
    whatsapp: whatsapp.replace(/\D/g, "").length < 10 ? "Informe o WhatsApp com DDD." : "",
    document: [11, 14].includes(documentNumber.replace(/\D/g, "").length) ? "" : "Informe um CPF ou CNPJ válido para gerar o Pix."
  };
  const dataValid = !errors.name && !errors.email && !errors.whatsapp;

  useEffect(() => {
    let alive = true;
    const preloaded = (window as unknown as { __checkoutConfigPromise?: Promise<{ publicKey: string | null } | null> })
      .__checkoutConfigPromise;
    const request = preloaded ?? apiGet<{ publicKey: string | null }>("/public/product/checkout/config");
    request
      .then((res) => { if (alive) setPublicKey(res?.publicKey ?? null); })
      .catch(() => { if (alive) setPublicKey((cur) => cur ?? null); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!pix) return;
    setPixSeconds(30 * 60);
    const t = window.setInterval(() => setPixSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [pix]);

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
      throw new Error("Complete seus dados e aceite os termos antes de pagar.");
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

  useEffect(() => {
    if (!publicKey) return;
    let cancelled = false;
    setCardState("loading");
    const readyTimeout = window.setTimeout(() => {
      if (!cancelled) setCardState((st) => (st === "ready" ? st : "error"));
    }, 20000);
    (async () => {
      try {
        await loadMercadoPagoSdk();
        const Mp = (window as unknown as MpGlobal).MercadoPago;
        if (!Mp || cancelled) return;
        const mp = new Mp(publicKey, { locale: "pt-BR" });
        brickRef.current = await mp.bricks().create("cardPayment", "cardPaymentBrick_container", {
          initialization: { amount },
          customization: {
            visual: {
              style: {
                theme: "default",
                customVariables: {
                  formBackgroundColor: "#ffffff",
                  baseColor: "#2563eb",
                  baseColorFirstVariant: "#06b6d4",
                  baseColorSecondVariant: "#4f46e5",
                  textPrimaryColor: "#0b1220",
                  textSecondaryColor: "#64748b",
                  inputBackgroundColor: "#fbfdff",
                  borderRadiusMedium: "10px",
                  borderRadiusLarge: "12px"
                }
              }
            },
            paymentMethods: { maxInstallments: isTest ? 1 : 12 }
          },
          callbacks: {
            onReady: () => { window.clearTimeout(readyTimeout); if (!cancelled) setCardState("ready"); },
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
                      ? "Pagamento aprovado. Liberando seu acesso na Academia…"
                      : "Pagamento em análise. Assim que confirmar, o acesso é liberado e avisamos no seu e-mail.");
                    resolve();
                  })
                  .catch((err: unknown) => {
                    setError(err instanceof Error ? err.message : "Não foi possível processar o pagamento.");
                    reject(err instanceof Error ? err : new Error("pagamento"));
                  })
                  .finally(() => setBusy(false));
              }),
            onError: () => { if (!cancelled) setCardState((st) => (st === "ready" ? st : "error")); }
          }
        });
      } catch {
        if (!cancelled) setCardState("error");
      }
    })();
    return () => { cancelled = true; window.clearTimeout(readyTimeout); brickRef.current?.unmount(); brickRef.current = null; };
  }, [publicKey, amount, isTest, submitTransparent, cardRetry]);

  function markAllTouched() {
    setTouched({ name: true, email: true, whatsapp: true, document: true });
  }

  async function payPix() {
    if (busy) return;
    markAllTouched();
    if (!dataValid || errors.document || !accept) {
      setError(!accept && dataValid && !errors.document
        ? "Aceite os termos para continuar."
        : "Confira os campos destacados e tente de novo.");
      return;
    }
    const doc = documentNumber.replace(/\D/g, "");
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
    markAllTouched();
    if (!dataValid || !accept) { setError("Complete seus dados e aceite os termos antes de pagar."); return; }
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
  const pixClock = `${String(Math.floor(pixSeconds / 60)).padStart(2, "0")}:${String(pixSeconds % 60).padStart(2, "0")}`;

  const field = (
    key: keyof typeof errors, label: string, value: string,
    onChange: (v: string) => void, props: Record<string, string> = {}, hint?: string, full = false
  ) => (
    <label className={`co-field${full ? " full" : ""}`} htmlFor={`co-${key}`}>
      <span>{label}</span>
      <input id={`co-${key}`} className={touched[key] && errors[key] ? "bad" : ""} value={value}
        onChange={(e) => onChange(e.target.value)} onBlur={() => setTouched((t) => ({ ...t, [key]: true }))}
        aria-invalid={!!(touched[key] && errors[key])} {...props} />
      {touched[key] && errors[key]
        ? <span className="co-err" role="alert">{errors[key]}</span>
        : hint ? <span className="co-hint">{hint}</span> : null}
    </label>
  );

  return (
    <div className="co">
      <TopBar />
      <main className="co-wrap">
        <h1 className="co-title">Finalizar compra{isTest ? " (teste)" : ""}</h1>
        <p className="co-sub">Pagamento processado pelo Mercado Pago, sem sair desta página. Acesso liberado na Academia após a confirmação.</p>

        <details className="co-mobile-sum">
          <summary><span>Resumo do pedido</span><b>{amountLabel}</b></summary>
          <Summary amountLabel={amountLabel} isTest={isTest} />
        </details>

        <div className="co-grid">
          <div>
            <section className="co-card" aria-labelledby="co-step1">
              <div className="co-step">
                <span className="co-step-n">1</span>
                <div><h2 id="co-step1">Seus dados</h2><p>O e-mail informado será seu login na Academia.</p></div>
              </div>
              <div className="co-fields">
                {field("name", "Nome completo", name, setName, { autoComplete: "name", placeholder: "Como no documento" }, undefined, true)}
                {field("email", "E-mail de acesso", email, setEmail, { type: "email", autoComplete: "email", placeholder: "voce@email.com" }, "Confira bem: é para este e-mail que o acesso é liberado.")}
                {field("whatsapp", "WhatsApp com DDD", whatsapp, (v) => setWhatsapp(maskPhone(v)), { autoComplete: "tel", inputMode: "tel", placeholder: "(91) 99999-9999" })}
              </div>
            </section>

            <section className="co-card" aria-labelledby="co-step2" ref={paymentRef}>
              <div className="co-step">
                <span className="co-step-n">2</span>
                <div><h2 id="co-step2">Pagamento</h2><p>Escolha como pagar. Confirmação automática.</p></div>
              </div>

              {transparentReady ? (
                <>
                  <div className="co-methods" role="radiogroup" aria-label="Forma de pagamento">
                    <button type="button" role="radio" aria-checked={method === "pix"}
                      className={`co-method${method === "pix" ? " on" : ""}`}
                      onClick={() => { setMethod("pix"); setError(null); }}>
                      <span className="tag">Aprovação imediata</span>
                      <b><span className="co-radio" />{I.bolt} Pix</b>
                      <small>{amountLabel} à vista. QR Code gerado na hora, confirmação em segundos.</small>
                    </button>
                    <button type="button" role="radio" aria-checked={method === "card"}
                      className={`co-method${method === "card" ? " on" : ""}`}
                      onClick={() => { setMethod("card"); setError(null); }}>
                      <b><span className="co-radio" />{I.card} Cartão de crédito</b>
                      <small>{isTest ? "Pagamento de teste em 1x." : "Em até 12x, conforme as condições do Mercado Pago."}</small>
                    </button>
                  </div>

                  {method === "pix" ? (
                    pix?.qrCodeBase64 ? (
                      <div className="co-pix">
                        <img src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code para pagamento Pix" />
                        <div className="co-wait"><span className="co-spin" /> Aguardando pagamento · expira em {pixClock}</div>
                        {pix.qrCode ? (
                          <>
                            <p className="co-pix-code">{pix.qrCode}</p>
                            <button type="button" className="co-copy"
                              onClick={() => { void navigator.clipboard?.writeText(pix.qrCode ?? ""); setCopied(true); }}>
                              {copied ? "Código copiado" : "Copiar código Pix"}
                            </button>
                          </>
                        ) : null}
                        <p className="co-brick-note">Assim que o Pix cair, esta página avança sozinha e o acesso é liberado na Academia.</p>
                      </div>
                    ) : (
                      <div className="co-fields">
                        {field("document", "CPF ou CNPJ", documentNumber, (v) => setDocumentNumber(maskDoc(v)),
                          { inputMode: "numeric", autoComplete: "off", placeholder: "000.000.000-00" },
                          "Exigido pelo Mercado Pago para gerar o Pix.", true)}
                      </div>
                    )
                  ) : null}
                  <div className={method === "card" ? undefined : "co-brick-hidden"} aria-hidden={method !== "card"}>
                    {method === "card" && cardState === "loading" ? (
                      <div className="co-skeleton" role="status" aria-label="Carregando formulário de cartão seguro">
                        <span className="sk sk-label" /><span className="sk sk-input" />
                        <span className="sk-row"><span className="sk sk-input" /><span className="sk sk-input" /></span>
                        <span className="sk sk-label" /><span className="sk sk-input" />
                        <span className="sk sk-btn" />
                      </div>
                    ) : null}
                    {method === "card" && cardState === "error" ? (
                      <div className="co-brick-state err" role="alert">
                        <span>Não foi possível carregar o formulário de cartão.</span>
                        <button type="button" className="co-copy" onClick={() => setCardRetry((n) => n + 1)}>Tentar de novo</button>
                        <span>Se persistir, pague no Pix ou use o checkout alternativo abaixo.</span>
                      </div>
                    ) : null}
                    <div id="cardPaymentBrick_container" className="co-brick" />
                    {method === "card" ? (
                      <p className="co-brick-note">Dados do cartão são enviados direto ao Mercado Pago e nunca passam pelo nosso servidor.</p>
                    ) : null}
                  </div>
                </>
              ) : publicKey === undefined ? (
                <div className="co-skeleton" role="status" aria-label="Carregando formas de pagamento">
                  <span className="sk-row"><span className="sk sk-method" /><span className="sk sk-method" /></span>
                </div>
              ) : (
                <p className="co-note err">O pagamento embutido está indisponível no momento. Use o botão abaixo para pagar no ambiente do Mercado Pago.</p>
              )}

              <label className="co-terms">
                <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
                <span>Concordo com o uso dos meus dados para processar a compra e entregar o produto na Academia, conforme a <a href="/privacidade">Política de Privacidade</a>.</span>
              </label>

              {transparentReady && method === "pix" && !pix ? (
                <button type="button" className="co-cta" onClick={() => void payPix()} disabled={busy}>
                  {busy ? <><span className="co-spin" /> Gerando Pix…</> : <>{I.lock} Gerar Pix de {amountLabel}</>}
                </button>
              ) : null}
              {publicKey === null ? (
                <button type="button" className="co-cta" onClick={() => void payFallbackPro()} disabled={busy}>
                  {busy ? <><span className="co-spin" /> Abrindo pagamento…</> : <>{I.lock} Pagar {amountLabel} no Mercado Pago</>}
                </button>
              ) : null}

              {notice ? <p className="co-note ok" role="status">{notice}</p> : null}
              {error ? <p className="co-note err" role="alert">{error}</p> : null}

              <div className="co-trust">
                <span>{I.shield} Compra segura</span>
                <span>{I.check} Pagamento via Mercado Pago</span>
                <span>{I.grad} Entrega na Academia</span>
              </div>
              {transparentReady ? (
                <p className="co-alt">Prefere pagar no ambiente do Mercado Pago?{" "}
                  <button type="button" onClick={() => void payFallbackPro()} disabled={busy}>Usar checkout alternativo</button>
                </p>
              ) : null}
            </section>
          </div>

          <aside className="co-summary" aria-label="Resumo do pedido">
            <Summary amountLabel={amountLabel} isTest={isTest} />
          </aside>
        </div>
      </main>

      <footer className="co-foot">
        Precisa de ajuda? Fale com a gente pelo{" "}
        <a href={WHATSAPP_GROUP_URL} target="_blank" rel="noreferrer">grupo do WhatsApp</a> ·{" "}
        <a href="/privacidade">Política de Privacidade</a> ·{" "}
        <Link to="/vendas">Voltar para a página do produto</Link>
        <br />Ederson Almeida · Pacote de Agentes de IA. Pagamentos processados pelo Mercado Pago.
      </footer>

      {transparentReady && method === "pix" && !pix ? (
        <div className="co-mobile-cta">
          <div className="row">
            <span className="val">Total no Pix<b>{amountLabel}</b></span>
            <button type="button" className="co-cta" disabled={busy}
              onClick={() => { paymentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); void payPix(); }}>
              {busy ? "Gerando…" : "Gerar Pix"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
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
    <div className="co"><TopBar /><main className="co-wrap" style={{ maxWidth: 760 }}>
      {paid ? (
        <>
          <p className="text-sm font-bold uppercase tracking-widest text-emerald-400">Pagamento confirmado</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight">Seu pacote de agentes está liberado</h1>
          <p className="mt-4 text-slate-600">
            Seu produto foi liberado na Academia, na conta do e-mail da compra. Se é seu primeiro
            acesso, crie sua senha pelo link que enviamos ao seu e-mail. Dentro do ZIP, comece pelo
            README e pelo guia de instalação da sua plataforma.
          </p>
          <a href="/academia/pacote-agentes" className="mt-8 inline-block rounded-full bg-emerald-500 px-8 py-4 text-base font-extrabold uppercase tracking-wide text-white transition hover:bg-emerald-400">
            Entrar na Academia e baixar
          </a>
          {state?.downloadAvailable && state.downloadUrl ? (
            <p className="mt-4 text-sm text-slate-500">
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
          <p className="mt-4 text-slate-600">Nenhuma cobrança foi confirmada. Você pode tentar de novo quando quiser.</p>
          <Link to="/comprar" className="mt-8 inline-block rounded-full bg-sky-500 px-8 py-4 font-extrabold uppercase tracking-wide text-white hover:bg-sky-400">
            Tentar comprar de novo
          </Link>
        </>
      ) : (
        <>
          <p className="text-sm font-bold uppercase tracking-widest text-sky-400">Aguardando confirmação</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight">Estamos confirmando seu pagamento</h1>
          <p className="mt-4 text-slate-600">
            Assim que o Mercado Pago confirmar, o download aparece aqui automaticamente e o link vai
            para o seu e-mail. Pode deixar esta página aberta.
          </p>
          <button onClick={() => void check()} className="mt-8 rounded-full border border-slate-300 px-6 py-3 font-bold hover:bg-slate-100">
            Conferir agora
          </button>
        </>
      )}
      {error ? <p className="mt-6 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p> : null}
      <p className="mt-10 text-sm text-slate-500">
        Bônus de comunidade:{" "}
        <a className="font-semibold text-emerald-400 underline" href={WHATSAPP_GROUP_URL} target="_blank" rel="noreferrer">
          entrar no grupo do WhatsApp
        </a>
        .
      </p>
    </main></div>
  );
}
