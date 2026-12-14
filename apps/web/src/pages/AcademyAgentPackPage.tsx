import { useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, apiDownloadBlob } from "../api";

export function AcademyAgentPackPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function download() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await apiDownloadBlob("/courses/pacote-agentes-ia/download");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "pacote-agentes-ederson-almeida-v1.zip";
      a.click();
      URL.revokeObjectURL(url);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível baixar agora. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-sky-600">Produto digital · Academia</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Pacote de Agentes de IA</h1>
        <p className="mt-3 text-sm font-medium leading-relaxed text-slate-500 sm:text-base">
          Seu produto está liberado nesta conta, vinculada ao e-mail da compra. Baixe o ZIP e instale os
          agentes na plataforma que preferir: Claude, Cursor, Muse ou OpenBot.
        </p>
      </div>

      <img
        src="/images/agentes/hero-sala-de-comando.webp"
        alt="Time de agentes de IA trabalhando"
        className="w-full rounded-3xl border border-slate-200 object-cover"
        loading="lazy"
      />

      <div className="panel space-y-4 rounded-3xl p-6 sm:p-8">
        <h2 className="text-lg font-bold text-slate-900">Download do produto</h2>
        <p className="text-sm leading-relaxed text-slate-500">
          Dentro do ZIP, comece pelo <strong>README</strong> e pelo guia de instalação da sua plataforma.
          Guarde o arquivo: ele é a sua cópia do produto, e você pode baixar de novo aqui quando precisar.
        </p>
        <button
          type="button"
          onClick={() => void download()}
          disabled={busy}
          className="btn-primary inline-flex min-h-12 items-center px-8 text-sm font-extrabold uppercase tracking-wide disabled:opacity-50"
        >
          {busy ? "Preparando download…" : "Baixar o pacote de agentes (ZIP)"}
        </button>
        {done ? <p className="text-sm font-semibold text-emerald-600">Download iniciado. Bom trabalho com seus agentes!</p> : null}
        {error ? <p className="text-sm font-bold text-rose-600">{error}</p> : null}
      </div>

      <p className="text-sm text-slate-500">
        <Link to="/academia" className="font-semibold text-sky-600 underline">← Voltar para Meus cursos</Link>
      </p>
    </div>
  );
}
