import { useState } from "react";
import { CURRENCIES, SKINCARE_CATEGORIES } from "../../lib/constants";
import { daysSinceDate } from "../../lib/utils";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const STATUS_OPTIONS = [
  { value: "want to", label: "Want to try" },
  { value: "in progress", label: "Currently using" },
  { value: "finished", label: "Finished / empty" },
];

const REPURCHASE_OPTIONS = [
  { value: "yes", label: "Yes, would repurchase" },
  { value: "no", label: "No, wouldn't repurchase" },
  { value: "maybe", label: "Maybe, undecided" },
];

export default function SkincareModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [brand, setBrand] = useState(details.brand ?? "");
  const [category, setCategory] = useState(details.category ?? "cleanser");
  const [status, setStatus] = useState(existing?.status ?? "want to");
  const [purchaseDate, setPurchaseDate] = useState(details.purchaseDate ?? "");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? "USD");
  const [repurchase, setRepurchase] = useState(details.repurchase ?? "maybe");
  const [note, setNote] = useState(existing?.note ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  const daysUsed = purchaseDate ? daysSinceDate(purchaseDate) : null;
  const isFinished = status === "finished";
  const isOwned = status === "in progress" || status === "finished";

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "wishlist",
      type: "skincare",
      title,
      status,
      amount: amount || null,
      currency,
      note: note.trim() || null,
      details: {
        brand,
        category,
        purchaseDate: purchaseDate || undefined,
        repurchase: isFinished ? repurchase : undefined,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Cosmetics & care"
      title={existing ? "Update product" : "New product"}
      tone="orange"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="orange"
            onClick={handle}
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add product"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <div className="form-grid">
          <label className="field">
            <span>Product name</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Vitamin C serum"
              autoFocus
            />
          </label>
          <label className="field">
            <span>Brand</span>
            <input
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g. The Ordinary"
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Category</span>
            <Dropdown
              options={SKINCARE_CATEGORIES.map((c) => ({
                value: c,
                label: c.charAt(0).toUpperCase() + c.slice(1),
              }))}
              value={category}
              onChange={setCategory}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Status</span>
            <Dropdown
              options={STATUS_OPTIONS}
              value={status}
              onChange={setStatus}
              fullWidth
            />
          </label>
        </div>

        {isOwned && (
          <div className="form-grid">
            <label className="field">
              <span>Purchase date</span>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
              {daysUsed !== null && daysUsed >= 0 && (
                <small className="field-hint">
                  In use for {daysUsed} day{daysUsed === 1 ? "" : "s"}
                </small>
              )}
            </label>
            <label className="field">
              <span>Price paid</span>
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
          </div>
        )}

        {isFinished && (
          <label className="field full">
            <span>Would you repurchase?</span>
            <Dropdown
              options={REPURCHASE_OPTIONS}
              value={repurchase}
              onChange={setRepurchase}
              fullWidth
            />
          </label>
        )}

        <label className="field full">
          <span>Notes on how it worked for you</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Skin type, results, side effects…"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}