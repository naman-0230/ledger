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

const POLICY_TYPE_OPTIONS = [
  { value: "", label: "— Select type —" },
  { value: "health", label: "Health" },
  { value: "life", label: "Life / term" },
  { value: "auto", label: "Auto / motor" },
  { value: "home", label: "Home / renters" },
  { value: "travel", label: "Travel" },
  { value: "disability", label: "Disability" },
  { value: "critical-illness", label: "Critical illness" },
  { value: "pet", label: "Pet" },
  { value: "gadget", label: "Gadget / device" },
  { value: "other", label: "Other" },
];

const FREQUENCY_OPTIONS = [
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "semi-annually", label: "Semi-annually" },
  { value: "annually", label: "Annually" },
  { value: "one-time", label: "One-time" },
];

const PRIORITY_OPTIONS = [
  { value: "critical", label: "Critical" },
  { value: "important", label: "Important" },
  { value: "archival", label: "Archival" },
];

const REMINDER_OPTIONS = [
  { value: "", label: "— No reminder —" },
  { value: "7", label: "7 days before" },
  { value: "14", label: "14 days before" },
  { value: "30", label: "30 days before" },
  { value: "60", label: "60 days before" },
  { value: "90", label: "90 days before" },
];

const CLAIM_STATUS_OPTIONS = [
  { value: "filed", label: "Filed" },
  { value: "processing", label: "Processing" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "paid", label: "Paid" },
];

