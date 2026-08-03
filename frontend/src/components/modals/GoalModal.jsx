import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ProgressBar from "../shared/ProgressBar";
import AreaPicker from "../shared/AreaPicker";
import LinkedItemsPicker from "../shared/LinkedItemsPicker";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";
import ItemLinksPicker from "../shared/ItemLinksPicker";

const API_URL = import.meta.env.VITE_API_URL;

const STATUS_OPTIONS = [
  { value: "active", label: "Active", hint: "Working on it" },
  { value: "paused", label: "Paused", hint: "On hold, come back later" },
  { value: "achieved", label: "Achieved", hint: "Done, celebrate" },
  { value: "dropped", label: "Dropped", hint: "Not pursuing anymore" },
];

function newMilestoneId() {
  return `ms_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function GoalModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};

  const [title, setTitle] = useState(existing?.title ?? "");
  const [why, setWhy] = useState(details.why ?? "");
  const [progress, setProgress] = useState(details.progress ?? 0);
  const [targetDate, setTargetDate] = useState(existing?.dueDate ?? "");
  const [nextReviewDate, setNextReviewDate] = useState(
    details.nextReviewDate ?? "",
  );
  const [category, setCategory] = useState(details.category ?? "");
  const [status, setStatus] = useState(existing?.status ?? "active");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);

  const [milestones, setMilestones] = useState(() => {
    const list = details.milestones ?? [];
    return list.map((m) => ({
      id: m.id ?? newMilestoneId(),
      text: m.text ?? m.label ?? "",
      done: Boolean(m.done),
      dueDate: m.dueDate ?? "",
    }));
  });
  const [newMs, setNewMs] = useState("");

  // Load items so LinkedItemsPicker can populate task/habit lists
  const [items, setItems] = useState([]);
  useEffect(() => {
    fetch(`${API_URL}/items?section=plan`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setItems(data.items ?? []))
      .catch(() => {});
  }, []);

  // Existing linked IDs — computed from items that already point to this goal
  const [linkedTaskIds, setLinkedTaskIds] = useState([]);
  const [linkedHabitIds, setLinkedHabitIds] = useState([]);

  useEffect(() => {
    if (!existing) return;
    const tasks = items
      .filter((i) => i.parentGoalId === existing.id && i.type === "task")
      .map((i) => i.id);
    const habits = items
      .filter((i) => i.parentGoalId === existing.id && i.type === "habit")
      .map((i) => i.id);
    setLinkedTaskIds(tasks);
    setLinkedHabitIds(habits);
  }, [items, existing]);

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addMilestone() {
    if (!newMs.trim()) return;
    setMilestones([
      ...milestones,
      { id: newMilestoneId(), text: newMs.trim(), done: false, dueDate: "" },
    ]);
    setNewMs("");
  }

  function updateMilestone(id, patch) {
    setMilestones(milestones.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }

  function removeMilestone(id) {
    setMilestones(milestones.filter((m) => m.id !== id));
  }

  // After the goal saves, we need to update parentGoalId on linked items.
  async function syncLinkedItems(goalId, targetIds, currentType) {
    // Items currently pointing at this goal of the right type
    const currentIds = items
      .filter((i) => i.parentGoalId === goalId && i.type === currentType)
      .map((i) => i.id);

    // Items to LINK (in target, not currently)
    const toLink = targetIds.filter((id) => !currentIds.includes(id));
    // Items to UNLINK (currently, not in target)
    const toUnlink = currentIds.filter((id) => !targetIds.includes(id));

    for (const id of toLink) {
      await fetch(`${API_URL}/items/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parentGoalId: goalId }),
      }).catch(() => {});
    }
    for (const id of toUnlink) {
      await fetch(`${API_URL}/items/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parentGoalId: null }),
      }).catch(() => {});
    }
  }

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;

    // Auto-progress from milestones if any exist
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
      status,
      dueDate: targetDate || null,
      isPinned: pinned,
      areaId,
      details: {
        why,
        progress: autoProgress,
        milestones: milestones.map((m) => ({
          id: m.id,
          text: m.text,
          done: m.done,
          dueDate: m.dueDate || undefined,
        })),
        category: category.trim() || undefined,
        nextReviewDate: nextReviewDate || undefined,
      },
    });

    // Sync links after main save. Needs the goal's ID — for new goals we don't
    // have it in `existing`, so this only fully works when editing an existing goal.
    // For new goals, users can link after creating.
    if (ok && existing) {
      await syncLinkedItems(existing.id, linkedTaskIds, "task");
      await syncLinkedItems(existing.id, linkedHabitIds, "habit");
    }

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

        {/* ─── STATUS + AREA + CATEGORY ─── */}
        <div className="form-grid">
          <label className="field">
            <span>Status</span>
            <Dropdown
              options={STATUS_OPTIONS}
              value={status}
              onChange={setStatus}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Area (optional)</span>
            <AreaPicker value={areaId} onChange={setAreaId} />
          </label>
        </div>

        <label className="field full">
          <span>Category (optional)</span>
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. Language learning, Fitness, Reading"
            maxLength={60}
          />
          <small className="field-hint">
            Loose free-text grouping. Use Areas for the bigger buckets.
          </small>
        </label>

        {/* ─── DATES ─── */}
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
            <span>Next review date (optional)</span>
            <input
              type="date"
              value={nextReviewDate}
              onChange={(e) => setNextReviewDate(e.target.value)}
            />
            <small className="field-hint">
              When to check in on progress.
            </small>
          </label>
        </div>

        {/* ─── PROGRESS ─── */}
        <label className="field full">
          <span>
            {milestones.length > 0
              ? `Auto-progress: ${Math.round((milestones.filter((m) => m.done).length / milestones.length) * 100)}% (from milestones)`
              : `Manual progress: ${progress}%`}
          </span>
          <input
            type="range"
            min="0"
            max="100"
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            disabled={milestones.length > 0}
          />
          {milestones.length > 0 && (
            <small className="field-hint">
              Progress auto-computed from checked milestones. Slider disabled.
            </small>
          )}
        </label>

        {/* ─── MILESTONES ─── */}
        <div className="field full">
          <span>Milestones</span>
          <div className="milestone-list">
            {milestones.map((m) => (
              <div key={m.id} className="milestone-row-full">
                <input
                  type="checkbox"
                  checked={m.done}
                  onChange={() => updateMilestone(m.id, { done: !m.done })}
                />
                <input
                  type="text"
                  value={m.text}
                  onChange={(e) => updateMilestone(m.id, { text: e.target.value })}
                  className={m.done ? "milestone-done" : ""}
                  placeholder="Milestone…"
                />
                <input
                  type="date"
                  value={m.dueDate ?? ""}
                  onChange={(e) => updateMilestone(m.id, { dueDate: e.target.value })}
                  className="milestone-date"
                  title="Target date (optional)"
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => removeMilestone(m.id)}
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
                    addMilestone();
                  }
                }}
                placeholder="Add a milestone…"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addMilestone}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
          {milestones.length > 0 && (
            <div className="milestone-progress">
              <ProgressBar
                value={(milestones.filter((m) => m.done).length / milestones.length) * 100}
                showLabel
              />
            </div>
          )}
        </div>

        {/* ─── LINKED TASKS + HABITS (only for existing goals) ─── */}
        {existing ? (
          <>
            <div className="field full">
              <span>Linked tasks</span>
              <LinkedItemsPicker
                items={items}
                type="task"
                selectedIds={linkedTaskIds}
                onChange={setLinkedTaskIds}
              />
              <small className="field-hint">
                Tasks that count toward this goal.
              </small>
            </div>

            <div className="field full">
              <span>Linked habits</span>
              <LinkedItemsPicker
                items={items}
                type="habit"
                selectedIds={linkedHabitIds}
                onChange={setLinkedHabitIds}
              />
              <small className="field-hint">
                Habits that build toward this goal.
              </small>
            </div>

            {/* Cross-section links — skills, knowledge, media that feed this goal */}
            <ItemLinksPicker
              currentItemId={existing.id}
              linkType="supports-goal"
              label="Linked skills & learning"
              filterSections={["grow", "media"]}
              hint="Skills, knowledge, or media that build toward this goal."
            />
                        <ItemLinksPicker
              currentItemId={existing.id}
              linkType="related"
              label="Accountability people"
              filterSections={["people"]}
              hint="Who's cheering you on or holding you accountable?"
            />
          </>
        ) : (
          <div className="field full">
            <small className="field-hint" style={{ padding: "10px 12px", background: "var(--soft)", borderRadius: 8, display: "block" }}>
              💡 Save this goal first, then reopen to link tasks and habits.
            </small>
          </div>
        )}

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