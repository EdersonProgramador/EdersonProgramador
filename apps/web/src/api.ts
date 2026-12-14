import axios from "axios";
import type { AuthContext, AuthUser } from "@ederson-agencia/shared";
import { notifySessionExpired } from "./auth/sessionNavigation.js";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const TOKEN_KEYS: Record<AuthContext, string> = {
  agency: "ea_token_agency",
  academy: "ea_token_academy"
};
const LEGACY_TOKEN_KEY = "ea_token";

/**
 * Render/Vercel às vezes gravam só o host — sem https o browser não resolve a API.
 * A Fastify API não usa prefixo `/api`; com `VITE_API_URL=.../api` o axios monta `/api/agency/...` e dá 404.
 */
export function normalizeApiBaseUrl(raw: string | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  let url = trimmed;
  if (!/^https?:\/\//i.test(url) && !url.startsWith("//")) {
    url = `https://${url}`;
  }
  url = url.replace(/\/$/, "");
  url = url.replace(/\/api$/i, "");
  return url.replace(/\/$/, "");
}

/** API pública em produção (Render) — fallback quando VITE_API_URL não foi definido no build. */
const DEFAULT_PUBLIC_API = "https://ederson-agencia-api.onrender.com";

function isLocalDevApi(url: string): boolean {
  return /^https?:\/\/(127\.0\.0\.1|localhost):3333\/?$/i.test(url);
}

function resolveApiBaseUrl(): string {
  const configured = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);
  if (import.meta.env.DEV) {
    // Sem VITE_API_URL → proxy do Vite (VITE_DEV_API_TARGET, padrão Render).
    // localhost:3333 sem Postgres local → 500; não usar como base no browser.
    if (!configured || isLocalDevApi(configured)) return "";
    return configured;
  }
  return configured || DEFAULT_PUBLIC_API;
}

const API_BASE_URL = resolveApiBaseUrl();

const client = axios.create({
  baseURL: API_BASE_URL
});

let agencyToken: string | null = localStorage.getItem(TOKEN_KEYS.agency);
let academyToken: string | null = localStorage.getItem(TOKEN_KEYS.academy);

export function migrateLegacyAuthToken(): void {
  const legacy = localStorage.getItem(LEGACY_TOKEN_KEY);
  if (legacy && !agencyToken) {
    agencyToken = legacy;
    localStorage.setItem(TOKEN_KEYS.agency, legacy);
  }
  if (legacy) localStorage.removeItem(LEGACY_TOKEN_KEY);
}

export function getStoredToken(context: AuthContext): string | null {
  return context === "agency" ? agencyToken : academyToken;
}

export function setAuthToken(context: AuthContext, token: string | null) {
  if (context === "agency") {
    agencyToken = token;
    if (token) localStorage.setItem(TOKEN_KEYS.agency, token);
    else localStorage.removeItem(TOKEN_KEYS.agency);
  } else {
    academyToken = token;
    if (token) localStorage.setItem(TOKEN_KEYS.academy, token);
    else localStorage.removeItem(TOKEN_KEYS.academy);
  }
}

function isAcademyApiPath(url: string): boolean {
  const path = url.split("?")[0] ?? url;
  return path.startsWith("/courses");
}

function isAgencyApiPath(url: string): boolean {
  const path = url.split("?")[0] ?? url;
  // /admin/* (incl. /admin/courses) é área do admin da agência: token da agência.
  return path.startsWith("/agency") || path.startsWith("/admin/");
}

function tokenForRequest(url: string): string | null {
  // Cada realm usa só o próprio token: sem fallback cruzado entre agência e
  // academia (um token de aluno nunca vai para rota da agência e vice-versa).
  if (isAgencyApiPath(url)) return agencyToken;
  if (isAcademyApiPath(url)) return academyToken;
  const pathname = typeof window !== "undefined" ? window.location.pathname : "";
  if (pathname.startsWith("/agencia/admin/academia")) return agencyToken;
  if (pathname.startsWith("/academia") || pathname.startsWith("/cursos")) return academyToken;
  if (
    pathname.startsWith("/agencia") ||
    pathname === "/login" ||
    pathname === "/cliente/entrar" ||
    pathname === "/freelancer/entrar"
  ) {
    return agencyToken;
  }
  // Rotas públicas/ambíguas (/public, /auth/login etc.) vão sem token;
  // quem precisa de um token específico passa o header explicitamente.
  return null;
}

