import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { CURRENCIES, DEFAULT_CURRENCY } from "../../lib/constants";
import { formatMoney } from "../../lib/utils";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";

const API_URL = import.meta.env.VITE_API_URL;

function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export default function TransferModal({ open, onClose, onSaved }) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [fromAccountId, setFromAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    fetch(`${API_URL}/finance/accounts?withBalance=true`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setAccounts(d.accounts?.filter((a) => !a.isArchived) ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [open]);

  const accountOptions = accounts.map((a) => ({
    value: String(a.id),
    label: a.name,
    hint: `${a.type} · ${formatMoney(Number(a.currentBalance ?? a.openingBalance ?? 0).toFixed(2), a.currency)}`,
  }));

  const fromAccount = accounts.find((a) => String(a.id) === fromAccountId);
  const toAccount = accounts.find((a) => String(a.id) === toAccountId);

  const valid =
    fromAccountId &&
    toAccountId &&
    fromAccountId !== toAccountId &&
    Number(amount) > 0;

  async function handle(e) {
    e?.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    setError("");

    try {
      const res = await fetch(`${API_URL}/finance/accounts/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromAccountId: Number(fromAccountId),
          toAccountId: Number(toAccountId),
          amount: Number(amount),
          currency,
          date,
          note: note.trim() || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Transfer failed.");
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Transfer"
      title="Move money between accounts"
      tone="emerald"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="emerald"
            onClick={handle}
            disabled={!valid || saving || loading}
          >
            {saving ? "Transferring…" : "Transfer"}
          </Button>
        </>
      }
    >
      {loading ? (
        <p className="detail-muted">Loading accounts…</p>
      ) : accounts.length < 2 ? (
        <div style={{ padding: "30px 0", textAlign: "center" }}>
          <p style={{ margin: 0 }}>You need at least 2 accounts to transfer.</p>
          <p className="detail-muted" style={{ marginTop: 4 }}>
            Create accounts under More → Accounts.
          </p>
        </div>
      ) : (
        <form onSubmit={handle} className="modal-form">
          {/* From → To with arrow */}
          <div className="transfer-accounts">
            <label className="field">
              <span>From</span>
              <Dropdown
                options={[
                  { value: "", label: "Select account…" },
                  ...accountOptions,
                ]}
                value={fromAccountId}
                onChange={setFromAccountId}
                fullWidth
              />
              {fromAccount && (
                <small className="field-hint">
                  Balance:{" "}
                  {formatMoney(
                    Number(
                      fromAccount.currentBalance ?? fromAccount.openingBalance ?? 0,
                    ).toFixed(2),
                    fromAccount.currency,
                  )}
                </small>
              )}
            </label>

            <div className="transfer-arrow">
              <ArrowRight size={18} />
            </div>

            <label className="field">
              <span>To</span>
              <Dropdown
                options={[
                  { value: "", label: "Select account…" },
                  ...accountOptions.filter((a) => a.value !== fromAccountId),
                ]}
                value={toAccountId}
                onChange={setToAccountId}
                fullWidth
              />
              {toAccount && (
                <small className="field-hint">
                  Balance:{" "}
                  {formatMoney(
                    Number(
                      toAccount.currentBalance ?? toAccount.openingBalance ?? 0,
                    ).toFixed(2),
                    toAccount.currency,
                  )}
                </small>
              )}
            </label>
          </div>

          {fromAccountId === toAccountId && fromAccountId !== "" && (
            <p className="modal-error">Cannot transfer to the same account.</p>
          )}

          {/* Amount */}
          <label className="field full">
            <span>Amount</span>
            <div className="amount-input">
              <Dropdown
                options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                value={currency}
                onChange={setCurrency}
                size="sm"
              />
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                autoFocus
                className="amount-big"
              />
            </div>
          </label>

          {/* Date */}
          <label className="field full">
            <span>Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>

          {/* Note */}
          <label className="field full">
            <span>Note (optional)</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Monthly savings, emergency fund top-up"
              maxLength={200}
            />
          </label>

          {error && <p className="modal-error">{error}</p>}
        </form>
      )}
    </ModalShell>
  );
}