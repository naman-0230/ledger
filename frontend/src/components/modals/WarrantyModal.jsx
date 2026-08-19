import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CURRENCIES } from "../../lib/constants";
import { useDefaultCurrency } from "../../hooks/useSettings";
import AreaPicker from "../shared/AreaPicker";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import NextActionField from "../shared/NextActionField";
import { todayISO } from "../../lib/utils";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const WARRANTY_TYPE_OPTIONS = [
  { value: "", label: "— Select type —" },
  { value: "manufacturer", label: "Manufacturer warranty" },
  { value: "extended", label: "Extended warranty" },
  { value: "service-contract", label: "Service contract / AMC" },
  { value: "lifetime", label: "Lifetime warranty" },
  { value: "return-only", label: "Return-only guarantee" },
  { value: "other", label: "Other" },
];

const PRIORITY_OPTIONS = [
  { value: "critical", label: "Critical" },
  { value: "important", label: "Important" },
  { value: "archival", label: "Archival" },
];

const REMINDER_OPTIONS = [
  { value: "", label: "— No reminder —" },
  { value: "7", label: "7 days before" },
  { value: "30", label: "30 days before" },
  { value: "60", label: "60 days before" },
  { value: "90", label: "90 days before" },
];

// Compute warranty end date from purchaseDate + duration
function computeWarrantyEnd(purchaseDate, months) {
  if (!purchaseDate || !months) return "";
  const d = new Date(`${purchaseDate}T00:00:00`);
  d.setMonth(d.getMonth() + Number(months));
  return d.toISOString().slice(0, 10);
}

