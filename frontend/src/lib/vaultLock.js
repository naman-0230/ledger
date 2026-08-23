// Fixed: Import from authapi instead of the hallucinated "./api"
import { getAuthHeaders } from "./authApi";

const API = import.meta.env.VITE_API_URL || "http://localhost:4000";

// Memory only — unlock dies on full page reload (by design)
let memToken = null;
let tokenExp = 0;

export function getVaultToken() {
  if (!memToken || Date.now() > tokenExp) {
    clearVaultToken();
    return null;
  }
  return memToken;
}

export function setVaultToken(token, minutes = 10) {
  memToken = token;
  tokenExp = Date.now() + minutes * 60_000;
}

export function clearVaultToken() {
  memToken = null;
  tokenExp = 0;
}

async function vaultFetch(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...getAuthHeaders(), // Bearer token — required
    ...(options.headers || {}),
  };

  const res = await fetch(`${API}${path}`, {
    ...options,
    headers,
    // do NOT use apiFetch here — we handle 401 ourselves for PIN errors
  });

  return res;
}

export async function vaultStatus() {
  const res = await vaultFetch("/vault-pin/status");
  if (res.status === 401) {
    // Real session dead only if auth middleware rejected — surface clearly
    const err = new Error("session");
    err.code = "session";
    throw err;
  }
  if (!res.ok) throw new Error("status_failed");
  return res.json();
}

export async function unlockVault(pin) {
  const res = await vaultFetch("/vault-pin/unlock", {
    method: "POST",
    body: JSON.stringify({ pin }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    // wrong PIN / locked — NOT a Daybook logout
    const err = new Error(data.error || "Wrong PIN");
    err.code = data.error === "locked" ? "locked" : "wrong_pin";
    err.attempts = data.attempts;
    err.until = data.until;
    throw err;
  }

  setVaultToken(data.token, data.expiresInMinutes ?? 10);
  return data.token;
}

export async function setVaultPin(pin, currentPin = null) {
  const res = await vaultFetch("/vault-pin/set", {
    method: "POST",
    body: JSON.stringify({ pin, currentPin }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not set PIN");
  return true;
}

// Auto-lock after tab hidden 3+ minutes
let hiddenAt = 0;
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAt = Date.now();
    } else if (hiddenAt && Date.now() - hiddenAt > 3 * 60_000) {
      clearVaultToken();
    }
  });
}

export function withVaultHeader(headers = {}) {
  const t = getVaultToken();
  return t ? { ...headers, "X-Vault-Token": t } : headers;
}