export default function InsuranceModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultCurrency = useDefaultCurrency();

  // Core
  const [title, setTitle] = useState(existing?.title ?? "");
  const [insurer, setInsurer] = useState(details.insurer ?? "");
  const [policyNumber, setPolicyNumber] = useState(details.policyNumber ?? "");
  const [policyType, setPolicyType] = useState(details.policyType ?? "");
  const [priority, setPriority] = useState(details.priority ?? "important");
  const [note, setNote] = useState(existing?.note ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);

  // Financial
  const [coverageAmount, setCoverageAmount] = useState(details.coverageAmount?.toString() ?? "");
  const [premium, setPremium] = useState(existing?.amount?.toString() ?? "");
  const [premiumFrequency, setPremiumFrequency] = useState(details.premiumFrequency ?? "annually");
  const [deductible, setDeductible] = useState(details.deductible?.toString() ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? defaultCurrency);

  // Dates
  const [startDate, setStartDate] = useState(details.startDate ?? "");
  const [renewalDate, setRenewalDate] = useState(details.renewalDate ?? "");
  const [renewalReminderDays, setRenewalReminderDays] = useState(
    details.renewalReminderDays?.toString() ?? "30",
  );

  // Agent
  const agent = details.agent ?? {};
  const [agentName, setAgentName] = useState(agent.name ?? "");
  const [agentPhone, setAgentPhone] = useState(agent.phone ?? "");
  const [agentEmail, setAgentEmail] = useState(agent.email ?? "");

  // Coverage
  const [beneficiaries, setBeneficiaries] = useState(details.beneficiaries ?? []);
  const [newBeneficiary, setNewBeneficiary] = useState("");
  const [coveredPersons, setCoveredPersons] = useState(details.coveredPersons ?? []);
  const [newCoveredPerson, setNewCoveredPerson] = useState("");

  // Location
  const [physicalLocation, setPhysicalLocation] = useState(details.physicalLocation ?? "");
  const [policyUrl, setPolicyUrl] = useState(details.policyUrl ?? "");

  // Emergency
  const [helpline, setHelpline] = useState(details.helpline ?? "");

  // Next action
  const [nextAction, setNextAction] = useState(details.nextAction ?? "");

  // Claim history
  const [claimHistory, setClaimHistory] = useState(details.claimHistory ?? []);
  const [newClaimDate, setNewClaimDate] = useState("");
  const [newClaimAmount, setNewClaimAmount] = useState("");
  const [newClaimStatus, setNewClaimStatus] = useState("filed");
  const [newClaimNote, setNewClaimNote] = useState("");

  // Change log
  const [changeLog, setChangeLog] = useState(details.changeLog ?? []);
  const [newChangeNote, setNewChangeNote] = useState("");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addBeneficiary() {
    if (!newBeneficiary.trim()) return;
    setBeneficiaries([...beneficiaries, newBeneficiary.trim()]);
    setNewBeneficiary("");
  }

  function addCoveredPerson() {
    if (!newCoveredPerson.trim()) return;
    setCoveredPersons([...coveredPersons, newCoveredPerson.trim()]);
    setNewCoveredPerson("");
  }

  function addClaim() {
    if (!newClaimNote.trim() && !newClaimAmount) return;
    setClaimHistory([
      ...claimHistory,
      {
        date: newClaimDate || todayISO(),
        amount: newClaimAmount ? Number(newClaimAmount) : undefined,
        status: newClaimStatus,
        note: newClaimNote.trim(),
      },
    ]);
    setNewClaimDate("");
    setNewClaimAmount("");
    setNewClaimStatus("filed");
    setNewClaimNote("");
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
      type: "insurance",
      title,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      amount: premium || null,
      currency,
      dueDate: renewalDate || null,
      areaId,
      tags: parsedTags,
      isPinned: pinned,
      details: {
        insurer: insurer.trim() || undefined,
        policyNumber: policyNumber.trim() || undefined,
        policyType: policyType || undefined,
        priority,
        coverageAmount: coverageAmount ? Number(coverageAmount) : undefined,
        premium: premium ? Number(premium) : undefined,
        premiumFrequency,
        deductible: deductible ? Number(deductible) : undefined,
        startDate: startDate || undefined,
        renewalDate: renewalDate || undefined,
        renewalReminderDays: renewalReminderDays ? Number(renewalReminderDays) : undefined,
        agent: {
          name: agentName.trim() || undefined,
          phone: agentPhone.trim() || undefined,
          email: agentEmail.trim() || undefined,
        },
        beneficiaries,
        coveredPersons,
        physicalLocation: physicalLocation.trim() || undefined,
        policyUrl: policyUrl.trim() || undefined,
        helpline: helpline.trim() || undefined,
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
      eyebrow="Vault · Insurance"
      title={existing ? "Update policy" : "Track a policy"}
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
            {saving ? "Saving…" : existing ? "Save" : "Add policy"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        {/* ─── Core ─── */}
        <label className="field full">
          <span>Policy name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. HDFC Health Suraksha, LIC Term Plan"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Insurer</span>
            <input
              value={insurer}
              onChange={(e) => setInsurer(e.target.value)}
              placeholder="HDFC Ergo, LIC, Star Health…"
            />
          </label>
          <label className="field">
            <span>Policy number</span>
            <input
              value={policyNumber}
              onChange={(e) => setPolicyNumber(e.target.value)}
              placeholder="Reference number"
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Policy type</span>
            <Dropdown
              options={POLICY_TYPE_OPTIONS}
              value={policyType}
              onChange={setPolicyType}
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

        {/* ─── Financial ─── */}
        <div className="modal-section-header">
          <span>Financials</span>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Coverage amount</span>
            <input
              type="number"
              step="1"
              value={coverageAmount}
              onChange={(e) => setCoverageAmount(e.target.value)}
              placeholder="500000"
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

        <div className="form-grid-3">
          <label className="field">
            <span>Premium</span>
            <input
              type="number"
              step="0.01"
              value={premium}
              onChange={(e) => setPremium(e.target.value)}
              placeholder="12000"
            />
          </label>
          <label className="field">
            <span>Frequency</span>
            <Dropdown
              options={FREQUENCY_OPTIONS}
              value={premiumFrequency}
              onChange={setPremiumFrequency}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Deductible</span>
            <input
              type="number"
              step="0.01"
              value={deductible}
              onChange={(e) => setDeductible(e.target.value)}
              placeholder="Optional"
            />
          </label>
        </div>

        {/* ─── Dates ─── */}
        <div className="modal-section-header">
          <span>Coverage period</span>
        </div>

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
            <span>Renewal date</span>
            <input
              type="date"
              value={renewalDate}
              onChange={(e) => setRenewalDate(e.target.value)}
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
        </label>

        {/* ─── Agent ─── */}
        <div className="modal-section-header">
          <span>Agent / support</span>
        </div>

        <label className="field full">
          <span>Agent name</span>
          <input
            value={agentName}
            onChange={(e) => setAgentName(e.target.value)}
            placeholder="Agent's name"
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Agent phone</span>
            <input
              value={agentPhone}
              onChange={(e) => setAgentPhone(e.target.value)}
              placeholder="+91…"
            />
          </label>
          <label className="field">
            <span>Agent email</span>
            <input
              value={agentEmail}
              onChange={(e) => setAgentEmail(e.target.value)}
              placeholder="agent@insurer.com"
            />
          </label>
        </div>

        <label className="field full">
          <span>24/7 helpline</span>
          <input
            value={helpline}
            onChange={(e) => setHelpline(e.target.value)}
            placeholder="Toll-free claim helpline"
          />
        </label>

        {/* ─── Coverage details ─── */}
        <div className="modal-section-header">
          <span>Who's covered</span>
        </div>

        <div className="field full">
          <span>Covered persons</span>
          <div className="milestone-list">
            {coveredPersons.map((p, i) => (
              <div key={i} className="milestone-row">
                <input
                  value={p}
                  onChange={(e) =>
                    setCoveredPersons(coveredPersons.map((x, j) => (j === i ? e.target.value : x)))
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setCoveredPersons(coveredPersons.filter((_, j) => j !== i))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newCoveredPerson}
                onChange={(e) => setNewCoveredPerson(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCoveredPerson();
                  }
                }}
                placeholder="Self, spouse, kids…"
              />
              <button type="button" className="row-icon active" onClick={addCoveredPerson}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        <div className="field full">
          <span>Beneficiaries</span>
          <div className="milestone-list">
            {beneficiaries.map((b, i) => (
              <div key={i} className="milestone-row">
                <input
                  value={b}
                  onChange={(e) =>
                    setBeneficiaries(beneficiaries.map((x, j) => (j === i ? e.target.value : x)))
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setBeneficiaries(beneficiaries.filter((_, j) => j !== i))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newBeneficiary}
                onChange={(e) => setNewBeneficiary(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addBeneficiary();
                  }
                }}
                placeholder="Nominee's name"
              />
              <button type="button" className="row-icon active" onClick={addBeneficiary}>
                <Plus size={13} />
              </button>
            </div>
          </div>
          <small className="field-hint">
            Cross-link to actual People items below for full context.
          </small>
        </div>

        {/* ─── Location ─── */}
        <div className="modal-section-header">
          <span>Where policy lives</span>
        </div>

        <label className="field full">
          <span>Physical location</span>
          <input
            value={physicalLocation}
            onChange={(e) => setPhysicalLocation(e.target.value)}
            placeholder="Home safe, agent's office…"
          />
        </label>

        <label className="field full">
          <span>Policy document URL</span>
          <input
            type="url"
            value={policyUrl}
            onChange={(e) => setPolicyUrl(e.target.value)}
            placeholder="Insurer's portal, Drive folder…"
          />
        </label>

        {/* ─── Next action ─── */}
        <NextActionField
          value={nextAction}
          onChange={setNextAction}
          placeholder="e.g. Add newborn to policy"
          hint="Pending step for this policy."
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
                  <div key={origIdx} className="claim-history-row">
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
                    />
                    <input
                      type="number"
                      value={c.amount ?? ""}
                      onChange={(e) =>
                        setClaimHistory(
                          claimHistory.map((x, j) =>
                            j === origIdx
                              ? { ...x, amount: e.target.value ? Number(e.target.value) : undefined }
                              : x,
                          ),
                        )
                      }
                      placeholder="Amount"
                    />
                    <select
                      value={c.status}
                      onChange={(e) =>
                        setClaimHistory(
                          claimHistory.map((x, j) =>
                            j === origIdx ? { ...x, status: e.target.value } : x,
                          ),
                        )
                      }
                    >
                      {CLAIM_STATUS_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={c.note ?? ""}
                      onChange={(e) =>
                        setClaimHistory(
                          claimHistory.map((x, j) =>
                            j === origIdx ? { ...x, note: e.target.value } : x,
                          ),
                        )
                      }
                      placeholder="Note"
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
            <div className="claim-history-add">
              <input
                type="date"
                value={newClaimDate}
                onChange={(e) => setNewClaimDate(e.target.value)}
              />
              <input
                type="number"
                value={newClaimAmount}
                onChange={(e) => setNewClaimAmount(e.target.value)}
                placeholder="Amount"
              />
              <select
                value={newClaimStatus}
                onChange={(e) => setNewClaimStatus(e.target.value)}
              >
                {CLAIM_STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <input
                value={newClaimNote}
                onChange={(e) => setNewClaimNote(e.target.value)}
                placeholder="Reason / note"
              />
              <button type="button" className="row-icon active" onClick={addClaim}>
                <Plus size={13} />
              </button>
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
                placeholder="Increased sum insured, added rider…"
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
          linkType="related"
          label="Related people (beneficiaries, insured)"
          filterSections={["people"]}
          hint="Family members named in this policy."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related vehicle / home"
          filterSections={["vehicle", "homecare"]}
          hint="Vehicle or property covered."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Linked finance subscription"
          filterSections={["finance"]}
          filterTypes={["subscription"]}
          hint="If premium is auto-debited as a recurring subscription."
        />

        {/* ─── Notes ─── */}
        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Coverage details, exclusions, notes…"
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