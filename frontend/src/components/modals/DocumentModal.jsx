import { useState } from "react";
import { dateDistance } from "../../lib/utils";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const DOC_TYPE_OPTIONS = [
  { value: "passport", label: "Passport" },
  { value: "visa", label: "Visa" },
  { value: "id", label: "National ID" },
  { value: "insurance", label: "Insurance" },
  { value: "ticket", label: "Ticket" },
  { value: "boarding-pass", label: "Boarding pass" },
  { value: "hotel-booking", label: "Hotel booking" },
  { value: "reservation", label: "Reservation" },
  { value: "vaccination", label: "Vaccination cert" },
  { value: "other", label: "Other" },
];

export default function DocumentModal({ open, onClose, onSaved, existing, trips = [], presetTripId }) {
  const details = existing?.details ?? {};

  const [title, setTitle] = useState(existing?.title ?? "");
  const [tripId, setTripId] = useState(
    String(details.tripId ?? presetTripId ?? ""),
  );
  const [docType, setDocType] = useState(details.docType ?? "passport");
  const [refNumber, setRefNumber] = useState(details.refNumber ?? "");
  const [expirationDate, setExpirationDate] = useState(details.expirationDate ?? "");
  const [url, setUrl] = useState(details.url ?? "");
  const [note, setNote] = useState(existing?.note ?? "");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  const daysUntilExpiration = expirationDate ? dateDistance(expirationDate) : null;

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "travel",
      type: "document",
      title,
      status: existing?.status ?? "active",
      note: note.trim() || null,
      dueDate: expirationDate || null,
      details: {
        tripId: tripId ? Number(tripId) : undefined,
        docType,
        refNumber: refNumber.trim() || undefined,
        expirationDate: expirationDate || undefined,
        url: url.trim() || undefined,
      },
    });
    if (ok) onClose();
  }

  const tripOptions = [
    { value: "", label: "— Not linked to a trip (general) —" },
    ...trips.map((t) => ({ value: String(t.id), label: t.title })),
  ];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Travel document"
      title={existing ? "Update document" : "New document"}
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
            {saving ? "Saving…" : existing ? "Save" : "Add document"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Document name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Passport (Naman), Lisbon flight ticket"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Type</span>
            <Dropdown
              options={DOC_TYPE_OPTIONS}
              value={docType}
              onChange={setDocType}
              fullWidth
            />
          </label>
          <label className="field">
            <span>For which trip</span>
            <Dropdown
              options={tripOptions}
              value={tripId}
              onChange={setTripId}
              fullWidth
            />
          </label>
        </div>

        <label className="field full">
          <span>Reference / number</span>
          <input
            value={refNumber}
            onChange={(e) => setRefNumber(e.target.value)}
            placeholder="Passport number, PNR, booking ref…"
          />
        </label>

        <label className="field full">
          <span>Expiration date (if applicable)</span>
          <input
            type="date"
            value={expirationDate}
            onChange={(e) => setExpirationDate(e.target.value)}
          />
          {daysUntilExpiration !== null && (
            <small
              className="field-hint"
              style={{
                color:
                  daysUntilExpiration < 0
                    ? "rgb(220, 38, 38)"
                    : daysUntilExpiration < 90
                      ? "rgb(180, 130, 8)"
                      : "var(--muted)",
              }}
            >
              {daysUntilExpiration < 0
                ? `⚠️ Expired ${Math.abs(daysUntilExpiration)} days ago`
                : daysUntilExpiration < 90
                  ? `⏰ Expires in ${daysUntilExpiration} days`
                  : `Expires in ${daysUntilExpiration} days`}
            </small>
          )}
        </label>

        <label className="field full">
          <span>URL / link (booking site, scan, etc.)</span>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
          />
          <small className="field-hint">
            Attach files (scans, PDFs) via detail page after saving.
          </small>
        </label>

        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Where it's stored, any prep needed, contact info if lost"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}