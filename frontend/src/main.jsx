// Global fetch interceptor for Daybook — must be the very first thing in this file,
// before any other imports, so it's installed before any component code runs.
const _fetch = window.fetch;
window.fetch = async function (input, init = {}) {
  const url = typeof input === "string" ? input : input.url;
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

  // Auto-logout on 401
  if (res.status === 401 && localStorage.getItem("pulse_auth_token")) {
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
import App from "./App.jsx";
import AuthGate from "./components/auth/AuthGate";
import "./styles/global.css";
import "./styles/auth.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthGate>
        <App />
      </AuthGate>
    </BrowserRouter>
  </React.StrictMode>
);