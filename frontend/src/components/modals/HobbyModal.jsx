import { useState } from "react";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const STATE_OPTIONS = [
  { value: "doing", label: "Currently doing", hint: "In your regular rotation" },
  { value: "looking-forward", label: "Looking forward to", hint: "Want to start" },
];

const KIND_OPTIONS = [
  { value: "main", label: "Main hobby" },
  { value: "mini", label: "Mini skill", hint: "Smaller / casual" },
];

export default function HobbyModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [state, setState] = useState(details.state ?? "doing");
  const [kind, setKind] = useState(details.kind ?? "main");
  const [timeInvested, setTimeInvested] = useState(
    details.timeInvested?.toString() ?? "",
  );
  const [note, setNote] = useState(existing?.note ?? "");
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "hobbies",
      type: "hobby",
      title,
      note: note.trim() || null,
      status: state === "doing" ? "active" : "want to",
      isPinned: pinned,
      details: {
        state,
        kind,
        timeInvested: timeInvested ? Number(timeInvested) : 0,
        progressLog: existing?.details?.progressLog ?? [],
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Hobby"
      title={existing ? "Update hobby" : "New hobby"}
      tone="rose"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="rose"
            onClick={handle}
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add hobby"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Hobby name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Running, pottery, chess"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>State</span>
            <Dropdown
              options={STATE_OPTIONS}
              value={state}
              onChange={setState}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Kind</span>
            <Dropdown
              options={KIND_OPTIONS}
              value={kind}
              onChange={setKind}
              fullWidth
            />
          </label>
        </div>

        <label className="field full">
          <span>Hours invested so far (optional)</span>
          <input
            type="number"
            min="0"
            value={timeInvested}
            onChange={(e) => setTimeInvested(e.target.value)}
            placeholder="0"
          />
        </label>

        <label className="field full">
          <span>Why this hobby matters to you</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Progress entries can be added later from the hobby's page."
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