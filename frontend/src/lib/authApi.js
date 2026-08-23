const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";
const TOKEN_KEY = "pulse_auth_token"; // SAME key as Pulse — shared session

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

// Helper needed by vaultLock.js
export function getAuthHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...getAuthHeaders(),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  const isJson = res.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await res.json() : await res.text();

  if (!res.ok) {
    // ─── Global 401 interceptor ──────────────────────────
    // Wrong vault PIN is also 401 — must NOT wipe user session or log out!
    if (res.status === 401) {
      const isVaultRoute =
        typeof path === "string" &&
        (path.includes("/vault-pin") ||
         path.includes("/vault/unlock") ||
         path.includes("/vault/verify") ||
         path.includes("/vault/status"));

      if (!isVaultRoute) {
        setToken(null);
        if (!window.location.pathname.includes("/login") && !window.location.pathname.includes("/setup")) {
          window.location.href = "/";
        }
      }
    }

    const msg = (isJson && data?.error) || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

export const authApi = {
  status: () => apiFetch("/auth/status"),
  setup: (password) =>
    fetch(`${API_URL}/auth/setup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    }).then((r) => r.json()),
  verifySetup: (totpCode) =>
    fetch(`${API_URL}/auth/verify-setup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ totpCode }),
    }).then((r) => r.json()),
  login: (password, totpCode, deviceLabel) =>
    apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ password, totpCode, deviceLabel }),
    }),
  logout: () => apiFetch("/auth/logout", { method: "POST" }),
};