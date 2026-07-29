import { useState } from "react";
import { CURRENCIES } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const CYCLES = [
  { value: "monthly", label: "Monthly", hint: "Every month" },
  { value: "yearly", label: "Yearly", hint: "Once a year" },
  { value: "weekly", label: "Weekly", hint: "Every week" },
];

export default function SubscriptionModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? "USD");
  const [billingCycle, setBillingCycle] = useState(
    details.billingCycle ?? "monthly",
  );
  const [renewalDate, setRenewalDate] = useState(existing?.dueDate ?? "");
  const [cancelUrl, setCancelUrl] = useState(details.cancelUrl ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);
  const [recurrence, setRecurrence] = useState(existing?.recurrence ?? "monthly");
  const [autoRoll, setAutoRoll] = useState(
    existing?.recurrence !== null && existing?.recurrence !== undefined,
  );

  async function handle(e) {
    e.preventDefault();
    if (!title.trim() || !amount) return;
    const ok = await save({
      section: "finance",
      type: "subscription",
      title,
      amount,
      currency,
      dueDate: renewalDate || null,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      details: { billingCycle, cancelUrl: cancelUrl.trim() || undefined },
      recurrence: autoRoll ? recurrence : null,
      recurrenceInterval: 1,
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Subscription"
      title={existing ? "Update service" : "Track a subscription"}
      tone="emerald"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="emerald"
            onClick={handle}
            disabled={saving || !title.trim() || !amount}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add subscription"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Service name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Netflix, Spotify, Gym"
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
            <span>Billing cycle</span>
            <Dropdown
              options={CYCLES}
              value={billingCycle}
              onChange={setBillingCycle}
              fullWidth
            />
          </label>
        </div>

        <label className="field full">
          <span>Next renewal date</span>
          <input
            type="date"
            value={renewalDate}
            onChange={(e) => setRenewalDate(e.target.value)}
          />
        </label>

        <label className="pin-line">
          <input
            type="checkbox"
            checked={autoRoll}
            onChange={(e) => setAutoRoll(e.target.checked)}
          />
          <span>Auto-roll renewal date forward each cycle</span>
        </label>

        <label className="field full">
          <span>Cancel URL (for future you)</span>
          <input
            type="url"
            value={cancelUrl}
            onChange={(e) => setCancelUrl(e.target.value)}
            placeholder="https://…/account/cancel"
          />
        </label>

        <label className="field full">
          <span>Note</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Which account, which plan…"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}