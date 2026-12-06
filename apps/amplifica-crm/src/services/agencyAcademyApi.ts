/** Chamadas à API da agência (cursos) com token `ea_token_agency` — mesmo backend do portal web. */

const TOKEN_KEY = "ea_token_agency";
const DEFAULT_API_URL = "https://ederson-agencia-api.onrender.com";

export function resolveAgencyApiUrl(path: string, production: boolean, configuredUrl?: string): string {
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("Endereço de API inválido");
  if (!production) return path;
  const base = (configuredUrl?.trim() || DEFAULT_API_URL).replace(/\/$/, "").replace(/\/api$/i, "");
  return `${base}${path}`;
}

export class AgencyAcademyApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function parseError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data && typeof data.message === "string") return data.message;
  } catch {
    /* ignore */
  }
  return res.statusText || "Erro na API";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = typeof localStorage !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init?.body ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((init?.headers as Record<string, string>) ?? {}),
  };

  const url = resolveAgencyApiUrl(path, import.meta.env.PROD, import.meta.env.VITE_AGENCY_API_URL);
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    throw new AgencyAcademyApiError(await parseError(res), res.status);
  }
  if (res.status === 204) return undefined as T;
  if (!res.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    throw new AgencyAcademyApiError("A API da agência retornou uma resposta inesperada. Tente novamente.", res.status);
  }
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path, { method: "GET" });
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: "POST", body: body !== undefined ? JSON.stringify(body) : undefined });
}

export function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: "PATCH", body: body !== undefined ? JSON.stringify(body) : undefined });
}

export function apiDelete<T>(path: string): Promise<T> {
  return request<T>(path, { method: "DELETE" });
}
