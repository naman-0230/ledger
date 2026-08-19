import { ArrowDownLeft, ArrowUpRight, Paperclip, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import CategoryPicker from "../shared/CategoryPicker";
import AccountPicker from "../shared/AccountPicker";
import PersonPicker from "../shared/PersonPicker";
import DeleteForeverPopover from "../shared/DeleteForeverPopover";
import { CURRENCIES, DEFAULT_CURRENCY } from "../../lib/constants";
import { useDefaultCurrency } from "../../hooks/useSettings";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const API_URL = import.meta.env.VITE_API_URL;

const RECURRENCE_OPTIONS = [
  { value: "", label: "Doesn't repeat" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function newSplitId() {
  return `sp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export default function TransactionModal({ open, onClose, onSaved, existing, presetType }) {
  const defaultCurrency = useDefaultCurrency();
  const [type, setType] = useState(existing?.type ?? presetType ?? "expense");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? defaultCurrency);
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? null);
  const [accountId, setAccountId] = useState(existing?.accountId ?? null);
  const [date, setDate] = useState(existing?.dueDate ?? todayISO());
  const [note, setNote] = useState(existing?.note ?? "");
  const [isRefund, setIsRefund] = useState(existing?.isRefund ?? false);
  const [recurrence, setRecurrence] = useState(existing?.recurrence ?? "");
  const [linkedPersonId, setLinkedPersonId] = useState(
    existing?.details?.linkedPersonId ?? null,
  );
  const [splitEnabled, setSplitEnabled] = useState(
    Boolean(existing?.details?.splits?.length),
  );
  const [splits, setSplits] = useState(() => {
    const existingSplits = existing?.details?.splits ?? [];
    return existingSplits.map((s) => ({
      id: s.id ?? newSplitId(),
      categoryId: s.categoryId ?? null,
      amount: s.amount ?? "",
      note: s.note ?? "",
    }));
  });

  const [deleteOpen, setDeleteOpen] = useState(false);
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  // Sum of splits must equal total amount
  const splitSum = splits.reduce((sum, s) => sum + Number(s.amount || 0), 0);
  const splitDelta = Number(amount || 0) - splitSum;
  const splitsValid = splits.every((s) => s.categoryId && Number(s.amount) > 0);

  function addSplit() {
    // Auto-fill amount with remainder if any
    const remainder = Math.max(0, splitDelta);
    setSplits([
      ...splits,
      {
        id: newSplitId(),
        categoryId: null,
        amount: remainder > 0 ? remainder.toFixed(2) : "",
        note: "",
      },
    ]);
  }

  function updateSplit(id, patch) {
    setSplits(splits.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function removeSplit(id) {
    setSplits(splits.filter((s) => s.id !== id));
  }

  async function handle(e) {
    e?.preventDefault();
    if (!title.trim() || !amount) return;

    // Build details
    const details = {};
    if (linkedPersonId) details.linkedPersonId = linkedPersonId;
    if (splitEnabled && splits.length > 0 && splitsValid) {
      details.splits = splits.map((s) => ({
        id: s.id,
        categoryId: s.categoryId,
        amount: Number(s.amount).toFixed(2),
        note: s.note.trim() || undefined,
      }));
    }

    const ok = await save({
      section: "finance",
      type,
      title,
      amount,
      currency,
      dueDate: date,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      categoryId,
      accountId,
      isRefund,
      recurrence: recurrence || null,
      recurrenceInterval: 1,
      details,
      tags: [],
    });
    if (ok) onClose();
  }

  async function handleHardDelete() {
    if (!existing) return;
    try {
      const res = await fetch(`${API_URL}/items/${existing.id}/hard`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setDeleteOpen(false);
      await onSaved();
      onClose();
    } catch {
      alert("Could not delete. Try again.");
    }
  }

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        eyebrow={existing?.id ? "Edit transaction" : "New transaction"}
        title={existing?.id ? `Edit ${type}` : `Log ${type}`}
        tone="emerald"
        size="lg"
        footer={
          <>
            {existing?.id && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ marginRight: "auto", color: "var(--warn)" }}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 size={12} /> Delete forever
              </button>
            )}
            <Button variant="soft" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              tone="emerald"
              onClick={handle}
              disabled={
                saving ||
                !title.trim() ||
                !amount ||
                (splitEnabled && (!splitsValid || Math.abs(splitDelta) > 0.01))
              }
            >
              {saving ? "Saving…" : existing?.id ? "Save" : `Log ${type}`}
            </Button>
          </>
        }
      >
        <form onSubmit={handle} className="modal-form">
          {/* Type toggle */}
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

          {/* Refund toggle */}
          <label className="refund-toggle">
            <input
              type="checkbox"
              checked={isRefund}
              onChange={(e) => setIsRefund(e.target.checked)}
            />
            <RotateCcw size={12} />
            <span>
              This is a refund
              <small>
                {type === "expense"
                  ? "A refund on an expense counts as income back to you."
                  : "A refund of income you had (rare)."}
              </small>
            </span>
          </label>

          {/* Amount */}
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

          {/* What for */}
          <label className="field full">
            <span>What was it for?</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === "income"
                  ? "e.g. Freelance project"
                  : "e.g. Groceries at HDFC store"
              }
            />
          </label>

          {/* Category + Account */}
          <div className="form-grid">
            <label className="field">
              <span>Category</span>
              <CategoryPicker
                value={categoryId}
                onChange={setCategoryId}
                transactionType={type}
                disabled={splitEnabled}
              />
              {splitEnabled && (
                <small className="field-hint">
                  Disabled — using split categories below.
                </small>
              )}
            </label>
            <label className="field">
              <span>Account</span>
              <AccountPicker value={accountId} onChange={setAccountId} />
            </label>
          </div>

          {/* Splits (advanced — collapsed by default) */}
          <div className="field full">
            <label className="toggle-line">
              <input
                type="checkbox"
                checked={splitEnabled}
                onChange={(e) => {
                  setSplitEnabled(e.target.checked);
                  if (e.target.checked && splits.length === 0) {
                    setSplits([
                      { id: newSplitId(), categoryId: null, amount: "", note: "" },
                    ]);
                  }
                }}
              />
              <div className="toggle-line-text">
                <strong>Split across multiple categories</strong>
                <small>
                  e.g. one Amazon order = ₹500 electronics + ₹200 books
                </small>
              </div>
            </label>

            {splitEnabled && (
              <div className="split-list">
                {splits.map((s) => (
                  <div key={s.id} className="split-row">
                    <div className="split-cat">
                      <CategoryPicker
                        value={s.categoryId}
                        onChange={(v) => updateSplit(s.id, { categoryId: v })}
                        transactionType={type}
                      />
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      value={s.amount}
                      onChange={(e) => updateSplit(s.id, { amount: e.target.value })}
                      placeholder="0.00"
                      className="split-amount"
                    />
                    <button
                      type="button"
                      className="row-icon"
                      onClick={() => removeSplit(s.id)}
                      aria-label="Remove split"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="split-add-btn"
                  onClick={addSplit}
                >
                  <Plus size={12} /> Add split
                </button>

                <div
                  className={`split-total ${Math.abs(splitDelta) > 0.01 ? "mismatch" : "match"}`}
                >
                  <span>Split total:</span>
                  <b>
                    {splitSum.toFixed(2)} / {Number(amount || 0).toFixed(2)}
                  </b>
                  {Math.abs(splitDelta) > 0.01 && (
                    <em>
                      {splitDelta > 0
                        ? `${splitDelta.toFixed(2)} unallocated`
                        : `${Math.abs(splitDelta).toFixed(2)} over`}
                    </em>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Date + Recurrence */}
          <div className="form-grid">
            <label className="field">
              <span>Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Repeats</span>
              <Dropdown
                options={RECURRENCE_OPTIONS}
                value={recurrence}
                onChange={setRecurrence}
                fullWidth
              />
            </label>
          </div>

          {/* Linked person */}
          <label className="field full">
            <span>Linked to person (optional)</span>
            <PersonPicker value={linkedPersonId} onChange={setLinkedPersonId} />
            <small className="field-hint">
              Useful for shared meals, rent split, etc.
            </small>
          </label>

          {/* Note */}
          <label className="field full">
            <span>Note (optional)</span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Any extra context…"
            />
          </label>

          {/* Attachment hint */}
          {existing?.id && (
            <p className="field-hint" style={{ padding: "8px 0" }}>
              <Paperclip size={11} style={{ verticalAlign: "-1px" }} /> Receipts &
              attachments can be added on the item's detail page after saving.
            </p>
          )}

          {error && <p className="modal-error">{error}</p>}
        </form>
      </ModalShell>

      {deleteOpen && (
        <DeleteForeverPopover
          title="Delete this transaction forever?"
          message="This transaction will be permanently removed. All account balances will be recalculated."
          onConfirm={handleHardDelete}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
    </>
  );
}