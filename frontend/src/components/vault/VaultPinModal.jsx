import { useState } from "react";
import { ArrowLeft, Lock } from "lucide-react";
import { unlockVault } from "../../lib/vaultLock";

export default function VaultPinModal({ onUnlocked, onCancel }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (busy || pin.length < 4) return;

    setBusy(true);
    setErr(null);

    try {
      await unlockVault(pin);
      onUnlocked?.();
    } catch (e) {
      // Stay on modal — never navigate away / never clear Daybook session
      if (e.code === "locked") {
        setErr("Too many attempts. Vault PIN locked for 15 minutes.");
      } else if (e.code === "session") {
        setErr("Your Daybook session expired. Log in again.");
      } else {
        setErr(e.message === "Wrong PIN" || e.code === "wrong_pin"
          ? "Wrong PIN. Try again."
          : (e.message || "Unlock failed"));
      }
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  function handleBack(e) {
    e.preventDefault();
    e.stopPropagation();
    // Parent must pass real home navigation (LifeHub selectView)
    if (typeof onCancel === "function") onCancel();
  }

  return (
    <div className="vault-lock-overlay" role="dialog" aria-modal="true">
      <form className="vault-lock-card" onSubmit={submit}>
        <div className="vault-lock-icon">
          <Lock size={22} />
        </div>
        <h2>Vault locked</h2>
        <p>Enter your 4–8 digit PIN to view sensitive items.</p>

        <input
          type="password"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          minLength={4}
          maxLength={8}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
          placeholder="••••"
          disabled={busy}
        />

        {err && <div className="vault-lock-error">{err}</div>}

        <div className="vault-lock-actions">
          <button type="button" className="btn btn-soft" onClick={handleBack} disabled={busy}>
            <ArrowLeft size={14} /> Back
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || pin.length < 4}
          >
            {busy ? "Unlocking…" : "Unlock"}
          </button>
        </div>
      </form>
    </div>
  );
}