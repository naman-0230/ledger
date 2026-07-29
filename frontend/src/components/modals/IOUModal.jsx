import { useState } from "react";
import { CURRENCIES } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

export default function IOUModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [person, setPerson] = useState(existing?.title ?? "");
  const [direction, setDirection] = useState(details.direction ?? "they-owe");
  const [amount, setAmount] = useState(existing?.amount ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? "USD");
  const [note, setNote] = useState(existing?.note ?? "");
  const [dueDate, setDueDate] = useState(existing?.dueDate ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!person.trim() || !amount) return;
    const ok = await save({
      section: "finance",
      type: "iou",
      title: person,
      note: note.trim() || null,
      amount,
      currency,
      dueDate: dueDate || null,
      status: existing?.status ?? "active",
      details: { direction },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Owed"
      title={existing ? "Update IOU" : "New IOU"}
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
            disabled={saving || !person.trim() || !amount}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add IOU"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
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

        <label className="field full">
          <span>Person's name</span>
          <input
            value={person}
            onChange={(e) => setPerson(e.target.value)}
            placeholder="e.g. Sam"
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
            <span>Expected settlement date</span>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>
        </div>

        <label className="field full">
          <span>What was it for?</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Dinner, cab share, loan…"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}