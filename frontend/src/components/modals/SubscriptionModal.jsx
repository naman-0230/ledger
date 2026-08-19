import { useState } from "react";
import { CURRENCIES, DEFAULT_CURRENCY } from "../../lib/constants";
import { useDefaultCurrency } from "../../hooks/useSettings";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import CategoryPicker from "../shared/CategoryPicker";
import AccountPicker from "../shared/AccountPicker";
import DeleteForeverPopover from "../shared/DeleteForeverPopover";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const API_URL = import.meta.env.VITE_API_URL;

const CYCLES = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "weekly", label: "Weekly" },
  { value: "quarterly", label: "Quarterly" },
];

const SUB_TYPES = [
  { value: "subscription", label: "Subscription", hint: "Netflix, Spotify" },
  { value: "bill", label: "Bill", hint: "Electricity, rent" },
  { value: "recurring-income", label: "Recurring income", hint: "Salary, pension" },
];

function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export default function SubscriptionModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultCurrency = useDefaultCurrency();

  const [title, setTitle] = useState(existing?.title ?? "");
  const [subType, setSubType] = useState(
    details.subType ?? (existing?.type === "subscription" ? "subscription" : "subscription"),
  );
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? defaultCurrency);
  const [billingCycle, setBillingCycle] = useState(details.billingCycle ?? "monthly");
  const [renewalDate, setRenewalDate] = useState(existing?.dueDate ?? "");
  const [cancelUrl, setCancelUrl] = useState(details.cancelUrl ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? null);
  const [accountId, setAccountId] = useState(existing?.accountId ?? null);

  // New fields
  const [trialEndDate, setTrialEndDate] = useState(details.trialEndDate ?? "");
  const [sharedWith, setSharedWith] = useState(
    details.sharedWith?.toString() ?? "",
  );
  const [yourShare, setYourShare] = useState(details.yourShare ?? "");
  const [lastUsed, setLastUsed] = useState(details.lastUsed ?? "");
  const [subcategory, setSubcategory] = useState(details.subcategory ?? "");

  const [recurrence, setRecurrence] = useState(existing?.recurrence ?? "monthly");
  const [autoRoll, setAutoRoll] = useState(
    existing?.recurrence !== null && existing?.recurrence !== undefined,
  );
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  const isIncome = subType === "recurring-income";

  // Yearly projection
  const monthlyAmount = Number(amount || 0);
  const yearlyProjection =
    billingCycle === "monthly"
      ? monthlyAmount * 12
      : billingCycle === "weekly"
        ? monthlyAmount * 52
        : billingCycle === "quarterly"
          ? monthlyAmount * 4
          : monthlyAmount; // yearly

  async function handle(e) {
    e?.preventDefault();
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
      categoryId,
      accountId,
      details: {
        billingCycle,
        cancelUrl: cancelUrl.trim() || undefined,
        subType,
        trialEndDate: trialEndDate || undefined,
        sharedWith: sharedWith ? Number(sharedWith) : undefined,
        yourShare: yourShare ? Number(yourShare).toFixed(2) : undefined,
        lastUsed: lastUsed || undefined,
        subcategory: subcategory.trim() || undefined,
      },
      recurrence: autoRoll ? recurrence : null,
      recurrenceInterval: 1,
    });
    if (ok) onClose();
  }

  async function handleHardDelete() {
    if (!existing) return;
    try {
      const res = await fetch(`${API_URL}/items/${existing.id}/hard`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setDeleteOpen(false);
      await onSaved();
      onClose();
    } catch {
      alert("Could not delete.");
    }
  }

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        eyebrow={isIncome ? "Recurring income" : "Recurring expense"}
        title={existing?.id ? "Update" : "Track a recurring payment"}
        tone="emerald"
        size="lg"
        footer={
          <>
            {existing?.id && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ marginRight: "auto", color: "var(--warn)" }}
                onClick={() => setDeleteOpen(true)}
              >
                Delete forever
              </button>
            )}
            <Button variant="soft" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              tone="emerald"
              onClick={handle}
              disabled={saving || !title.trim() || !amount}
            >
              {saving ? "Saving…" : existing?.id ? "Save" : "Add"}
            </Button>
          </>
        }
      >
        <form onSubmit={handle} className="modal-form">
          {/* Type selector */}
          <label className="field full">
            <span>Type</span>
            <Dropdown
              options={SUB_TYPES}
              value={subType}
              onChange={setSubType}
              fullWidth
            />
          </label>

          <label className="field full">
            <span>{isIncome ? "Source name" : "Service name"}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isIncome
                  ? "e.g. Salary, Pension, Rental income"
                  : "e.g. Netflix, Electricity, Gym"
              }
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

          {/* Yearly projection hint */}
          {amount && (
            <div className="sub-projection">
              ≈ {new Intl.NumberFormat(undefined, {
                style: "currency",
                currency,
                maximumFractionDigits: 0,
              }).format(yearlyProjection)}/year
            </div>
          )}

          <div className="form-grid">
            <label className="field">
              <span>Next renewal date</span>
              <input
                type="date"
                value={renewalDate}
                onChange={(e) => setRenewalDate(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Trial ends (optional)</span>
              <input
                type="date"
                value={trialEndDate}
                onChange={(e) => setTrialEndDate(e.target.value)}
              />
            </label>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>Category</span>
              <CategoryPicker
                value={categoryId}
                onChange={setCategoryId}
                transactionType={isIncome ? "income" : "expense"}
              />
            </label>
            <label className="field">
              <span>Account</span>
              <AccountPicker value={accountId} onChange={setAccountId} />
            </label>
          </div>

          {/* Shared with friends */}
          <div className="form-grid">
            <label className="field">
              <span>Shared with (# people)</span>
              <input
                type="number"
                min="0"
                max="20"
                value={sharedWith}
                onChange={(e) => setSharedWith(e.target.value)}
                placeholder="0 = just you"
              />
            </label>
            {Number(sharedWith) > 0 && (
              <label className="field">
                <span>Your share ({currency})</span>
                <input
                  type="number"
                  step="0.01"
                  value={yourShare}
                  onChange={(e) => setYourShare(e.target.value)}
                  placeholder={
                    amount
                      ? (Number(amount) / (Number(sharedWith) + 1)).toFixed(2)
                      : "0.00"
                  }
                />
              </label>
            )}
          </div>

          {/* Usage tracking */}
          {!isIncome && (
            <label className="field full">
              <span>Last used (optional — helps detect zombies)</span>
              <input
                type="date"
                value={lastUsed}
                onChange={(e) => setLastUsed(e.target.value)}
              />
            </label>
          )}

          {/* Auto-roll */}
          <label className="pin-line">
            <input
              type="checkbox"
              checked={autoRoll}
              onChange={(e) => setAutoRoll(e.target.checked)}
            />
            <span>Auto-roll renewal date forward each cycle</span>
          </label>

          {!isIncome && (
            <label className="field full">
              <span>Cancel URL (for future you)</span>
              <input
                type="url"
                value={cancelUrl}
                onChange={(e) => setCancelUrl(e.target.value)}
                placeholder="https://…/account/cancel"
              />
            </label>
          )}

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

      {deleteOpen && (
        <DeleteForeverPopover
          title="Delete this recurring item forever?"
          onConfirm={handleHardDelete}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
    </>
  );
}