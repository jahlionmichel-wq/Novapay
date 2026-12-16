"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { DICTIONARY, Lang, TranslationKey } from "@/lib/i18n";
import type { SerializedUser } from "@/lib/auth";

export type ToastMessage = {
  message: string;
  kind: "success" | "error" | "info";
};

/* ------------------------------------------------------------------ */
/* Session token transport                                             */
/* The token is kept in memory (+ localStorage when available) and     */
/* sent with every /api call as a header AND a `_t` query parameter,   */
/* so the session works even if cookies, storage or custom headers     */
/* are blocked / stripped by the hosting environment.                  */
/* ------------------------------------------------------------------ */
const TOKEN_KEY = "ht_auth_token";
const TOKEN_HEADER = "x-ht-token";
let memoryToken: string | null = null;

export function getStoredToken(): string | null {
  if (memoryToken) return memoryToken;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  memoryToken = token;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

if (typeof window !== "undefined") {
  const w = window as typeof window & { __htFetchPatched?: boolean };
  if (!w.__htFetchPatched) {
    w.__htFetchPatched = true;
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      try {
        const token = getStoredToken();
        if (token) {
          const urlStr =
            typeof input === "string"
              ? input
              : input instanceof URL
              ? input.href
              : input.url;
          // window.location.href works even for opaque (sandboxed) origins.
          const base = new URL(window.location.href);
          const u = new URL(urlStr, base);
          const isApi = u.host === base.host && u.pathname.startsWith("/api/");
          if (isApi) {
            const headers = new Headers(
              init?.headers ||
                (typeof input !== "string" && !(input instanceof URL)
                  ? input.headers
                  : undefined)
            );
            if (!headers.has(TOKEN_HEADER)) headers.set(TOKEN_HEADER, token);
            if (!u.searchParams.has("_t")) u.searchParams.set("_t", token);
            const newUrl = u.pathname + u.search;
            if (typeof input === "string" || input instanceof URL) {
              return originalFetch(newUrl, { ...init, headers });
            }
            return originalFetch(new Request(newUrl, input), { ...init, headers });
          }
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

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: React.ReactNode;
  initialUser?: SerializedUser | null;
}) {
  const [user, setUser] = useState<SerializedUser | null>(initialUser);
  const [loading, setLoading] = useState(!initialUser);
  const [lang, setLangState] = useState<Lang>(
    initialUser?.preferred_lang === "en" ? "en" : "fr"
  );
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const userRef = useRef<SerializedUser | null>(initialUser);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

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
      if (userRef.current) {
        fetch("/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferred_lang: next }),
        }).catch(() => {});
      }
    },
    []
  );

  const t = useCallback(
    (key: TranslationKey) => DICTIONARY[lang][key] ?? DICTIONARY.fr[key],
    [lang]
  );

  /**
   * Re-validate the session. Only a definitive server answer (200 / 401)
   * changes the logged-in state: network errors or gateway responses keep
   * the current user instead of kicking them back to the login page.
   */
  const refreshUser = useCallback(async (): Promise<SerializedUser | null> => {
    try {
      const res = await fetch("/api/auth", { cache: "no-store" });
      if (res.status === 401) {
        setUser(null);
        return null;
      }
      if (!res.ok) return userRef.current;

      const data = await res.json().catch(() => null);
      if (!data || typeof data !== "object" || !("user" in data)) {
        return userRef.current;
      }
      const next: SerializedUser | null = data.user || null;
      setUser(next);
      if (next?.preferred_lang) {
        try {
          if (!localStorage.getItem("ht_lang")) setLangState(next.preferred_lang);
        } catch {}
      }
      return next;
    } catch {
      return userRef.current;
    }
  }, []);

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("ht_lang");
      if (savedLang === "en" || savedLang === "fr") setLangState(savedLang);
    } catch {}

    try {
      const url = new URL(window.location.href);
      const t = url.searchParams.get("_t");
      if (t) {
        setStoredToken(t);
        url.searchParams.delete("_t");
        try {
          window.history.replaceState(
            window.history.state,
            "",
            url.pathname + url.search + url.hash
          );
        } catch {}
      }
      const ref = url.searchParams.get("ref")?.trim();
      if (ref) {
        try {
          localStorage.setItem("ht_pending_ref", ref.toUpperCase());
        } catch {}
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