function realmForRequest(url: string): AuthContext | "unknown" {
  if (isAgencyApiPath(url)) return "agency";
  if (isAcademyApiPath(url)) return "academy";
  const pathname = typeof window !== "undefined" ? window.location.pathname : "";
  if (pathname.startsWith("/agencia/admin/academia")) return "agency";
  if (pathname.startsWith("/academia")) return "academy";
  if (
    pathname.startsWith("/agencia") ||
    pathname === "/login" ||
    pathname === "/cliente/entrar" ||
    pathname === "/freelancer/entrar"
  ) {
    return "agency";
  }
  return "unknown";
}

client.interceptors.request.use((config) => {
  // Header explícito (ex.: fetchAuthMe com o token do realm) nunca é sobrescrito.
  if (config.headers?.Authorization) return config;
  const url = String(config.url ?? "");
  const token = tokenForRequest(url);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

function isAxiosNetworkFailure(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  if (error.response) return false;
  const code = error.code ?? "";
  const msg = error.message ?? "";
  return code === "ERR_NETWORK" || code === "ECONNABORTED" || msg === "Network Error";
}

function networkFailureMessage(): string {
  return "Sem conexão com a API. Verifique a internet ou aguarde o servidor acordar (Render gratuito pode levar ~30s) e tente de novo.";
}

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const networkFailure = isAxiosNetworkFailure(error);
    const status = error.response?.status ?? (networkFailure ? 0 : 500);
    const data = error.response?.data;
    const message = networkFailure
      ? networkFailureMessage()
      : ((typeof data === "object" && data !== null && "message" in data && typeof data.message === "string"
          ? data.message
          : null) ??
        (typeof data === "string" ? data : null) ??
        error.message ??
        "Erro de comunicação com a API.");
    const path = String(error.config?.url ?? "");
    const isAuthAttempt = path.includes("/auth/login") || path.includes("/auth/register");
    if (status === 401 && !isAuthAttempt && typeof window !== "undefined") {
      const returnPath = `${window.location.pathname}${window.location.search}`;
      notifySessionExpired(realmForRequest(path), returnPath);
    }
    return Promise.reject(new ApiError(message, status));
  }
);

export async function fetchAuthMe(token: string): Promise<{ user: AuthUser; authContext?: AuthContext }> {
  const { data } = await client.get<{ user: AuthUser; authContext?: AuthContext }>("/auth/me", {
    headers: { Authorization: `Bearer ${token}` }
  });
  return data;
}

export async function apiGet<T>(url: string): Promise<T> {
  const { data } = await client.get<T>(url);
  return data;
}

export async function apiPost<T>(url: string, body?: unknown): Promise<T> {
  const { data } = await client.post<T>(url, body);
  return data;
}

/** Download autenticado (blob) usando o token do realm da rota. */
export async function apiDownloadBlob(url: string): Promise<Blob> {
  const { data } = await client.get<Blob>(url, { responseType: "blob" });
  return data;
}

export async function apiUploadForm<T>(url: string, form: FormData): Promise<T> {
  const { data } = await client.post<T>(url, form, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return data;
}

export async function apiPatch<T>(url: string, body?: unknown): Promise<T> {
  const { data } = await client.patch<T>(url, body);
  return data;
}

export async function apiPut<T>(url: string, body?: unknown): Promise<T> {
  const { data } = await client.put<T>(url, body);
  return data;
}

export async function apiDelete<T>(url: string): Promise<T> {
  const { data } = await client.delete<T>(url);
  return data;
}

export function apiAssetUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}

export type LoginResponse = {
  token: string;
  user: AuthUser;
  homePath: string;
  authContext?: AuthContext;
};
