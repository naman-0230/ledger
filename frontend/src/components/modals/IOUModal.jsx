import { useState } from "react";
import { CURRENCIES, DEFAULT_CURRENCY } from "../../lib/constants";
import { useDefaultCurrency } from "../../hooks/useSettings";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import AccountPicker from "../shared/AccountPicker";
import PersonPicker from "../shared/PersonPicker";
import DeleteForeverPopover from "../shared/DeleteForeverPopover";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const API_URL = import.meta.env.VITE_API_URL;

const PAYMENT_METHODS = [
  { value: "", label: "— Not specified —" },
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank", label: "Bank transfer" },
  { value: "card", label: "Card" },
  { value: "venmo", label: "Venmo / PayPal" },
  { value: "other", label: "Other" },
];

function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export default function IOUModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const defaultCurrency = useDefaultCurrency();

  const [person, setPerson] = useState(existing?.title ?? "");
  const [linkedPersonId, setLinkedPersonId] = useState(
    details.linkedPersonId ?? null,
  );
  const [direction, setDirection] = useState(details.direction ?? "they-owe");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? defaultCurrency);
  const [note, setNote] = useState(existing?.note ?? "");
  const [dueDate, setDueDate] = useState(existing?.dueDate ?? "");
  const [accountId, setAccountId] = useState(existing?.accountId ?? null);
  const [paymentMethod, setPaymentMethod] = useState(
    details.paymentMethod ?? "",
  );

  // Partial settlement
  const [paidSoFar, setPaidSoFar] = useState(
    details.paidSoFar?.toString() ?? "0",
  );

  const [deleteOpen, setDeleteOpen] = useState(false);
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  const totalAmount = Number(amount || 0);
  const paid = Number(paidSoFar || 0);
  const remaining = Math.max(0, totalAmount - paid);
  const isFullySettled = remaining <= 0 && totalAmount > 0;

  async function handle(e) {
    e?.preventDefault();
    if (!person.trim() || !amount) return;

    const ok = await save({
      section: "finance",
      type: "iou",
      title: person,
      note: note.trim() || null,
      amount,
      currency,
      dueDate: dueDate || null,
      status: isFullySettled ? "settled" : existing?.status ?? "active",
      accountId,
      details: {
        direction,
        linkedPersonId: linkedPersonId ?? undefined,
        paymentMethod: paymentMethod || undefined,
        paidSoFar: paid > 0 ? paid : undefined,
      },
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

  // When user picks a person from People section, auto-fill the name
  function handlePersonSelect(personId) {
    setLinkedPersonId(personId);
    // We can't easily get the person's title from here without fetching,
    // but the PersonPicker shows names — user will type the name manually
    // OR we fetch it. For now, just link the ID.
  }

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        eyebrow="IOU"
        title={existing ? "Update IOU" : "Who owes whom?"}
        tone="emerald"
        size="lg"
        footer={
          <>
            {existing && (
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
              disabled={saving || !person.trim() || !amount}
            >
              {saving ? "Saving…" : existing ? "Save" : "Add IOU"}
            </Button>
          </>
        }
      >
        <form onSubmit={handle} className="modal-form">
          {/* Direction toggle */}
          <div className="type-toggle">
            <button
              type="button"
              className={
                direction === "they-owe" ? "type-active income" : "type-btn"
              }
              onClick={() => setDirection("they-owe")}
            >
              They owe you
            </button>
            <button
              type="button"
              className={
                direction === "you-owe" ? "type-active expense" : "type-btn"
              }
              onClick={() => setDirection("you-owe")}
            >
              You owe them
            </button>
          </div>

          {/* Person name + link to People */}
          <div className="form-grid">
            <label className="field">
              <span>Person's name</span>
              <input
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                placeholder="e.g. Sam"
                autoFocus
              />
            </label>
            <label className="field">
              <span>Link to People (optional)</span>
              <PersonPicker
                value={linkedPersonId}
                onChange={handlePersonSelect}
              />
              <small className="field-hint">
                Connect to your People section for birthday + contact details.
              </small>
            </label>
          </div>

          {/* Amount + currency */}
          <div className="form-grid">
            <label className="field">
              <span>Total amount</span>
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
              <span>Settlement date (optional)</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </label>
          </div>

          {/* Partial settlement */}
          {existing && (
            <div className="iou-settlement">
              <label className="field">
                <span>Amount paid so far</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={amount}
                  value={paidSoFar}
                  onChange={(e) => setPaidSoFar(e.target.value)}
                  placeholder="0.00"
                />
              </label>
              <div className="iou-settlement-status">
                {isFullySettled ? (
                  <span className="iou-settled-badge">✓ Fully settled</span>
                ) : paid > 0 ? (
                  <span className="iou-partial-badge">
                    {((paid / totalAmount) * 100).toFixed(0)}% paid ·{" "}
                    {new Intl.NumberFormat(undefined, {
                      style: "currency",
                      currency,
                      maximumFractionDigits: 0,
                    }).format(remaining)}{" "}
                    remaining
                  </span>
                ) : null}
              </div>
            </div>
          )}

          {/* Payment method + account */}
          <div className="form-grid">
            <label className="field">
              <span>Payment method</span>
              <Dropdown
                options={PAYMENT_METHODS}
                value={paymentMethod}
                onChange={setPaymentMethod}
                fullWidth
              />
            </label>
            <label className="field">
              <span>Account</span>
              <AccountPicker value={accountId} onChange={setAccountId} />
            </label>
          </div>

          {/* Note */}
          <label className="field full">
            <span>What was it for?</span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Dinner, cab share, loan, rent split…"
            />
          </label>

          {/* Attachment hint */}
          {existing && (
            <p className="field-hint" style={{ padding: "8px 0" }}>
              💡 Payment proof screenshots can be added on the item's detail
              page via Attachments.
            </p>
          )}

          {error && <p className="modal-error">{error}</p>}
        </form>
      </ModalShell>

      {deleteOpen && (
        <DeleteForeverPopover
          title="Delete this IOU forever?"
          message="The record will be permanently removed."
          onConfirm={handleHardDelete}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
    </>
  );
}