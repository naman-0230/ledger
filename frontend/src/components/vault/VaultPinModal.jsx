import { useState } from "react";
import { unlockVault } from "../../lib/vaultLock";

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
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vault-lock-overlay">
      <form className="vault-lock-card" onSubmit={submit}>
        <h2>Vault locked</h2>
        <p>Enter your Vault PIN to view sensitive items.</p>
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
        {err && <div className="vault-lock-error">{err}</div>}
        <div className="vault-lock-actions">
          <button type="button" onClick={onCancel}>Back</button>
          <button type="submit" disabled={busy || pin.length < 4}>
            {busy ? "Unlocking…" : "Unlock"}
          </button>
        </div>
      </form>
    </div>
  );
}