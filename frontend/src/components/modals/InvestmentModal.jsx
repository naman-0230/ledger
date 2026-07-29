import { useState } from "react";
import { CURRENCIES } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const ASSET_TYPES = [
  { value: "stock", label: "Stock" },
  { value: "etf", label: "ETF" },
  { value: "crypto", label: "Crypto" },
  { value: "bond", label: "Bond" },
  { value: "concept", label: "Concept / lesson", hint: "Not a holding — a note" },
];

export default function InvestmentModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [assetType, setAssetType] = useState(details.assetType ?? "stock");
  const [ticker, setTicker] = useState(details.ticker ?? "");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? "USD");
  const [strategy, setStrategy] = useState(details.strategy ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  const isConcept = assetType === "concept";

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "finance",
      type: "investment",
      title,
      amount: isConcept ? null : amount,
      currency,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      details: { assetType, ticker: ticker.trim() || undefined, strategy },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Investing"
      title={
        existing ? "Update entry" : isConcept ? "New investing lesson" : "New holding"
      }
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
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>{isConcept ? "Concept / lesson" : "Asset name"}</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              isConcept
                ? "e.g. Dollar-cost averaging"
                : "e.g. Apple, S&P 500 ETF"
            }
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Type</span>
            <Dropdown
              options={ASSET_TYPES}
              value={assetType}
              onChange={setAssetType}
              fullWidth
            />
          </label>
          {!isConcept && (
            <label className="field">
              <span>Ticker (optional)</span>
              <input
                value={ticker}
                onChange={(e) => setTicker(e.target.value.toUpperCase())}
                placeholder="AAPL"
              />
            </label>
          )}
        </div>

        {!isConcept && (
          <label className="field full">
            <span>Amount invested (optional)</span>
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
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </label>
        )}

        <label className="field full">
          <span>Strategy / thesis</span>
          <textarea
            rows={3}
            value={strategy}
            onChange={(e) => setStrategy(e.target.value)}
            placeholder="Why this? What's your plan?"
          />
        </label>

        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything else worth remembering."
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}