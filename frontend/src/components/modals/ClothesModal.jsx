import { useState } from "react";
import { CLOTHES_CATEGORIES, CURRENCIES } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const CAT_LABELS = {
  upper: "Upper wear",
  lower: "Lower wear",
  shoes: "Shoes",
  accessories: "Accessories",
};

const PRIORITY_OPTIONS = [
  { value: "must", label: "Must-have", hint: "Priority buy" },
  { value: "someday", label: "Someday", hint: "No rush" },
];

const STATUS_OPTIONS = [
  { value: "want to", label: "Want to buy" },
  { value: "received", label: "Owned / received" },
];

export default function ClothesModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [category, setCategory] = useState(details.category ?? "upper");
  const [priority, setPriority] = useState(details.priority ?? "someday");
  const [status, setStatus] = useState(existing?.status ?? "want to");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? "USD");
  const [link, setLink] = useState(details.link ?? "");
  const [imageUrl, setImageUrl] = useState(details.imageUrl ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "wishlist",
      type: "clothes",
      title,
      status,
      amount: amount || null,
      currency,
      note: note.trim() || null,
      details: {
        category,
        priority,
        link: link.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Closet"
      title={
        existing ? "Update item" : `New ${CAT_LABELS[category].toLowerCase()}`
      }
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
            {saving ? "Saving…" : existing ? "Save" : "Add to closet"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Item name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Cream linen shirt"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Category</span>
            <Dropdown
              options={CLOTHES_CATEGORIES.map((c) => ({
                value: c,
                label: CAT_LABELS[c],
              }))}
              value={category}
              onChange={setCategory}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Priority</span>
            <Dropdown
              options={PRIORITY_OPTIONS}
              value={priority}
              onChange={setPriority}
              fullWidth
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Status</span>
            <Dropdown
              options={STATUS_OPTIONS}
              value={status}
              onChange={setStatus}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Price (optional)</span>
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

        <label className="field full">
          <span>Product link</span>
          <input
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://…"
          />
        </label>

        <label className="field full">
          <span>Image URL (optional)</span>
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://…"
          />
        </label>

        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Size, color, occasion…"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}