export default function WarrantyModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultCurrency = useDefaultCurrency();

  // Core
  const [title, setTitle] = useState(existing?.title ?? "");
  const [brand, setBrand] = useState(details.brand ?? "");
  const [model, setModel] = useState(details.model ?? "");
  const [serialNumber, setSerialNumber] = useState(details.serialNumber ?? "");
  const [warrantyType, setWarrantyType] = useState(details.warrantyType ?? "manufacturer");
  const [priority, setPriority] = useState(details.priority ?? "important");
  const [note, setNote] = useState(existing?.note ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);

  // Dates + duration
  const [purchaseDate, setPurchaseDate] = useState(details.purchaseDate ?? "");
  const [warrantyDurationMonths, setWarrantyDurationMonths] = useState(
    details.warrantyDurationMonths?.toString() ?? "",
  );
  const [warrantyEndDate, setWarrantyEndDate] = useState(details.warrantyEndDate ?? "");
  const [renewalReminderDays, setRenewalReminderDays] = useState(
    details.renewalReminderDays?.toString() ?? "30",
  );

  // Vendor / retailer
  const [retailer, setRetailer] = useState(details.retailer ?? "");

  // Cost
  const [cost, setCost] = useState(existing?.amount?.toString() ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? defaultCurrency);

  // Claim contact
  const claimContact = details.claimContact ?? {};
  const [claimPhone, setClaimPhone] = useState(claimContact.phone ?? "");
  const [claimEmail, setClaimEmail] = useState(claimContact.email ?? "");
  const [claimPortal, setClaimPortal] = useState(claimContact.portal ?? "");

  // Location
  const [physicalLocation, setPhysicalLocation] = useState(details.physicalLocation ?? "");
  const [digitalLocationUrl, setDigitalLocationUrl] = useState(details.digitalLocationUrl ?? "");

  // Next action
  const [nextAction, setNextAction] = useState(details.nextAction ?? "");

  // Claim history
  const [claimHistory, setClaimHistory] = useState(details.claimHistory ?? []);
  const [newClaimDate, setNewClaimDate] = useState("");
  const [newClaimIssue, setNewClaimIssue] = useState("");
  const [newClaimResolution, setNewClaimResolution] = useState("");

  // Change log
  const [changeLog, setChangeLog] = useState(details.changeLog ?? []);
  const [newChangeNote, setNewChangeNote] = useState("");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  // Auto-compute warranty end date when purchase + duration are set (and end not manually overridden)
  const autoEndDate = computeWarrantyEnd(purchaseDate, warrantyDurationMonths);
  const effectiveEndDate = warrantyEndDate || autoEndDate;

  function addClaim() {
    if (!newClaimIssue.trim()) return;
    setClaimHistory([
      ...claimHistory,
      {
        date: newClaimDate || todayISO(),
        issue: newClaimIssue.trim(),
        resolution: newClaimResolution.trim(),
      },
    ]);
    setNewClaimDate("");
    setNewClaimIssue("");
    setNewClaimResolution("");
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
      type: "warranty",
      title,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      amount: cost || null,
      currency,
      dueDate: effectiveEndDate || null,
      areaId,
      tags: parsedTags,
      isPinned: pinned,
      details: {
        brand: brand.trim() || undefined,
        model: model.trim() || undefined,
        serialNumber: serialNumber.trim() || undefined,
        warrantyType: warrantyType || undefined,
        priority,
        purchaseDate: purchaseDate || undefined,
        warrantyDurationMonths: warrantyDurationMonths ? Number(warrantyDurationMonths) : undefined,
        warrantyEndDate: effectiveEndDate || undefined,
        renewalReminderDays: renewalReminderDays ? Number(renewalReminderDays) : undefined,
        retailer: retailer.trim() || undefined,
        claimContact: {
          phone: claimPhone.trim() || undefined,
          email: claimEmail.trim() || undefined,
          portal: claimPortal.trim() || undefined,
        },
        physicalLocation: physicalLocation.trim() || undefined,
        digitalLocationUrl: digitalLocationUrl.trim() || undefined,
        nextAction: nextAction.trim() || undefined,
        claimHistory,
        changeLog,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Vault · Warranty"
      title={existing ? "Update warranty" : "Track a warranty"}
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
            {saving ? "Saving…" : existing ? "Save" : "Add warranty"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        {/* ─── Product ─── */}
        <label className="field full">
          <span>Product name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Samsung 55″ TV, LG Washing Machine"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Brand</span>
            <input
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Samsung, Apple, LG…"
            />
          </label>
          <label className="field">
            <span>Model</span>
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Model number"
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Serial number</span>
            <input
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="For claims"
            />
          </label>
          <label className="field">
            <span>Retailer</span>
            <input
              value={retailer}
              onChange={(e) => setRetailer(e.target.value)}
              placeholder="Amazon, Croma, showroom…"
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Warranty type</span>
            <Dropdown
              options={WARRANTY_TYPE_OPTIONS}
              value={warrantyType}
              onChange={setWarrantyType}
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

        <label className="field full">
          <span>Area (optional)</span>
          <AreaPicker value={areaId} onChange={setAreaId} />
        </label>

        {/* ─── Dates + duration ─── */}
        <div className="modal-section-header">
          <span>Warranty period</span>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Purchase date</span>
            <input
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Duration (months)</span>
            <input
              type="number"
              min="1"
              value={warrantyDurationMonths}
              onChange={(e) => setWarrantyDurationMonths(e.target.value)}
              placeholder="12"
            />
          </label>
        </div>

        <label className="field full">
          <span>Warranty end date</span>
          <input
            type="date"
            value={warrantyEndDate}
            onChange={(e) => setWarrantyEndDate(e.target.value)}
            placeholder={autoEndDate}
          />
          {autoEndDate && !warrantyEndDate && (
            <small className="field-hint">
              Auto-computed: {autoEndDate}. Override above if needed.
            </small>
          )}
        </label>

        <label className="field full">
          <span>Expiration reminder</span>
          <Dropdown
            options={REMINDER_OPTIONS}
            value={renewalReminderDays}
            onChange={setRenewalReminderDays}
            fullWidth
          />
        </label>

        {/* ─── Cost ─── */}
        <div className="form-grid">
          <label className="field">
            <span>Purchase cost</span>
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
            <Dropdown
              options={CURRENCIES.map((c) => ({ value: c, label: c }))}
              value={currency}
              onChange={setCurrency}
              fullWidth
            />
          </label>
        </div>

        {/* ─── Claim contact ─── */}
        <div className="modal-section-header">
          <span>Claim contact</span>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Phone</span>
            <input
              value={claimPhone}
              onChange={(e) => setClaimPhone(e.target.value)}
              placeholder="Toll-free / support number"
            />
          </label>
          <label className="field">
            <span>Email</span>
            <input
              value={claimEmail}
              onChange={(e) => setClaimEmail(e.target.value)}
              placeholder="support@brand.com"
            />
          </label>
        </div>

        <label className="field full">
          <span>Claim portal URL</span>
          <input
            type="url"
            value={claimPortal}
            onChange={(e) => setClaimPortal(e.target.value)}
            placeholder="https://brand.com/warranty-claim"
          />
        </label>

        {/* ─── Location ─── */}
        <div className="modal-section-header">
          <span>Where receipt/docs live</span>
        </div>

        <label className="field full">
          <span>Physical location</span>
          <input
            value={physicalLocation}
            onChange={(e) => setPhysicalLocation(e.target.value)}
            placeholder="Kitchen drawer, home safe…"
          />
        </label>

        <label className="field full">
          <span>Digital copy URL</span>
          <input
            type="url"
            value={digitalLocationUrl}
            onChange={(e) => setDigitalLocationUrl(e.target.value)}
            placeholder="Drive folder, email link…"
          />
        </label>

        {/* ─── Next action ─── */}
        <NextActionField
          value={nextAction}
          onChange={setNextAction}
          placeholder="e.g. Register warranty online before Feb"
          hint="Any pending step for this warranty."
        />

        {/* ─── Claim history ─── */}
        <div className="modal-section-header">
          <span>Claim history</span>
        </div>

        <div className="field full">
          <div className="milestone-list">
            {[...claimHistory]
              .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
              .map((c) => {
                const origIdx = claimHistory.findIndex((x) => x === c);
                return (
                  <div key={origIdx} className="milestone-row-full">
                    <input
                      type="date"
                      value={c.date}
                      onChange={(e) =>
                        setClaimHistory(
                          claimHistory.map((x, j) =>
                            j === origIdx ? { ...x, date: e.target.value } : x,
                          ),
                        )
                      }
                      style={{ maxWidth: 140 }}
                    />
                    <input
                      value={c.issue}
                      onChange={(e) =>
                        setClaimHistory(
                          claimHistory.map((x, j) =>
                            j === origIdx ? { ...x, issue: e.target.value } : x,
                          ),
                        )
                      }
                      placeholder="Issue"
                    />
                    <input
                      value={c.resolution ?? ""}
                      onChange={(e) =>
                        setClaimHistory(
                          claimHistory.map((x, j) =>
                            j === origIdx ? { ...x, resolution: e.target.value } : x,
                          ),
                        )
                      }
                      placeholder="Resolution"
                    />
                    <button
                      type="button"
                      className="row-icon"
                      onClick={() => setClaimHistory(claimHistory.filter((_, j) => j !== origIdx))}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            <div className="claim-add">
              <div className="form-grid">
                <input
                  type="date"
                  value={newClaimDate}
                  onChange={(e) => setNewClaimDate(e.target.value)}
                />
                <input
                  value={newClaimIssue}
                  onChange={(e) => setNewClaimIssue(e.target.value)}
                  placeholder="Issue"
                />
              </div>
              <div className="milestone-add">
                <input
                  value={newClaimResolution}
                  onChange={(e) => setNewClaimResolution(e.target.value)}
                  placeholder="Resolution (optional)"
                />
                <button type="button" className="row-icon active" onClick={addClaim}>
                  <Plus size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ─── Change log ─── */}
        <div className="field full">
          <span>Change log</span>
          <div className="milestone-list">
            {[...changeLog]
              .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
              .map((c) => {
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
                placeholder="Extended warranty added, moved to garage…"
              />
              <button type="button" className="row-icon active" onClick={addChangeLogEntry}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Cross-links ─── */}
        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="reference"
          label="Related wishlist / purchase"
          filterSections={["wishlist"]}
          hint="Which wishlist item did this warranty come from?"
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related homecare / vehicle"
          filterSections={["homecare", "vehicle"]}
          hint="Home appliance or vehicle this covers."
        />

        {/* ─── Notes ─── */}
        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Special terms, exclusions, useful reminders…"
          />
        </label>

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