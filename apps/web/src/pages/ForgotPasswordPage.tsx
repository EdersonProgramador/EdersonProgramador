import { useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, apiPost } from "../api";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const data = await apiPost<{ message: string }>("/auth/password/forgot", { email });
      setMessage(data.message || "Se este e-mail estiver cadastrado, enviaremos as instruções.");
    } catch (err) {
      const raw = err instanceof ApiError ? err.message : err instanceof Error ? err.message : "";
      setError(raw || "Não foi possível enviar agora. Tente novamente em instantes.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-3 text-center">
        <h1 className="text-3xl font-bold text-[var(--app-text)]">Recuperar senha</h1>
        <p className="text-sm text-[var(--app-text-muted)]">
          Informe o e-mail da sua conta. Se ele estiver cadastrado, você receberá um link para criar
          uma nova senha.
        </p>
      </div>

      <form className="panel space-y-4 p-6" onSubmit={onSubmit}>
        <input
          className="input"
          type="email"
          name="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="seu@email.com"
          autoComplete="email"
          required
        />

        {message ? <p className="text-sm text-emerald-500">{message}</p> : null}
        {error ? <p className="text-sm text-red-400">{error}</p> : null}

        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading ? "Enviando…" : "Enviar instruções"}
        </button>
      </form>

      <p className="text-center text-sm text-[var(--app-text-muted)]">
        <Link to="/login" className="text-brand-primary hover:underline">
          Voltar ao login
        </Link>
      </p>
    </div>
  );
}
