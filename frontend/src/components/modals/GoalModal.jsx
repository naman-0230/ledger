import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import Button from "../shared/Button";
import ProgressBar from "../shared/ProgressBar";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

export default function GoalModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [why, setWhy] = useState(details.why ?? "");
  const [progress, setProgress] = useState(details.progress ?? 0);
  const [targetDate, setTargetDate] = useState(existing?.dueDate ?? "");
  const [milestones, setMilestones] = useState(details.milestones ?? []);
  const [newMs, setNewMs] = useState("");
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addMs() {
    if (!newMs.trim()) return;
    setMilestones([...milestones, { label: newMs.trim(), done: false }]);
    setNewMs("");
  }

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const done = milestones.filter((m) => m.done).length;
    const autoProgress =
      milestones.length > 0
        ? Math.round((done / milestones.length) * 100)
        : progress;
    const ok = await save({
      section: "plan",
      type: "goal",
      title,
      note: why.trim() || null,
      status: existing?.status ?? "active",
      dueDate: targetDate || null,
      isPinned: pinned,
      details: { why, progress: autoProgress, milestones },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow={existing ? "Edit goal" : "New goal"}
      title="A direction to keep in view"
      tone="ink"
      size="lg"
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
            {saving ? "Saving…" : existing ? "Save changes" : "Add goal"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Goal</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Learn conversational Spanish"
            autoFocus
          />
        </label>

        <label className="field full">
          <span>Why does this matter?</span>
          <textarea
            rows={2}
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder="Anchoring the reason helps on hard days."
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Target date</span>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Manual progress ({progress}%)</span>
            <input
              type="range"
              min="0"
              max="100"
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="field full">
          <span>Milestones</span>
          <div className="milestone-list">
            {milestones.map((m, i) => (
              <div key={i} className="milestone-row">
                <input
                  type="checkbox"
                  checked={m.done}
                  onChange={() =>
                    setMilestones(
                      milestones.map((x, j) =>
                        j === i ? { ...x, done: !x.done } : x,
                      ),
                    )
                  }
                />
                <input
                  type="text"
                  value={m.label}
                  onChange={(e) =>
                    setMilestones(
                      milestones.map((x, j) =>
                        j === i ? { ...x, label: e.target.value } : x,
                      ),
                    )
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() =>
                    setMilestones(milestones.filter((_, j) => j !== i))
                  }
                  aria-label="Remove"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                type="text"
                value={newMs}
                onChange={(e) => setNewMs(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addMs();
                  }
                }}
                placeholder="Add a milestone…"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addMs}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
          {milestones.length > 0 && (
            <div className="milestone-progress">
              <ProgressBar
                value={
                  (milestones.filter((m) => m.done).length / milestones.length) *
                  100
                }
                showLabel
              />
            </div>
          )}
        </div>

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