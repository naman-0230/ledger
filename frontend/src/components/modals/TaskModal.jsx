import { Flag, Plus, Snowflake, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import AreaPicker from "../shared/AreaPicker";
import GoalPicker from "../shared/GoalPicker";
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
  { value: "yearly", label: "Yearly" },
];

const TIMES_OF_DAY = [
  { value: "anytime", label: "Anytime" },
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
];

const WHEN_OPTIONS = [
  { value: "today", label: "Today", hint: "Due today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "this-week", label: "End of this week" },
  { value: "next-week", label: "Next week" },
  { value: "someday", label: "Someday", hint: "Not urgent" },
  { value: "waiting", label: "Waiting", hint: "Blocked on something" },
  { value: "no-date", label: "No date", hint: "Backlog" },
  { value: "custom", label: "Pick a date…" },
];

function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function daysFromToday(n) {
  const now = new Date();
  now.setDate(now.getDate() + n);
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function endOfThisWeek() {
  const now = new Date();
  const daysUntilSun = (7 - now.getDay()) % 7 || 7;
  return daysFromToday(daysUntilSun);
}

function detectWhen(dueDate, status) {
  if (status === "someday") return "someday";
  if (status === "waiting") return "waiting";
  if (!dueDate) return "no-date";
  if (dueDate === todayISO()) return "today";
  if (dueDate === daysFromToday(1)) return "tomorrow";
  return "custom";
}

// Small unique-ish id for subtask rows (client-side only)
function newSubtaskId() {
  return `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function TaskModal({
  open,
  onClose,
  onSaved,
  existing,
  presetDueDate,
  presetStatus,
}) {
  const initialWhen = existing
    ? detectWhen(existing.dueDate, existing.status)
    : presetStatus === "someday"
      ? "someday"
      : presetStatus === "waiting"
        ? "waiting"
        : presetDueDate === "no-date"
          ? "no-date"
          : "today";

  const [title, setTitle] = useState(existing?.title ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [when, setWhen] = useState(initialWhen);
  const [dueDate, setDueDate] = useState(
    existing?.dueDate ?? presetDueDate ?? todayISO(),
  );
  const [priority, setPriority] = useState(
    existing?.details?.priority ?? "normal",
  );
  const [recurrence, setRecurrence] = useState(existing?.recurrence ?? "");
  const [recurrenceInterval, setRecurrenceInterval] = useState(
    existing?.recurrenceInterval ?? 1,
  );
  const [timeOfDay, setTimeOfDay] = useState(
    existing?.details?.timeOfDay ?? "anytime",
  );
  const [scheduledTime, setScheduledTime] = useState(existing?.scheduledTime ?? "");
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);
  const [tags, setTags] = useState(existing?.tags.join(", ") ?? "");
  const [waitingFor, setWaitingFor] = useState(existing?.waitingFor ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [parentGoalId, setParentGoalId] = useState(existing?.parentGoalId ?? null);

  // Subtasks — ensure each has a stable id
  const [subtasks, setSubtasks] = useState(() => {
    const existingSubs = existing?.details?.subtasks ?? [];
    return existingSubs.map((s) => ({
      id: s.id ?? newSubtaskId(),
      text: s.text ?? "",
      done: Boolean(s.done),
    }));
  });
  const [newSubtask, setNewSubtask] = useState("");

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  // Sync dueDate when user picks a "when" preset
  useEffect(() => {
    if (when === "today") setDueDate(todayISO());
    else if (when === "tomorrow") setDueDate(daysFromToday(1));
    else if (when === "this-week") setDueDate(endOfThisWeek());
    else if (when === "next-week") setDueDate(daysFromToday(7));
    else if (when === "no-date" || when === "someday" || when === "waiting") {
      setDueDate("");
    }
  }, [when]);

  function addSubtask() {
    if (!newSubtask.trim()) return;
    setSubtasks([
      ...subtasks,
      { id: newSubtaskId(), text: newSubtask.trim(), done: false },
    ]);
    setNewSubtask("");
  }

  function updateSubtask(id, patch) {
    setSubtasks(subtasks.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function removeSubtask(id) {
    setSubtasks(subtasks.filter((s) => s.id !== id));
  }

  // Quick snooze — only visible when editing existing tasks with a date
  function snooze(days) {
    const newDate = days === null ? "" : daysFromToday(days);
    setDueDate(newDate);
    setWhen(days === null ? "no-date" : "custom");
  }

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;

    let status = existing?.status ?? "active";
    if (when === "someday") status = "someday";
    else if (when === "waiting") status = "waiting";
    else if (
      existing &&
      (existing.status === "someday" || existing.status === "waiting")
    ) {
      status = "active";
    }

    const ok = await save({
      section: "plan",
      type: "task",
      title,
      note: note.trim() || null,
      status,
      dueDate: dueDate || null,
      isPinned: pinned,
      tags: tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      details: {
        priority,
        timeOfDay,
        subtasks: subtasks.map((s) => ({
          id: s.id,
          text: s.text,
          done: s.done,
        })),
      },
      recurrence: recurrence || null,
      recurrenceInterval: recurrence ? recurrenceInterval : 1,
      waitingFor: when === "waiting" ? waitingFor.trim() || null : null,
      scheduledTime: scheduledTime || null,
      areaId,
      parentGoalId,
    });
    if (ok) onClose();
  }

  const showCustomDate =
    when === "custom" ||
    (existing &&
      when !== "someday" &&
      when !== "waiting" &&
      when !== "no-date");
  const showWaitingFor = when === "waiting";
  const showRecurrenceInterval = Boolean(recurrence);
  const subtasksDone = subtasks.filter((s) => s.done).length;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow={existing ? "Edit task" : "New task"}
      title={existing ? "Update this task" : "What needs doing?"}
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
            {saving
              ? "Saving…"
              : existing
                ? "Save changes"
                : "Add task"}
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

        {/* ─── WHEN ─── */}
        <label className="field full">
          <span>When?</span>
          <Dropdown
            options={WHEN_OPTIONS}
            value={when}
            onChange={setWhen}
            fullWidth
          />
        </label>

        {showCustomDate && (
          <div className="form-grid">
            <label className="field">
              <span>Due date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  setWhen("custom");
                }}
              />
            </label>
            <label className="field">
              <span>Time of day</span>
              <Dropdown
                options={TIMES_OF_DAY}
                value={timeOfDay}
                onChange={setTimeOfDay}
                fullWidth
              />
            </label>
          </div>
        )}

        {/* Scheduled specific time (only if a date is set) */}
        {(showCustomDate || when === "today" || when === "tomorrow") && (
          <label className="field full">
            <span>Specific time (optional)</span>
            <input
              type="time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              placeholder="HH:MM"
            />
            <small className="field-hint">
              Sets an exact time. Shows on the task row and on your calendar view.
            </small>
          </label>
        )}

        {showWaitingFor && (
          <label className="field full">
            <span>Waiting on (person or reason)</span>
            <input
              value={waitingFor}
              onChange={(e) => setWaitingFor(e.target.value)}
              placeholder="e.g. Sam's review · client approval · package delivery"
            />
          </label>
        )}

        {/* Snooze — only when editing existing task */}
        {existing && (
          <div className="task-snooze-row">
            <span>Snooze:</span>
            <button type="button" onClick={() => snooze(1)}>
              <Snowflake size={11} /> Tomorrow
            </button>
            <button type="button" onClick={() => snooze(3)}>
              +3 days
            </button>
            <button type="button" onClick={() => snooze(7)}>
              Next week
            </button>
            <button type="button" onClick={() => snooze(null)}>
              No date
            </button>
          </div>
        )}

        {/* ─── PRIORITY + RECURRENCE ─── */}
        <div className="form-grid">
          <label className="field">
            <span>Priority</span>
            <Dropdown
              options={PRIORITIES}
              value={priority}
              onChange={setPriority}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Repeats</span>
            <Dropdown
              options={RECURRENCE_OPTIONS}
              value={recurrence}
              onChange={setRecurrence}
              fullWidth
            />
          </label>
        </div>

        {showRecurrenceInterval && (
          <label className="field full">
            <span>
              Every{" "}
              <input
                type="number"
                min="1"
                max="99"
                value={recurrenceInterval}
                onChange={(e) => setRecurrenceInterval(Number(e.target.value))}
                className="inline-number"
              />{" "}
              {recurrence === "daily" && (recurrenceInterval === 1 ? "day" : "days")}
              {recurrence === "weekly" && (recurrenceInterval === 1 ? "week" : "weeks")}
              {recurrence === "monthly" && (recurrenceInterval === 1 ? "month" : "months")}
              {recurrence === "yearly" && (recurrenceInterval === 1 ? "year" : "years")}
            </span>
          </label>
        )}

        {/* ─── SUBTASKS ─── */}
        <div className="field full">
          <span>
            Subtasks{" "}
            {subtasks.length > 0 && (
              <em style={{ fontStyle: "normal", color: "var(--muted)" }}>
                {subtasksDone}/{subtasks.length} done
              </em>
            )}
          </span>
          <div className="subtask-list">
            {subtasks.map((s) => (
              <div key={s.id} className="subtask-row">
                <input
                  type="checkbox"
                  checked={s.done}
                  onChange={() => updateSubtask(s.id, { done: !s.done })}
                />
                <input
                  type="text"
                  value={s.text}
                  onChange={(e) => updateSubtask(s.id, { text: e.target.value })}
                  className={s.done ? "subtask-done" : ""}
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => removeSubtask(s.id)}
                  aria-label="Remove subtask"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            <div className="subtask-add">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
                placeholder="Add a subtask…"
              />
              <button
                type="button"
                className="row-icon active"
                onClick={addSubtask}
              >
                <Plus size={12} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── AREA + GOAL ─── */}
        <div className="form-grid">
          <label className="field">
            <span>Area (optional)</span>
            <AreaPicker value={areaId} onChange={setAreaId} />
          </label>
          <label className="field">
            <span>Part of goal (optional)</span>
            <GoalPicker value={parentGoalId} onChange={setParentGoalId} />
          </label>
        </div>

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