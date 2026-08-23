const API = import.meta.env.VITE_API_URL;
const KEY = "vault_token";
const EXP = "vault_token_exp";

export function getVaultToken() {
  const t = sessionStorage.getItem(KEY);
  const exp = Number(sessionStorage.getItem(EXP) || 0);
  if (!t || Date.now() > exp) {
    sessionStorage.removeItem(KEY);
    sessionStorage.removeItem(EXP);
    return null;
  }
  return t;
}

export function setVaultToken(token, minutes) {
  sessionStorage.setItem(KEY, token);
  sessionStorage.setItem(EXP, String(Date.now() + minutes * 60_000));
}

export function clearVaultToken() {
  sessionStorage.removeItem(KEY);
  sessionStorage.removeItem(EXP);
}

export async function unlockVault(pin) {
  const res = await fetch(`${API}/vault-pin/unlock`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ pin }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "unlock failed");
  }
  const { token, expiresInMinutes } = await res.json();
  setVaultToken(token, expiresInMinutes);
  return token;
}

export async function vaultStatus() {
  const res = await fetch(`${API}/vault-pin/status`, { credentials: "include" });
  return res.json();
}

export async function setVaultPin(pin, currentPin = null) {
  const res = await fetch(`${API}/vault-pin/set`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ pin, currentPin }),
  });
  if (!res.ok) throw new Error((await res.json()).error || "set failed");
  return true;
}

// Auto-lock on tab hidden > 5 min
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 5 * 60_000) clearVaultToken();
});

// Attach vault token to fetch calls to /items when they touch vault
export function withVaultHeader(headers = {}) {
  const t = getVaultToken();
  return t ? { ...headers, "X-Vault-Token": t } : headers;
}