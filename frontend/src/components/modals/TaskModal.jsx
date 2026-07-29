import { Flag } from "lucide-react";
import { useState } from "react";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const PRIORITIES = [
  { value: "low", label: "Low", hint: "No rush" },
  { value: "normal", label: "Normal", hint: "Default" },
  { value: "high", label: "High", hint: "Focus today" },
];

const RECURRENCE_OPTIONS = [
  { value: "", label: "Doesn't repeat" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

export default function TaskModal({ open, onClose, onSaved, existing, presetDueDate }) {
  const [title, setTitle] = useState(existing?.title ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [dueDate, setDueDate] = useState(existing?.dueDate ?? presetDueDate ?? "");
  const [priority, setPriority] = useState(existing?.details?.priority ?? "normal");
  const [recurrence, setRecurrence] = useState(existing?.recurrence ?? "");
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);
  const [tags, setTags] = useState(existing?.tags.join(", ") ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "plan",
      type: "task",
      title,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      dueDate: dueDate || null,
      isPinned: pinned,
      tags: tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      details: { priority },
      recurrence: recurrence || null,
      recurrenceInterval: 1,
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow={existing ? "Edit task" : "New task"}
      title={existing ? "Update this task" : "What needs doing?"}
      tone="ink"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handle}
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save changes" : "Add task"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Task</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Reply to Sam"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Due date</span>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Priority</span>
            <Dropdown
              options={PRIORITIES}
              value={priority}
              onChange={setPriority}
              fullWidth
            />
          </label>
        </div>

        <label className="field full">
          <span>Repeats</span>
          <Dropdown
            options={RECURRENCE_OPTIONS}
            value={recurrence}
            onChange={setRecurrence}
            fullWidth
          />
        </label>

        <label className="field full">
          <span>Note (optional)</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Extra context…"
          />
        </label>

        <label className="field full">
          <span>Tags</span>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="comma, separated"
          />
        </label>

        <label className="pin-line">
          <input
            type="checkbox"
            checked={pinned}
            onChange={(e) => setPinned(e.target.checked)}
          />
          <Flag size={13} /> Pin this to Home
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}