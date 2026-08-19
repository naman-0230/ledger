import { Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { CURRENCIES } from "../../lib/constants";
import { useDefaultCurrency } from "../../hooks/useSettings";
import AreaPicker from "../shared/AreaPicker";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import NextActionField from "../shared/NextActionField";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const STATUS_OPTIONS = [
  { value: "someday", label: "Someday", hint: "Just an idea" },
  { value: "planning", label: "Planning", hint: "Booking things" },
  { value: "booked", label: "Booked", hint: "It's happening" },
  { value: "finished", label: "Been there", hint: "Add reflections below" },
];

const PURPOSE_OPTIONS = [
  { value: "", label: "— Not set —" },
  { value: "leisure", label: "Leisure / vacation" },
  { value: "business", label: "Business / work" },
  { value: "family", label: "Family visit" },
  { value: "adventure", label: "Adventure / outdoors" },
  { value: "spiritual", label: "Spiritual / retreat" },
  { value: "wedding", label: "Wedding / event" },
  { value: "other", label: "Other" },
];

const TRIP_TYPE_OPTIONS = [
  { value: "", label: "— Not set —" },
  { value: "solo", label: "Solo" },
  { value: "couple", label: "Couple / partner" },
  { value: "family", label: "Family" },
  { value: "friends", label: "With friends" },
  { value: "group", label: "Group / tour" },
  { value: "work", label: "Work team" },
];

const TRANSPORT_OPTIONS = [
  { value: "", label: "— Not set —" },
  { value: "flight", label: "Flight" },
  { value: "train", label: "Train" },
  { value: "road", label: "Road / drive" },
  { value: "bus", label: "Bus" },
  { value: "cruise", label: "Cruise / ferry" },
  { value: "mixed", label: "Mixed" },
];

const ACCOMMODATION_OPTIONS = [
  { value: "", label: "— Not set —" },
  { value: "hotel", label: "Hotel" },
  { value: "airbnb", label: "Airbnb / vacation rental" },
  { value: "hostel", label: "Hostel" },
  { value: "family", label: "Family / friends" },
  { value: "camping", label: "Camping / tent" },
  { value: "resort", label: "Resort" },
  { value: "mixed", label: "Mixed" },
];

const VISA_STATUS_OPTIONS = [
  { value: "not-required", label: "Not required" },
  { value: "required-not-applied", label: "Required — not applied" },
  { value: "applied", label: "Applied — awaiting" },
  { value: "approved", label: "Approved" },
  { value: "expired", label: "Expired" },
];

function newId() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function TripModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultCurrency = useDefaultCurrency();

  // Core
  const [title, setTitle] = useState(existing?.title ?? "");
  const [status, setStatus] = useState(existing?.status ?? "planning");
  const [country, setCountry] = useState(details.country ?? "");
  const [city, setCity] = useState(details.city ?? "");
  const [startDate, setStartDate] = useState(details.startDate ?? existing?.dueDate ?? "");
  const [endDate, setEndDate] = useState(details.endDate ?? "");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? defaultCurrency);
  const [localCurrency, setLocalCurrency] = useState(details.localCurrency ?? "");
  const [timezone, setTimezone] = useState(details.timezone ?? "");
  const [language, setLanguage] = useState(details.language ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);
  const [coverImage, setCoverImage] = useState(details.coverImage ?? "");
  const [photosUrl, setPhotosUrl] = useState(details.photosUrl ?? "");

  // Trip meta
  const [purpose, setPurpose] = useState(details.purpose ?? "");
  const [tripType, setTripType] = useState(details.tripType ?? "");
  const [transport, setTransport] = useState(details.transport ?? "");
  const [accommodation, setAccommodation] = useState(details.accommodation ?? "");

  // Visa
  const [visaStatus, setVisaStatus] = useState(
    details.visaStatus ?? (details.visa ? "required-not-applied" : "not-required"),
  );
  const [visaExpirationDate, setVisaExpirationDate] = useState(details.visaExpirationDate ?? "");

  // Practical
  const [weatherNotes, setWeatherNotes] = useState(details.weatherNotes ?? "");
  const [simRoamingNotes, setSimRoamingNotes] = useState(details.simRoamingNotes ?? "");
  const [nextAction, setNextAction] = useState(details.nextAction ?? "");

  // Emergency contacts
  const [emergencyContacts, setEmergencyContacts] = useState(details.emergencyContacts ?? []);
  const [newContactLabel, setNewContactLabel] = useState("");
  const [newContactValue, setNewContactValue] = useState("");

  // Booking references
  const [bookingReferences, setBookingReferences] = useState(details.bookingReferences ?? []);
  const [newBookingLabel, setNewBookingLabel] = useState("");
  const [newBookingRef, setNewBookingRef] = useState("");
  const [newBookingUrl, setNewBookingUrl] = useState("");

  // Places to visit (in-trip mini wishlist)
  const [placesToVisit, setPlacesToVisit] = useState(() =>
    (details.placesToVisit ?? []).map((p) => ({
      id: p.id ?? newId(),
      name: p.name ?? "",
      category: p.category ?? "",
      visited: Boolean(p.visited),
      note: p.note ?? "",
    })),
  );
  const [newPlaceName, setNewPlaceName] = useState("");
  const [newPlaceCategory, setNewPlaceCategory] = useState("");

  // Post-trip reflection
  const [rating, setRating] = useState(Number(details.rating ?? 0));
  const [highlights, setHighlights] = useState(details.highlights ?? []);
  const [newHighlight, setNewHighlight] = useState("");
  const [lowlights, setLowlights] = useState(details.lowlights ?? []);
  const [newLowlight, setNewLowlight] = useState("");
  const [reflectionNote, setReflectionNote] = useState(details.reflectionNote ?? "");
  const [wouldReturn, setWouldReturn] = useState(details.wouldReturn ?? null);

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  const isFinished = status === "finished";

  function addEmergencyContact() {
    if (!newContactLabel.trim() || !newContactValue.trim()) return;
    setEmergencyContacts([
      ...emergencyContacts,
      { label: newContactLabel.trim(), value: newContactValue.trim() },
    ]);
    setNewContactLabel("");
    setNewContactValue("");
  }

  function addBookingRef() {
    if (!newBookingLabel.trim() || !newBookingRef.trim()) return;
    setBookingReferences([
      ...bookingReferences,
      {
        label: newBookingLabel.trim(),
        ref: newBookingRef.trim(),
        url: newBookingUrl.trim() || undefined,
      },
    ]);
    setNewBookingLabel("");
    setNewBookingRef("");
    setNewBookingUrl("");
  }

  function addPlace() {
    if (!newPlaceName.trim()) return;
    setPlacesToVisit([
      ...placesToVisit,
      {
        id: newId(),
        name: newPlaceName.trim(),
        category: newPlaceCategory.trim(),
        visited: false,
        note: "",
      },
    ]);
    setNewPlaceName("");
    setNewPlaceCategory("");
  }

  function togglePlaceVisited(id) {
    setPlacesToVisit(
      placesToVisit.map((p) => (p.id === id ? { ...p, visited: !p.visited } : p)),
    );
  }

  function addHighlight() {
    if (!newHighlight.trim()) return;
    setHighlights([...highlights, newHighlight.trim()]);
    setNewHighlight("");
  }

  function addLowlight() {
    if (!newLowlight.trim()) return;
    setLowlights([...lowlights, newLowlight.trim()]);
    setNewLowlight("");
  }

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;

    const parsedTags = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    const ok = await save({
      section: "travel",
      type: "trip",
      title,
      status,
      amount: amount || null,
      currency,
      dueDate: startDate || null,
      note: note.trim() || null,
      areaId,
      tags: parsedTags,
      isPinned: pinned,
      details: {
        // Location
        country: country.trim() || undefined,
        city: city.trim() || undefined,
        timezone: timezone.trim() || undefined,
        language: language.trim() || undefined,
        localCurrency: localCurrency.trim() || undefined,

        // Dates
        startDate: startDate || undefined,
        endDate: endDate || undefined,

        // Trip meta
        purpose: purpose || undefined,
        tripType: tripType || undefined,
        transport: transport || undefined,
        accommodation: accommodation || undefined,

        // Visa
        visaStatus,
        visa: visaStatus !== "not-required", // legacy compat
        visaExpirationDate: visaExpirationDate || undefined,

        // Practical
        weatherNotes: weatherNotes.trim() || undefined,
        simRoamingNotes: simRoamingNotes.trim() || undefined,
        nextAction: nextAction.trim() || undefined,

        // Photos
        coverImage: coverImage.trim() || undefined,
        photosUrl: photosUrl.trim() || undefined,

        // Lists
        emergencyContacts,
        bookingReferences,
        placesToVisit,

        // Post-trip
        rating: rating > 0 ? rating : undefined,
        highlights,
        lowlights,
        reflectionNote: reflectionNote.trim() || undefined,
        wouldReturn,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Trip"
      title={existing?.id ? "Update trip" : "Where are you going?"}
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
            {saving ? "Saving…" : existing?.id ? "Save trip" : "Plan trip"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        {/* ─── Core ─── */}
        <label className="field full">
          <span>Destination name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Lisbon, Portugal / Ladakh road trip"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Country</span>
            <input
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g. Portugal"
            />
          </label>
          <label className="field">
            <span>City / region</span>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Lisbon"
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
            <span>Area (optional)</span>
            <AreaPicker value={areaId} onChange={setAreaId} />
          </label>
        </div>

        {/* ─── Dates ─── */}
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

        {/* ─── Trip meta ─── */}
        <div className="form-grid">
          <label className="field">
            <span>Purpose</span>
            <Dropdown
              options={PURPOSE_OPTIONS}
              value={purpose}
              onChange={setPurpose}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Trip type</span>
            <Dropdown
              options={TRIP_TYPE_OPTIONS}
              value={tripType}
              onChange={setTripType}
              fullWidth
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Transport</span>
            <Dropdown
              options={TRANSPORT_OPTIONS}
              value={transport}
              onChange={setTransport}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Accommodation</span>
            <Dropdown
              options={ACCOMMODATION_OPTIONS}
              value={accommodation}
              onChange={setAccommodation}
              fullWidth
            />
          </label>
        </div>

        {/* ─── Budget ─── */}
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

        {/* ─── Destination info ─── */}
        <div className="modal-section-header">
          <span>Destination details</span>
        </div>

        <div className="form-grid-3">
          <label className="field">
            <span>Local currency</span>
            <input
              value={localCurrency}
              onChange={(e) => setLocalCurrency(e.target.value)}
              placeholder="EUR"
              maxLength={8}
            />
          </label>
          <label className="field">
            <span>Language</span>
            <input
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              placeholder="Portuguese"
            />
          </label>
          <label className="field">
            <span>Timezone</span>
            <input
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="WET / GMT+0"
            />
          </label>
        </div>

        <label className="field full">
          <span>Weather notes</span>
          <input
            value={weatherNotes}
            onChange={(e) => setWeatherNotes(e.target.value)}
            placeholder="e.g. mild autumn, bring layers"
          />
        </label>

        <label className="field full">
          <span>SIM / roaming notes</span>
          <input
            value={simRoamingNotes}
            onChange={(e) => setSimRoamingNotes(e.target.value)}
            placeholder="e.g. Airalo eSIM, activate Jio roaming"
          />
        </label>

        {/* ─── Visa ─── */}
        <div className="modal-section-header">
          <span>Visa & documents</span>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Visa status</span>
            <Dropdown
              options={VISA_STATUS_OPTIONS}
              value={visaStatus}
              onChange={setVisaStatus}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Visa expiration (if approved)</span>
            <input
              type="date"
              value={visaExpirationDate}
              onChange={(e) => setVisaExpirationDate(e.target.value)}
              disabled={visaStatus !== "approved"}
            />
          </label>
        </div>

        {/* ─── Photos ─── */}
        <div className="modal-section-header">
          <span>Photos</span>
        </div>

        <label className="field full">
          <span>Cover image URL</span>
          <input
            type="url"
            value={coverImage}
            onChange={(e) => setCoverImage(e.target.value)}
            placeholder="https://…"
          />
          <small className="field-hint">
            Add full photo gallery via attachments on the detail page.
          </small>
        </label>

        <label className="field full">
          <span>Photo folder link (Google Drive, iCloud…)</span>
          <input
            type="url"
            value={photosUrl}
            onChange={(e) => setPhotosUrl(e.target.value)}
            placeholder="https://…"
          />
        </label>

        {/* ─── Next action ─── */}
        <NextActionField
          value={nextAction}
          onChange={setNextAction}
          placeholder="e.g. Book flights this weekend"
          hint="One thing to do next for this trip."
        />

        {/* ─── Places to visit (in-trip wishlist) ─── */}
        <div className="modal-section-header">
          <span>Places to visit</span>
        </div>

        <div className="field full">
          <div className="milestone-list">
            {placesToVisit.map((p) => (
              <div key={p.id} className={`milestone-row-full ${p.visited ? "gift-given" : ""}`}>
                <input
                  type="checkbox"
                  checked={p.visited}
                  onChange={() => togglePlaceVisited(p.id)}
                  title={p.visited ? "Visited" : "Mark as visited"}
                />
                <input
                  type="text"
                  value={p.name}
                  onChange={(e) =>
                    setPlacesToVisit(
                      placesToVisit.map((x) =>
                        x.id === p.id ? { ...x, name: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Place name"
                  className={p.visited ? "milestone-done" : ""}
                />
                <input
                  type="text"
                  value={p.category}
                  onChange={(e) =>
                    setPlacesToVisit(
                      placesToVisit.map((x) =>
                        x.id === p.id ? { ...x, category: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Category (food, museum, view…)"
                  style={{ maxWidth: 180 }}
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setPlacesToVisit(placesToVisit.filter((x) => x.id !== p.id))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newPlaceName}
                onChange={(e) => setNewPlaceName(e.target.value)}
                placeholder="Add a place…"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addPlace();
                  }
                }}
              />
              <input
                value={newPlaceCategory}
                onChange={(e) => setNewPlaceCategory(e.target.value)}
                placeholder="Category (optional)"
                style={{ maxWidth: 180 }}
              />
              <button type="button" className="row-icon active" onClick={addPlace}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Booking references ─── */}
        <div className="modal-section-header">
          <span>Booking references</span>
        </div>

        <div className="field full">
          <div className="milestone-list">
            {bookingReferences.map((b, i) => (
              <div key={i} className="milestone-row-full">
                <input
                  type="text"
                  value={b.label}
                  onChange={(e) =>
                    setBookingReferences(
                      bookingReferences.map((x, j) =>
                        j === i ? { ...x, label: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Label (Flight, Hotel…)"
                />
                <input
                  type="text"
                  value={b.ref}
                  onChange={(e) =>
                    setBookingReferences(
                      bookingReferences.map((x, j) =>
                        j === i ? { ...x, ref: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Reference / PNR"
                />
                <input
                  type="url"
                  value={b.url ?? ""}
                  onChange={(e) =>
                    setBookingReferences(
                      bookingReferences.map((x, j) =>
                        j === i ? { ...x, url: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="URL (optional)"
                  style={{ maxWidth: 200 }}
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() =>
                    setBookingReferences(bookingReferences.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newBookingLabel}
                onChange={(e) => setNewBookingLabel(e.target.value)}
                placeholder="Label"
              />
              <input
                value={newBookingRef}
                onChange={(e) => setNewBookingRef(e.target.value)}
                placeholder="Reference / PNR"
              />
              <input
                value={newBookingUrl}
                onChange={(e) => setNewBookingUrl(e.target.value)}
                placeholder="URL (optional)"
                style={{ maxWidth: 200 }}
              />
              <button type="button" className="row-icon active" onClick={addBookingRef}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Emergency contacts ─── */}
        <div className="modal-section-header">
          <span>Emergency contacts</span>
        </div>

        <div className="field full">
          <div className="milestone-list">
            {emergencyContacts.map((c, i) => (
              <div key={i} className="milestone-row-full">
                <input
                  type="text"
                  value={c.label}
                  onChange={(e) =>
                    setEmergencyContacts(
                      emergencyContacts.map((x, j) =>
                        j === i ? { ...x, label: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Label (Embassy, Hotel, Local friend…)"
                />
                <input
                  type="text"
                  value={c.value}
                  onChange={(e) =>
                    setEmergencyContacts(
                      emergencyContacts.map((x, j) =>
                        j === i ? { ...x, value: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Phone / address"
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() =>
                    setEmergencyContacts(emergencyContacts.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newContactLabel}
                onChange={(e) => setNewContactLabel(e.target.value)}
                placeholder="Label"
              />
              <input
                value={newContactValue}
                onChange={(e) => setNewContactValue(e.target.value)}
                placeholder="Phone / info"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addEmergencyContact}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Post-trip reflection (only shown when finished) ─── */}
        {isFinished && (
          <>
            <div className="modal-section-header">
              <span>Post-trip reflection</span>
            </div>

            <div className="field full">
              <span>Your rating</span>
              <div className="confidence-stars">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={rating >= n ? "is-active" : ""}
                    onClick={() => setRating(rating === n ? 0 : n)}
                  >
                    <Star size={20} fill={rating >= n ? "currentColor" : "none"} />
                  </button>
                ))}
                {rating > 0 && <em className="confidence-label">{rating}/5</em>}
              </div>
            </div>

            <div className="field full">
              <span>Highlights</span>
              <div className="milestone-list">
                {highlights.map((h, i) => (
                  <div key={i} className="milestone-row">
                    <span style={{ color: "rgb(34, 197, 94)" }}>+</span>
                    <input
                      value={h}
                      onChange={(e) =>
                        setHighlights(
                          highlights.map((x, j) => (j === i ? e.target.value : x)),
                        )
                      }
                    />
                    <button
                      type="button"
                      className="row-icon"
                      onClick={() => setHighlights(highlights.filter((_, j) => j !== i))}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
                <div className="milestone-add">
                  <input
                    value={newHighlight}
                    onChange={(e) => setNewHighlight(e.target.value)}
                    placeholder="Best moment, favorite meal, view…"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addHighlight();
                      }
                    }}
                  />
                  <button type="button" className="row-icon active" onClick={addHighlight}>
                    <Plus size={13} />
                  </button>
                </div>
              </div>
            </div>

            <div className="field full">
              <span>Lowlights</span>
              <div className="milestone-list">
                {lowlights.map((l, i) => (
                  <div key={i} className="milestone-row">
                    <span style={{ color: "rgb(239, 68, 68)" }}>−</span>
                    <input
                      value={l}
                      onChange={(e) =>
                        setLowlights(
                          lowlights.map((x, j) => (j === i ? e.target.value : x)),
                        )
                      }
                    />
                    <button
                      type="button"
                      className="row-icon"
                      onClick={() => setLowlights(lowlights.filter((_, j) => j !== i))}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
                <div className="milestone-add">
                  <input
                    value={newLowlight}
                    onChange={(e) => setNewLowlight(e.target.value)}
                    placeholder="What didn't work — travel days, food poisoning…"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addLowlight();
                      }
                    }}
                  />
                  <button type="button" className="row-icon active" onClick={addLowlight}>
                    <Plus size={13} />
                  </button>
                </div>
              </div>
            </div>

            <label className="field full">
              <span>Would you return?</span>
              <Dropdown
                options={[
                  { value: null, label: "— Not decided —" },
                  { value: "yes", label: "Yes, definitely" },
                  { value: "maybe", label: "Maybe" },
                  { value: "no", label: "No, done with this one" },
                ]}
                value={wouldReturn}
                onChange={setWouldReturn}
                fullWidth
              />
            </label>

            <label className="field full">
              <span>Reflection notes</span>
              <textarea
                rows={4}
                value={reflectionNote}
                onChange={(e) => setReflectionNote(e.target.value)}
                placeholder="Longer thoughts — what this trip meant, what changed…"
              />
            </label>
          </>
        )}

        {/* ─── Notes ─── */}
        <label className="field full">
          <span>Notes about this place</span>
          <textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything else — general observations, tips for future you…"
          />
        </label>

        {/* ─── Cross-links ─── */}
        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Traveling with (people)"
          filterSections={["people"]}
          hint="Companions on this trip."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related hobbies & interests"
          filterSections={["hobbies", "grow"]}
          hint="Trip driven by a hobby, learning goal, or skill (hiking, cooking, language)?"
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="reference"
          label="Related media (books, films)"
          filterSections={["media"]}
          hint="Books to read, films about the place, docs to watch."
        />

        {/* ─── Tags + Pin ─── */}
        <label className="field full">
          <span>Tags</span>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Comma-separated"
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