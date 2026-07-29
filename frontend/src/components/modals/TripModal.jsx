import { useState } from "react";
import { CURRENCIES } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const STATUS_OPTIONS = [
  { value: "someday", label: "Someday", hint: "Just an idea" },
  { value: "planning", label: "Planning", hint: "Booking things" },
  { value: "booked", label: "Booked", hint: "It's happening" },
  { value: "finished", label: "Been there", hint: "Add notes below" },
];

export default function TripModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [status, setStatus] = useState(existing?.status ?? "planning");
  const [startDate, setStartDate] = useState(
    details.startDate ?? existing?.dueDate ?? "",
  );
  const [endDate, setEndDate] = useState(details.endDate ?? "");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? "USD");
  const [visa, setVisa] = useState(details.visa ?? false);
  const [photosUrl, setPhotosUrl] = useState(details.photosUrl ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "travel",
      type: "trip",
      title,
      status,
      amount: amount || null,
      currency,
      dueDate: startDate || null,
      note: note.trim() || null,
      isPinned: pinned,
      details: {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        visa,
        photosUrl: photosUrl.trim() || undefined,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Trip"
      title={existing ? "Update trip" : "Where are you going?"}
      tone="sky"
      size="lg"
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
            {saving ? "Saving…" : existing ? "Save trip" : "Plan trip"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Destination</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Lisbon, Portugal"
            autoFocus
          />
        </label>

        <label className="field full">
          <span>Status</span>
          <Dropdown
            options={STATUS_OPTIONS}
            value={status}
            onChange={setStatus}
            fullWidth
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Start date</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label className="field">
            <span>End date</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
        </div>

        <label className="field full">
          <span>Budget</span>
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

        <label className="pin-line">
          <input
            type="checkbox"
            checked={visa}
            onChange={(e) => setVisa(e.target.checked)}
          />
          Requires visa / documents
        </label>

        <label className="field full">
          <span>Photos folder link (Google Drive, iCloud…)</span>
          <input
            type="url"
            value={photosUrl}
            onChange={(e) => setPhotosUrl(e.target.value)}
            placeholder="https://…"
          />
        </label>

        <label className="field full">
          <span>Notes about this place</span>
          <textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Highlights, must-sees, foods to try, special things…"
          />
        </label>

        <label className="pin-line">
          <input
            type="checkbox"
            checked={pinned}
            onChange={(e) => setPinned(e.target.checked)}
          />
          Pin to Home
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}