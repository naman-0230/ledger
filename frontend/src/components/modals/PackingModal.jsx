import { useState } from "react";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const CATEGORY_OPTIONS = [
  { value: "clothing", label: "Clothing" },
  { value: "tech", label: "Tech / electronics" },
  { value: "docs", label: "Documents" },
  { value: "toiletries", label: "Toiletries" },
  { value: "medical", label: "Medical / meds" },
  { value: "gear", label: "Gear / equipment" },
  { value: "other", label: "Other" },
];

const IMPORTANCE_OPTIONS = [
  { value: "must", label: "Must — can't leave without" },
  { value: "important", label: "Important — really want" },
  { value: "nice", label: "Nice to have" },
];

export default function PackingModal({ open, onClose, onSaved, existing, trips = [], presetTripId }) {
  const details = existing?.details ?? {};

  const [title, setTitle] = useState(existing?.title ?? "");
  const [tripId, setTripId] = useState(
    String(details.tripId ?? presetTripId ?? trips[0]?.id ?? ""),
  );
  const [category, setCategory] = useState(details.category ?? "clothing");
  const [importance, setImportance] = useState(details.importance ?? "important");
  const [quantity, setQuantity] = useState(details.quantity?.toString() ?? "1");
  const [packed, setPacked] = useState(Boolean(details.packed));
  const [note, setNote] = useState(existing?.note ?? "");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "travel",
      type: "packing",
      title,
      status: packed ? "done" : "active",
      note: note.trim() || null,
      details: {
        tripId: tripId ? Number(tripId) : undefined,
        category,
        importance,
        quantity: quantity ? Number(quantity) : 1,
        packed,
      },
    });
    if (ok) onClose();
  }

  const tripOptions = [
    { value: "", label: "— Not linked to a trip —" },
    ...trips.map((t) => ({ value: String(t.id), label: t.title })),
  ];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Packing"
      title={existing ? "Update packing item" : "New packing item"}
      tone="sky"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="sky"
            onClick={handle}
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add to list"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Item</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Rain jacket, universal adapter"
            autoFocus
          />
        </label>

        <label className="field full">
          <span>For which trip</span>
          <Dropdown
            options={tripOptions}
            value={tripId}
            onChange={setTripId}
            fullWidth
          />
          <small className="field-hint">
            Link this packing item to a specific trip (recommended).
          </small>
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Category</span>
            <Dropdown
              options={CATEGORY_OPTIONS}
              value={category}
              onChange={setCategory}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Importance</span>
            <Dropdown
              options={IMPORTANCE_OPTIONS}
              value={importance}
              onChange={setImportance}
              fullWidth
            />
          </label>
        </div>

        <label className="field full">
          <span>Quantity</span>
          <input
            type="number"
            min="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </label>

        <label className="pin-line">
          <input
            type="checkbox"
            checked={packed}
            onChange={(e) => setPacked(e.target.checked)}
          />
          Packed
        </label>

        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Special notes — where it's stored, any prep needed"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}