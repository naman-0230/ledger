import { Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import AreaPicker from "../shared/AreaPicker";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import NextActionField from "../shared/NextActionField";
import { todayISO } from "../../lib/utils";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const DOC_TYPE_OPTIONS = [
  { value: "", label: "— Select type —" },
  { value: "passport", label: "Passport" },
  { value: "aadhaar", label: "Aadhaar" },
  { value: "pan", label: "PAN card" },
  { value: "voter-id", label: "Voter ID" },
  { value: "drivers-license", label: "Driver's license" },
  { value: "national-id", label: "National ID" },
  { value: "ssn", label: "SSN / TIN" },
  { value: "birth-cert", label: "Birth certificate" },
  { value: "marriage-cert", label: "Marriage certificate" },
  { value: "degree", label: "Degree / diploma" },
  { value: "certification", label: "Professional certification" },
  { value: "employment", label: "Employment / offer letter" },
  { value: "rental", label: "Rental / lease agreement" },
  { value: "property", label: "Property document" },
  { value: "will", label: "Will / power of attorney" },
  { value: "other", label: "Other" },
];

const PRIORITY_OPTIONS = [
  { value: "critical", label: "Critical", hint: "Cannot lose" },
  { value: "important", label: "Important" },
  { value: "archival", label: "Archival", hint: "Keep for records" },
];

const REMINDER_OPTIONS = [
  { value: "", label: "— No reminder —" },
  { value: "30", label: "30 days before" },
  { value: "60", label: "60 days before" },
  { value: "90", label: "90 days before" },
  { value: "180", label: "180 days before" },
];

export default function VaultDocumentModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};

  // Core
  const [title, setTitle] = useState(existing?.title ?? "");
  const [docType, setDocType] = useState(details.docType ?? "");
  const [priority, setPriority] = useState(details.priority ?? "important");
  const [refNumber, setRefNumber] = useState(details.refNumber ?? "");
  const [issuedBy, setIssuedBy] = useState(details.issuedBy ?? "");
  const [country, setCountry] = useState(details.country ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);

  // Dates
  const [issueDate, setIssueDate] = useState(details.issueDate ?? "");
  const [expirationDate, setExpirationDate] = useState(details.expirationDate ?? "");
  const [renewalReminderDays, setRenewalReminderDays] = useState(
    details.renewalReminderDays?.toString() ?? "60",
  );

  // Location
  const [physicalLocation, setPhysicalLocation] = useState(details.physicalLocation ?? "");
  const [digitalLocationUrl, setDigitalLocationUrl] = useState(details.digitalLocationUrl ?? "");

  // Applies-to
  const [appliesTo, setAppliesTo] = useState(details.appliesTo ?? "");

  // Shared with (freeform list)
  const [sharedWith, setSharedWith] = useState(details.sharedWith ?? []);
  const [newSharedWith, setNewSharedWith] = useState("");

  // Cost
  const [cost, setCost] = useState(details.cost?.toString() ?? "");
  const [costCurrency, setCostCurrency] = useState(details.currency ?? "INR");

  // Next action
  const [nextAction, setNextAction] = useState(details.nextAction ?? "");

  // Change log
  const [changeLog, setChangeLog] = useState(details.changeLog ?? []);
  const [newChangeNote, setNewChangeNote] = useState("");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addSharedWith() {
    if (!newSharedWith.trim()) return;
    setSharedWith([...sharedWith, newSharedWith.trim()]);
    setNewSharedWith("");
  }

  function addChangeLogEntry() {
    if (!newChangeNote.trim()) return;
    setChangeLog([
      ...changeLog,
      { date: todayISO(), note: newChangeNote.trim() },
    ]);
    setNewChangeNote("");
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
      section: "vault",
      type: "document",
      title,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      dueDate: expirationDate || null, // For notification/calendar surfacing
      areaId,
      tags: parsedTags,
      isPinned: pinned,
      details: {
        docType: docType || undefined,
        priority,
        refNumber: refNumber.trim() || undefined,
        issuedBy: issuedBy.trim() || undefined,
        country: country.trim() || undefined,
        issueDate: issueDate || undefined,
        expirationDate: expirationDate || undefined,
        renewalReminderDays: renewalReminderDays ? Number(renewalReminderDays) : undefined,
        physicalLocation: physicalLocation.trim() || undefined,
        digitalLocationUrl: digitalLocationUrl.trim() || undefined,
        appliesTo: appliesTo.trim() || undefined,
        sharedWith,
        cost: cost ? Number(cost) : undefined,
        currency: cost ? costCurrency : undefined,
        nextAction: nextAction.trim() || undefined,
        changeLog,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Vault · Document"
      title={existing ? "Update document" : "Track a document"}
      tone="indigo"
      size="lg"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="indigo"
            onClick={handle}
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add document"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        {/* ─── Core ─── */}
        <label className="field full">
          <span>Document name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Passport (Naman), Rental agreement 2026"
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
            <span>Reference / number</span>
            <input
              value={refNumber}
              onChange={(e) => setRefNumber(e.target.value)}
              placeholder="Passport #, license #, agreement #…"
            />
          </label>
          <label className="field">
            <span>Issued by</span>
            <input
              value={issuedBy}
              onChange={(e) => setIssuedBy(e.target.value)}
              placeholder="Government of India, UIDAI…"
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Country</span>
            <input
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="India, USA…"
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
            <span>Issue date</span>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Expiration date</span>
            <input
              type="date"
              value={expirationDate}
              onChange={(e) => setExpirationDate(e.target.value)}
            />
          </label>
        </div>

        <label className="field full">
          <span>Renewal reminder</span>
          <Dropdown
            options={REMINDER_OPTIONS}
            value={renewalReminderDays}
            onChange={setRenewalReminderDays}
            fullWidth
          />
          <small className="field-hint">
            When should we start reminding you before it expires?
          </small>
        </label>

        {/* ─── Location ─── */}
        <div className="modal-section-header">
          <span>Where it lives</span>
        </div>

        <label className="field full">
          <span>Physical location</span>
          <input
            value={physicalLocation}
            onChange={(e) => setPhysicalLocation(e.target.value)}
            placeholder="Home safe, wallet, office cabinet, parents' house…"
          />
        </label>

        <label className="field full">
          <span>Digital copy URL</span>
          <input
            type="url"
            value={digitalLocationUrl}
            onChange={(e) => setDigitalLocationUrl(e.target.value)}
            placeholder="Google Drive folder, DigiLocker, iCloud…"
          />
          <small className="field-hint">
            💡 Store sensitive scans in secure cloud storage, not here.
          </small>
        </label>

        {/* ─── Applies to ─── */}
        <label className="field full">
          <span>Applies to</span>
          <input
            value={appliesTo}
            onChange={(e) => setAppliesTo(e.target.value)}
            placeholder="Self / Spouse (Anita) / Kids (Rahul + Priya)"
          />
        </label>

        {/* ─── Shared with ─── */}
        <div className="field full">
          <span>Shared with</span>
          <div className="milestone-list">
            {sharedWith.map((s, i) => (
              <div key={i} className="milestone-row">
                <input
                  value={s}
                  onChange={(e) =>
                    setSharedWith(sharedWith.map((x, j) => (j === i ? e.target.value : x)))
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setSharedWith(sharedWith.filter((_, j) => j !== i))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newSharedWith}
                onChange={(e) => setNewSharedWith(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSharedWith();
                  }
                }}
                placeholder="Family member, accountant, lawyer…"
              />
              <button type="button" className="row-icon active" onClick={addSharedWith}>
                <Plus size={13} />
              </button>
            </div>
          </div>
          <small className="field-hint">
            Who else has a copy or knows where this is?
          </small>
        </div>

        {/* ─── Cost ─── */}
        <div className="form-grid">
          <label className="field">
            <span>Cost / fee (optional)</span>
            <input
              type="number"
              step="0.01"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="0.00"
            />
          </label>
          <label className="field">
            <span>Currency</span>
            <input
              value={costCurrency}
              onChange={(e) => setCostCurrency(e.target.value)}
              placeholder="INR"
              maxLength={8}
            />
          </label>
        </div>

        {/* ─── Next action ─── */}
        <NextActionField
          value={nextAction}
          onChange={setNextAction}
          placeholder="e.g. Renew passport 6 months before expiration"
          hint="Any renewal step or task to remember?"
        />

        {/* ─── Change log ─── */}
        <div className="field full">
          <span>Change log</span>
          <div className="milestone-list">
            {[...changeLog]
              .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
              .map((c, i) => {
                // Compute original index for editing
                const origIdx = changeLog.findIndex((x) => x === c);
                return (
                  <div key={origIdx} className="milestone-row-full">
                    <input
                      type="date"
                      value={c.date}
                      onChange={(e) =>
                        setChangeLog(
                          changeLog.map((x, j) =>
                            j === origIdx ? { ...x, date: e.target.value } : x,
                          ),
                        )
                      }
                      style={{ maxWidth: 140 }}
                    />
                    <input
                      value={c.note}
                      onChange={(e) =>
                        setChangeLog(
                          changeLog.map((x, j) =>
                            j === origIdx ? { ...x, note: e.target.value } : x,
                          ),
                        )
                      }
                      placeholder="What changed"
                    />
                    <button
                      type="button"
                      className="row-icon"
                      onClick={() => setChangeLog(changeLog.filter((_, j) => j !== origIdx))}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            <div className="milestone-add">
              <input
                value={newChangeNote}
                onChange={(e) => setNewChangeNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addChangeLogEntry();
                  }
                }}
                placeholder="Address updated, replaced lost card…"
              />
              <button type="button" className="row-icon active" onClick={addChangeLogEntry}>
                <Plus size={13} />
              </button>
            </div>
          </div>
          <small className="field-hint">
            Timestamped notes of updates to this document.
          </small>
        </div>

        {/* ─── Cross-links ─── */}
        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related people"
          filterSections={["people"]}
          hint="Beneficiaries, spouse, kids named in this document."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related trips"
          filterSections={["travel"]}
          filterTypes={["trip"]}
          hint="Trips this document is needed for."
        />

        {/* ─── Notes ─── */}
        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything else — special instructions, backup plans…"
          />
        </label>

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