// Global fetch interceptor for Daybook — must be the very first thing in this file,
// before any other imports, so it's installed before any component code runs.
const _fetch = window.fetch;
window.fetch = async function (input, init = {}) {
  const url = typeof input === "string" ? input : (input && input.url ? input.url : "");
  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";
  const isBackendCall = url && (url.startsWith(API_URL) || url.startsWith("/"));

  if (isBackendCall) {
    const token = localStorage.getItem("pulse_auth_token");
    if (token) {
      init.headers = {
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
      };
    }
  }

  const res = await _fetch(input, init);

  // ─── Auto-logout on 401 (EXCEPT for Vault PIN attempts/checks) ───
  const isVaultRoute =
    typeof url === "string" &&
    (url.includes("/vault-pin") ||
     url.includes("/vault/unlock") ||
     url.includes("/vault/verify") ||
     url.includes("/vault/status"));

  if (res.status === 401 && !isVaultRoute && localStorage.getItem("pulse_auth_token")) {
    localStorage.removeItem("pulse_auth_token");
    if (!window.__DAYBOOK_AUTH_RELOAD_GUARD) {
      window.__DAYBOOK_AUTH_RELOAD_GUARD = true;
      window.location.reload();
    }
  }

  return res;
};

import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App.jsx";
import AuthGate from "./components/auth/AuthGate";
import "./styles/global.css";
import "./styles/auth.css";

// ─── React Query client with sensible defaults ─────────────
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data stays "fresh" for 2 minutes — no re-fetch on focus/mount during this window
      staleTime: 2 * 60 * 1000,
      // Cache persists for 10 minutes even if no component uses it
      gcTime: 10 * 60 * 1000,
      // Don't refetch when window regains focus (personal app, single user)
      refetchOnWindowFocus: false,
      // Retry once on failure
      retry: 1,
      // Don't throw errors — handle in components
      throwOnError: false,
    },
    mutations: {
      // Retry mutations once
      retry: 1,
    },
  },
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <AuthGate>
          <App />
        </AuthGate>
      </QueryClientProvider>
    </BrowserRouter>
  </React.StrictMode>,
);