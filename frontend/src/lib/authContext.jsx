import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const AuthContext = createContext(null);

const TOKEN_KEY = "ll-auth-token";
const USER_KEY = "ll-auth-user";
const API_URL_OVERRIDE_KEY = "ll-auth-api-url";
const DEFAULT_PROD_AUTH_API_URL = "https://liquidity-lens-beta.vercel.app";

function getDefaultAuthApiUrl() {
  try {
    const override = localStorage.getItem(API_URL_OVERRIDE_KEY);
    if (override) return override.replace(/\/+$/, "");
  } catch {}
  if (process.env.REACT_APP_AUTH_API_URL) {
    return process.env.REACT_APP_AUTH_API_URL.replace(/\/+$/, "");
  }
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return "http://localhost:8000";
    }
    if (host.endsWith(".vercel.app")) {
      return "";
    }
  }
  return DEFAULT_PROD_AUTH_API_URL;
}

export function AuthProvider({ children }) {
  const [authApiUrl, setAuthApiUrlState] = useState(getDefaultAuthApiUrl);
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(TOKEN_KEY) || "";
    } catch {
      return "";
    }
  });
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [backendStatus, setBackendStatus] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState("login"); // login | signup | verify

  const setAuthApiUrl = useCallback((nextUrl) => {
    const clean = String(nextUrl || "").trim().replace(/\/+$/, "");
    setAuthApiUrlState(clean);
    try {
      if (clean) localStorage.setItem(API_URL_OVERRIDE_KEY, clean);
      else localStorage.removeItem(API_URL_OVERRIDE_KEY);
    } catch {}
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken || "");
    setUser(nextUser || null);
    try {
      if (nextToken) localStorage.setItem(TOKEN_KEY, nextToken);
      else localStorage.removeItem(TOKEN_KEY);
      if (nextUser) localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
      else localStorage.removeItem(USER_KEY);
    } catch {}
  }, []);

  const buildUrl = useCallback(
    (path) => {
      const base = authApiUrl;
      if (!base && typeof window !== "undefined" && window.location.hostname.endsWith("github.io")) {
        throw new Error(
          "No Vercel Auth API URL configured yet. Click 'Configure Vercel API URL' below to connect your Vercel deployment."
        );
      }
      return `${base}${path}`;
    },
    [authApiUrl]
  );

  const apiFetch = useCallback(
    async (path, { method = "GET", body, headers = {}, skipAuth = false } = {}) => {
      const url = buildUrl(path);
      const finalHeaders = {
        "Content-Type": "application/json",
        ...headers,
      };
      if (!skipAuth && token) {
        finalHeaders.Authorization = `Bearer ${token}`;
      }
      const res = await fetch(url, {
        method,
        headers: finalHeaders,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error || data?.detail || `Request failed (${res.status})`;
        const err = new Error(msg);
        err.status = res.status;
        err.data = data;
        throw err;
      }
      return data;
    },
    [buildUrl, token]
  );

  const checkHealth = useCallback(async () => {
    try {
      if (!authApiUrl && typeof window !== "undefined" && window.location.hostname.endsWith("github.io")) {
        setBackendStatus({ ok: false, unconfigured: true });
        return null;
      }
      const res = await fetch(`${authApiUrl}/api/health`);
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setBackendStatus(data);
        return data;
      }
      setBackendStatus({ ok: false, error: `HTTP ${res.status}` });
      return null;
    } catch (err) {
      setBackendStatus({ ok: false, error: err.message });
      return null;
    }
  }, [authApiUrl]);

  // Verify stored JWT session on load
  useEffect(() => {
    if (!token) return;
    let dead = false;
    (async () => {
      try {
        const data = await apiFetch("/api/auth/me");
        if (!dead && data?.user) {
          persistSession(token, data.user);
        }
      } catch (err) {
        if (!dead && err.status === 401) {
          persistSession("", null);
        }
      }
    })();
    return () => {
      dead = true;
    };
  }, [token, apiFetch, persistSession]);

  const signup = useCallback(
    async ({ name, email, password }) => {
      setLoading(true);
      try {
        const data = await apiFetch("/api/auth/signup", {
          method: "POST",
          body: { name, email, password },
          skipAuth: true,
        });
        if (data.token && data.user) {
          persistSession(data.token, data.user);
        }
        return data;
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, persistSession]
  );

  const verifyOtp = useCallback(
    async ({ email, code, purpose = "signup" }) => {
      setLoading(true);
      try {
        const data = await apiFetch("/api/auth/verify-otp", {
          method: "POST",
          body: { email, code, purpose },
          skipAuth: true,
        });
        if (data.token && data.user) {
          persistSession(data.token, data.user);
        }
        return data;
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, persistSession]
  );

  const resendOtp = useCallback(
    async ({ email, purpose = "signup" }) => {
      return apiFetch("/api/auth/resend-otp", {
        method: "POST",
        body: { email, purpose },
        skipAuth: true,
      });
    },
    [apiFetch]
  );

  const login = useCallback(
    async ({ email, password, mode = "password" }) => {
      setLoading(true);
      try {
        const data = await apiFetch("/api/auth/login", {
          method: "POST",
          body: { email, password, mode },
          skipAuth: true,
        });
        if (data.token && data.user) {
          persistSession(data.token, data.user);
        }
        return data;
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, persistSession]
  );

  const logout = useCallback(() => {
    persistSession("", null);
  }, [persistSession]);

  const openAuthModal = useCallback((tab = "login") => {
    setModalTab(tab);
    setModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      loading,
      authApiUrl,
      setAuthApiUrl,
      backendStatus,
      checkHealth,
      signup,
      verifyOtp,
      resendOtp,
      login,
      logout,
      apiFetch,
      modalOpen,
      modalTab,
      setModalTab,
      openAuthModal,
      closeAuthModal,
    }),
    [
      user,
      token,
      loading,
      authApiUrl,
      setAuthApiUrl,
      backendStatus,
      checkHealth,
      signup,
      verifyOtp,
      resendOtp,
      login,
      logout,
      apiFetch,
      modalOpen,
      modalTab,
      openAuthModal,
      closeAuthModal,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
