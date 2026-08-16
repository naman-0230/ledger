import { useEffect, useState } from "react";
import { checkAuthStatus } from "../../lib/auth";
import { getToken } from "../../lib/authApi";
import Login from "../../pages/Login";
import Setup from "../../pages/Setup";

export default function AuthGate({ children }) {
  const [state, setState] = useState({ loading: true });

  async function check() {
    try {
      const status = await checkAuthStatus();
      setState({ loading: false, ...status });
    } catch (err) {
      // Offline: if we have a token, assume authenticated
      const hasToken = !!getToken();
      if (hasToken) {
        setState({
          loading: false,
          authenticated: true,
          setup: true,
          totpVerified: true,
          hasToken: true,
          offline: true,
        });
      } else {
        setState({
          loading: false,
          authenticated: false,
          setup: false,
          error: err.message,
        });
      }
    }
  }

  useEffect(() => {
    check();
  }, []);

  if (state.loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--canvas)",
        }}
      >
        <div className="loader-mark">
          <i />
          <i />
          <i />
        </div>
      </div>
    );
  }

  if (!state.setup || !state.totpVerified) {
    return <Setup onSuccess={check} />;
  }

  if (!state.authenticated) {
    return <Login onSuccess={check} />;
  }

  return children;
}