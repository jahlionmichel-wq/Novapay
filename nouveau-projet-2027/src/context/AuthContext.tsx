"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { DICTIONARY, Lang, TranslationKey } from "@/lib/i18n";
import type { SerializedUser } from "@/lib/auth";

export type ToastMessage = {
  message: string;
  kind: "success" | "error" | "info";
};

/* ------------------------------------------------------------------ */
/* Session token fallback (works even when cookies are blocked, e.g.   */
/* inside the embedded preview iframe).                                */
/* ------------------------------------------------------------------ */
const TOKEN_KEY = "ht_auth_token";
let memoryToken: string | null = null;

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) || memoryToken;
  } catch {
    return memoryToken;
  }
}

export function setStoredToken(token: string | null) {
  memoryToken = token;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

// Patch window.fetch once (module level => runs before any child effect)
// so every same-origin /api call carries the Authorization header.
if (typeof window !== "undefined") {
  const w = window as typeof window & { __htFetchPatched?: boolean };
  if (!w.__htFetchPatched) {
    w.__htFetchPatched = true;
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      try {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
            ? input.href
            : input.url;
        const isApi =
          url.startsWith("/api/") ||
          url.startsWith(`${window.location.origin}/api/`);
        const token = getStoredToken();
        if (isApi && token) {
          const headers = new Headers(
            init?.headers ||
              (typeof input !== "string" && !(input instanceof URL)
                ? input.headers
                : undefined)
          );
          if (!headers.has("Authorization")) {
            headers.set("Authorization", `Bearer ${token}`);
          }
          return originalFetch(input, { ...init, headers });
        }
      } catch {}
      return originalFetch(input, init);
    };
  }
}

type AuthContextValue = {
  user: SerializedUser | null;
  loading: boolean;
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: TranslationKey) => string;
  refreshUser: () => Promise<SerializedUser | null>;
  setUser: React.Dispatch<React.SetStateAction<SerializedUser | null>>;
  signOut: () => Promise<void>;
  toast: ToastMessage | null;
  showToast: (message: string, kind?: "success" | "error" | "info") => void;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  lang: "fr",
  setLang: () => {},
  t: (k) => DICTIONARY.fr[k],
  refreshUser: async () => null,
  setUser: () => {},
  signOut: async () => {},
  toast: null,
  showToast: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SerializedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<Lang>("fr");
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (message: string, kind: "success" | "error" | "info" = "success") => {
      setToast({ message, kind });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(timer);
  }, [toast]);

  const setLang = useCallback(
    (next: Lang) => {
      setLangState(next);
      try {
        localStorage.setItem("ht_lang", next);
      } catch {}
      if (user) {
        fetch("/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferred_lang: next }),
        }).catch(() => {});
      }
    },
    [user]
  );

  const t = useCallback(
    (key: TranslationKey) => DICTIONARY[lang][key] ?? DICTIONARY.fr[key],
    [lang]
  );

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        return null;
      }
      const data = await res.json();
      const nextUser: SerializedUser | null = data.user || null;
      setUser(nextUser);
      if (nextUser?.preferred_lang) {
        try {
          if (!localStorage.getItem("ht_lang")) {
            setLangState(nextUser.preferred_lang);
          }
        } catch {}
      }
      return nextUser;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("ht_lang");
      if (savedLang === "en" || savedLang === "fr") {
        setLangState(savedLang);
      }
      const params = new URLSearchParams(window.location.search);
      const ref = params.get("ref")?.trim();
      if (ref) {
        localStorage.setItem("ht_pending_ref", ref.toUpperCase());
      }
    } catch {}

    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const signOut = useCallback(async () => {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    }).catch(() => {});
    setStoredToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        lang,
        setLang,
        t,
        refreshUser,
        setUser,
        signOut,
        toast,
        showToast,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
