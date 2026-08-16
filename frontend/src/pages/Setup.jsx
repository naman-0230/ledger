import { useState } from "react";
import { Copy, Check, Eye, EyeOff } from "lucide-react";
import { setupPassword, verifySetup } from "../lib/auth";

export default function Setup({ onSuccess }) {
  const [step, setStep] = useState(1);
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (password !== passwordConfirm) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const res = await setupPassword(password);
      setQr(res.qr);
      setSecret(res.secret);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    setError("");
    if (totpCode.length !== 6) {
      setError("Enter the 6-digit code");
      return;
    }
    setLoading(true);
    try {
      await verifySetup(totpCode);
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message);
      setTotpCode("");
    } finally {
      setLoading(false);
    }
  }

  function copySecret() {
    navigator.clipboard.writeText(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-brand-mark">
            <i />
            <i />
            <i />
          </div>
          <span className="auth-brand-name">Daybook</span>
        </div>

        <div className="setup-steps">
          <span className={`setup-step-dot ${step === 1 ? "is-active" : "is-done"}`} />
          <span className={`setup-step-dot ${step === 2 ? "is-active" : ""}`} />
        </div>

        {step === 1 && (
          <>
            <h1 className="auth-title">Set up Daybook</h1>
            <p className="auth-subtitle">
              Create a master password. This protects everything.
            </p>

            <form className="auth-form" onSubmit={handlePasswordSubmit}>
              <div className="auth-field">
                <label className="auth-field-label">Master password</label>
                <div className="auth-input-wrap">
                  <input
                    type={showPassword ? "text" : "password"}
                    className="auth-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    autoFocus
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="auth-input-eye"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="auth-field">
                <label className="auth-field-label">Confirm password</label>
                <div className="auth-input-wrap">
                  <input
                    type={showConfirm ? "text" : "password"}
                    className="auth-input"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder="Same as above"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="auth-input-eye"
                    onClick={() => setShowConfirm(!showConfirm)}
                    tabIndex={-1}
                  >
                    {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {error && <div className="auth-error">{error}</div>}

              <button type="submit" className="auth-submit" disabled={loading}>
                {loading ? "Setting up..." : "Continue"}
              </button>
            </form>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="auth-title">Add two-factor auth</h1>
            <p className="auth-subtitle">
              Scan with Google Authenticator or any TOTP app
            </p>

            <div className="setup-qr">
              <img src={qr} alt="TOTP QR code" />
              <div className="setup-qr-hint">Can't scan? Copy this secret:</div>
              <div className="setup-secret" onClick={copySecret}>
                {secret}
              </div>
              <button
                type="button"
                onClick={copySecret}
                style={{
                  fontSize: 11,
                  color: "var(--muted)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                {copied ? <Check size={11} /> : <Copy size={11} />}
                {copied ? "Copied" : "Copy secret"}
              </button>
            </div>

            <div className="setup-warning">
              Save this secret somewhere safe. You'll need it if you lose your
              phone.
            </div>

            <form className="auth-form" onSubmit={handleVerify} style={{ marginTop: 16 }}>
              <div className="auth-field">
                <label className="auth-field-label">
                  Enter the 6-digit code to confirm
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className="auth-input auth-input-totp"
                  value={totpCode}
                  onChange={(e) =>
                    setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="000000"
                  maxLength={6}
                  autoFocus
                  autoComplete="one-time-code"
                />
              </div>

              {error && <div className="auth-error">{error}</div>}

              <button type="submit" className="auth-submit is-accent" disabled={loading}>
                {loading ? "Verifying..." : "Complete setup"}
              </button>
            </form>
          </>
        )}

        <div className="auth-footer">
          One-time setup · Same credentials as Pulse
        </div>
      </div>
    </div>
  );
}