import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { CURRENCIES } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const CATEGORY_SUGGESTIONS = [
  "food",
  "transport",
  "rent",
  "utilities",
  "shopping",
  "health",
  "entertainment",
  "gift",
  "salary",
  "freelance",
  "other",
];

export default function TransactionModal({
  open,
  onClose,
  onSaved,
  existing,
  presetType,
}) {
  const [type, setType] = useState(existing?.type ?? presetType ?? "expense");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? "USD");
  const [category, setCategory] = useState(existing?.details?.category ?? "");
  const [date, setDate] = useState(
    existing?.dueDate ?? new Date().toISOString().slice(0, 10),
  );
  const [note, setNote] = useState(existing?.note ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim() || !amount) return;
    const ok = await save({
      section: "finance",
      type,
      title,
      amount,
      currency,
      dueDate: date,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      details: { category },
      tags: category ? [category] : [],
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Ledger entry"
      title={existing ? `Edit ${type}` : `Log ${type}`}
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
            disabled={saving || !title.trim() || !amount}
          >
            {saving ? "Saving…" : existing ? "Save" : `Log ${type}`}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <div className="type-toggle">
          <button
            type="button"
            className={type === "income" ? "type-active income" : "type-btn"}
            onClick={() => setType("income")}
          >
            <ArrowDownLeft size={14} /> Income
          </button>
          <button
            type="button"
            className={type === "expense" ? "type-active expense" : "type-btn"}
            onClick={() => setType("expense")}
          >
            <ArrowUpRight size={14} /> Expense
          </button>
        </div>

        <label className="field full amount-field">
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
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              autoFocus
              className="amount-big"
            />
          </div>
        </label>

        <label className="field full">
          <span>What was it for?</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              type === "income" ? "e.g. Freelance project" : "e.g. Groceries"
            }
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Category</span>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="food, rent, salary…"
              list="cat-suggestions"
            />
            <datalist id="cat-suggestions">
              {CATEGORY_SUGGESTIONS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>

        <label className="field full">
          <span>Note (optional)</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}