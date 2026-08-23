const API = import.meta.env.VITE_API_URL;

// Store in memory, NOT sessionStorage. Survives navigation, but wipes on Refresh.
let memToken = null;
let tokenExp = 0;

export function getVaultToken() {
  if (!memToken || Date.now() > tokenExp) {
    clearVaultToken();
    return null;
  }
  return memToken;
}

export function setVaultToken(token, minutes) {
  memToken = token;
  tokenExp = Date.now() + minutes * 60_000;
}

export function clearVaultToken() {
  memToken = null;
  tokenExp = 0;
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
    throw new Error(err.error || "Unlock failed");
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
  if (!res.ok) throw new Error((await res.json()).error || "Set failed");
  return true;
}

// Auto-lock if the user leaves the tab/minimizes the app for > 3 minutes
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    hiddenAt = Date.now();
  } else {
    if (hiddenAt && Date.now() - hiddenAt > 3 * 60_000) {
      clearVaultToken();
      // Force a reload to trigger the lock screen if they are currently on the vault page
      if (window.location.hash.includes("vault") || window.location.pathname.includes("vault")) {
        window.location.reload(); 
      }
    }
    hiddenAt = 0;
  }
});

// Attach vault token to fetch calls to /items when they touch vault
export function withVaultHeader(headers = {}) {
  const t = getVaultToken();
  return t ? { ...headers, "X-Vault-Token": t } : headers;
}