import { useState } from "react";
import { unlockVault } from "../../lib/vaultLock";
import { ArrowLeft, Lock } from "lucide-react";

export default function VaultPinModal({ onUnlocked, onCancel }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await unlockVault(pin);
      onUnlocked?.();
    } catch (e) {
      setErr(e.message);
      setPin(""); // Clear the input on fail
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vault-lock-overlay">
      <form className="vault-lock-card" onSubmit={submit}>
        <div className="vault-lock-icon">
          <Lock size={24} />
        </div>
        <h2>Vault locked</h2>
        <p>Enter your PIN to access sensitive documents.</p>
        
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          minLength={4}
          maxLength={8}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          placeholder="••••"
        />
        
        {err && <div className="vault-lock-error">{err === "locked" ? "Too many attempts. Try again later." : err}</div>}
        
        <div className="vault-lock-actions">
          <button type="button" className="btn btn-soft" onClick={onCancel}>
            <ArrowLeft size={14} style={{ marginRight: 6 }} /> Back
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || pin.length < 4}>
            {busy ? "Unlocking…" : "Unlock"}
          </button>
        </div>
      </form>
    </div>
  );
}