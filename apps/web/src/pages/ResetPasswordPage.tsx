import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError, apiPost } from "../api";

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") || "").trim();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (password.length < 8) {
      setError("A nova senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("As senhas não conferem.");
      return;
    }

    setLoading(true);
    try {
      const data = await apiPost<{ message: string }>("/auth/password/reset", {
        token,
        password
      });
      setMessage(data.message || "Senha redefinida. Entre com a nova senha.");
    } catch (err) {
      const raw = err instanceof ApiError ? err.message : err instanceof Error ? err.message : "";
      setError(raw || "Não foi possível redefinir a senha. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="mx-auto max-w-md space-y-6 text-center">
        <h1 className="text-3xl font-bold text-[var(--app-text)]">Link inválido</h1>
        <p className="text-sm text-[var(--app-text-muted)]">
          Este link de redefinição está incompleto. Solicite um novo e-mail de recuperação.
        </p>
        <p className="text-sm">
          <Link to="/recuperar-senha" className="text-brand-primary hover:underline">
            Solicitar novo link
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-3 text-center">
        <h1 className="text-3xl font-bold text-[var(--app-text)]">Criar nova senha</h1>
        <p className="text-sm text-[var(--app-text-muted)]">
          Escolha uma nova senha com pelo menos 8 caracteres. O link vale por 1 hora e só pode ser
          usado uma vez.
        </p>
      </div>

      <form className="panel space-y-4 p-6" onSubmit={onSubmit}>
        <input
          className="input"
          type="password"
          name="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Nova senha (mín. 8)"
          minLength={8}
          autoComplete="new-password"
          required
        />
        <input
          className="input"
          type="password"
          name="confirm"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          placeholder="Confirme a nova senha"
          minLength={8}
          autoComplete="new-password"
          required
        />

        {message ? <p className="text-sm text-emerald-500">{message}</p> : null}
        {error ? <p className="text-sm text-red-400">{error}</p> : null}

        {message ? (
          <Link to="/login" className="btn-primary flex w-full items-center justify-center">
            Entrar com a nova senha
          </Link>
        ) : (
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? "Salvando…" : "Definir nova senha"}
          </button>
        )}
      </form>

      <p className="text-center text-sm text-[var(--app-text-muted)]">
        <Link to="/login" className="text-brand-primary hover:underline">
          Voltar ao login
        </Link>
      </p>
    </div>
  );
}
