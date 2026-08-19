import { useState } from "react";
import { CURRENCIES } from "../../lib/constants";
import { useDefaultCurrency } from "../../hooks/useSettings";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const TRIP_CATEGORIES = [
  { value: "flights", label: "Flights" },
  { value: "accommodation", label: "Accommodation" },
  { value: "food", label: "Food & drink" },
  { value: "transport", label: "Transport" },
  { value: "activities", label: "Activities" },
  { value: "shopping", label: "Shopping" },
  { value: "other", label: "Other" },
];

export default function TripExpenseModal({
  open,
  onClose,
  onSaved,
  existing,
  trips,
  presetTripId,
}) {
  const details = existing?.details ?? {};
  const defaultCurrency = useDefaultCurrency();
  const [title, setTitle] = useState(existing?.title ?? "");
  const [tripId, setTripId] = useState(
    String(details.tripId ?? presetTripId ?? trips[0]?.id ?? ""),
  );
  const [category, setCategory] = useState(details.category ?? "food");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? defaultCurrency);
  const [date, setDate] = useState(
    existing?.dueDate ?? new Date().toISOString().slice(0, 10),
  );
  const [note, setNote] = useState(existing?.note ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim() || !amount || !tripId) return;
    const ok = await save({
      section: "finance",
      type: "expense",
      title,
      amount,
      currency,
      dueDate: date,
      note: note.trim() || null,
      status: "active",
      details: { tripId: Number(tripId), category, isTripExpense: true },
      tags: ["travel", category],
    });
    if (ok) onClose();
  }

  const tripOptions = trips.map((t) => ({ value: String(t.id), label: t.title }));

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Trip expense"
      title={existing ? "Update expense" : "Log a trip expense"}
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
            disabled={saving || !title.trim() || !amount || !tripId}
          >
            {saving ? "Saving…" : existing ? "Save" : "Log expense"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        {trips.length === 0 ? (
          <p className="modal-error">
            Create a trip first before logging expenses to it.
          </p>
        ) : (
          <>
            <label className="field full">
              <span>Which trip</span>
              <Dropdown
                options={tripOptions}
                value={tripId}
                onChange={setTripId}
                fullWidth
              />
            </label>

            <label className="field full">
              <span>What was it for</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Hotel, tram tickets, dinner"
                autoFocus
              />
            </label>

            <div className="form-grid">
              <label className="field">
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
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </label>
              <label className="field">
                <span>Category</span>
                <Dropdown
                  options={TRIP_CATEGORIES}
                  value={category}
                  onChange={setCategory}
                  fullWidth
                />
              </label>
            </div>

            <label className="field full">
              <span>Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>

            <label className="field full">
              <span>Note</span>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </>
        )}

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}