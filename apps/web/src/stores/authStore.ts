import { create } from "zustand";
import type { AuthContext, AuthUser } from "@ederson-agencia/shared";
import {
  ApiError,
  fetchAuthMe,
  getStoredToken,
  migrateLegacyAuthToken,
  setAuthToken,
  type LoginResponse
} from "../api";
import { prefetchMyCourses } from "../courses/catalog-cache";

type RealmSession = { user: AuthUser; token: string };

type AuthState = {
  booting: boolean;
  agency: RealmSession | null;
  academy: RealmSession | null;
  profileAvatarTick: number;
  setSession: (context: AuthContext, payload: LoginResponse) => void;
  patchSession: (context: AuthContext, payload: LoginResponse) => void;
  clearSession: (context?: AuthContext) => void;
  bootstrap: () => Promise<void>;
};

async function loadRealm(context: AuthContext): Promise<RealmSession | null> {
  const token = getStoredToken(context);
  if (!token) return null;
  try {
    const data = await fetchAuthMe(token);
    return { user: data.user, token };
  } catch (err) {
    // Só 401/403 significam sessão inválida. Erro de rede, timeout ou 5xx
    // (ex.: API acordando no Render) mantém o token para tentar de novo no
    // próximo carregamento, em vez de deslogar um usuário válido.
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      setAuthToken(context, null);
    }
    return null;
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  booting: true,
  agency: null,
  academy: null,
  profileAvatarTick: 0,
  setSession: (context, payload) => {
    setAuthToken(context, payload.token);
    const session = { user: payload.user, token: payload.token };
    if (context === "agency") {
      set({ agency: session, booting: false });
    } else {
      set({ academy: session, booting: false });
      prefetchMyCourses();
    }
  },
  patchSession: (context, payload) => {
    setAuthToken(context, payload.token);
    const session = { user: payload.user, token: payload.token };
    if (context === "agency") {
      set({ agency: session, profileAvatarTick: Date.now() });
    } else {
      set({ academy: session, profileAvatarTick: Date.now() });
    }
  },
  clearSession: (context) => {
    if (!context || context === "agency") {
      setAuthToken("agency", null);
      set({ agency: null });
    }
    if (!context || context === "academy") {
      setAuthToken("academy", null);
      set({ academy: null });
    }
    set({ booting: false });
  },
  bootstrap: async () => {
    migrateLegacyAuthToken();
    const [agency, academy] = await Promise.all([loadRealm("agency"), loadRealm("academy")]);
    set({ agency, academy, booting: false });
    if (academy?.token) prefetchMyCourses();
  }
}));

/** Sessão da Agência (projetos, admin comercial). */
export function useAgencySession() {
  return useAuthStore((s) => s.agency);
}

/** Sessão da Academia (cursos matriculados). */
export function useAcademySession() {
  return useAuthStore((s) => s.academy);
}
