import { useState } from "react";
import { CURRENCIES } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const ITINERARY_CATEGORY_OPTIONS = [
  { value: "", label: "— No category —" },
  { value: "attraction", label: "Attraction / sightseeing" },
  { value: "food", label: "Food / restaurant" },
  { value: "activity", label: "Activity / experience" },
  { value: "transport", label: "Transport / transfer" },
  { value: "accommodation", label: "Accommodation" },
  { value: "meeting", label: "Meeting / person" },
  { value: "rest", label: "Rest / free time" },
  { value: "other", label: "Other" },
];

export default function ItineraryModal({ open, onClose, onSaved, existing, trips = [], presetTripId }) {
  const details = existing?.details ?? {};

  const [title, setTitle] = useState(existing?.title ?? "");
  const [tripId, setTripId] = useState(
    String(details.tripId ?? presetTripId ?? trips[0]?.id ?? ""),
  );
  const [category, setCategory] = useState(details.category ?? "");
  const [date, setDate] = useState(details.date ?? existing?.dueDate ?? "");
  const [time, setTime] = useState(details.time ?? "");
  const [daySequence, setDaySequence] = useState(details.daySequence?.toString() ?? "");
  const [location, setLocation] = useState(details.location ?? "");
  const [cost, setCost] = useState(details.cost?.toString() ?? "");
  const [costCurrency, setCostCurrency] = useState(details.costCurrency ?? "INR");
  const [confirmed, setConfirmed] = useState(Boolean(details.confirmed));
  const [bookingRef, setBookingRef] = useState(details.bookingRef ?? "");
  const [note, setNote] = useState(existing?.note ?? "");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "travel",
      type: "itinerary",
      title,
      status: existing?.status ?? "active",
      note: note.trim() || null,
      dueDate: date || null,
      details: {
        tripId: tripId ? Number(tripId) : undefined,
        category: category || undefined,
        date: date || undefined,
        time: time || undefined,
        daySequence: daySequence ? Number(daySequence) : undefined,
        location: location.trim() || undefined,
        cost: cost ? Number(cost) : undefined,
        costCurrency: cost ? costCurrency : undefined,
        confirmed,
        bookingRef: bookingRef.trim() || undefined,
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
      eyebrow="Itinerary"
      title={existing ? "Update itinerary item" : "New itinerary item"}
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
            {saving ? "Saving…" : existing ? "Save" : "Add to itinerary"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Activity / place</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Belém Tower visit, Time Out Market dinner"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>For which trip</span>
            <Dropdown
              options={tripOptions}
              value={tripId}
              onChange={setTripId}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Category</span>
            <Dropdown
              options={ITINERARY_CATEGORY_OPTIONS}
              value={category}
              onChange={setCategory}
              fullWidth
            />
          </label>
        </div>

        {/* ─── Scheduling ─── */}
        <div className="form-grid-3">
          <label className="field">
            <span>Day #</span>
            <input
              type="number"
              min="1"
              value={daySequence}
              onChange={(e) => setDaySequence(e.target.value)}
              placeholder="1, 2, 3…"
            />
            <small className="field-hint">Which trip day</small>
          </label>
          <label className="field">
            <span>Date (optional)</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Time (optional)</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        </div>

        <label className="field full">
          <span>Location</span>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Address, neighborhood, or landmark"
          />
        </label>

        {/* ─── Cost + booking ─── */}
        <div className="form-grid">
          <label className="field">
            <span>Estimated cost (optional)</span>
            <div className="amount-input">
              <Dropdown
                options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                value={costCurrency}
                onChange={setCostCurrency}
                size="sm"
              />
              <input
                type="number"
                step="0.01"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </label>
          <label className="field">
            <span>Booking reference (if reserved)</span>
            <input
              value={bookingRef}
              onChange={(e) => setBookingRef(e.target.value)}
              placeholder="Confirmation code"
            />
          </label>
        </div>

        <label className="pin-line">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
          Confirmed / booked
        </label>

        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Directions, tips, backup plan…"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}