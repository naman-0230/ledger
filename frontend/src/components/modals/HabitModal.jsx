import { useState } from "react";
import { HABIT_EMOJI_PRESETS } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const FREQUENCIES = [
  { value: "daily", label: "Every day", hint: "Sun through Sat" },
  { value: "weekdays", label: "Weekdays", hint: "Mon-Fri" },
  { value: "weekends", label: "Weekends", hint: "Sat-Sun" },
];

const TIMES_OF_DAY = [
  { value: "anytime", label: "Anytime", hint: "No preferred time" },
  { value: "morning", label: "Morning", hint: "Start the day" },
  { value: "afternoon", label: "Afternoon", hint: "Mid-day" },
  { value: "evening", label: "Evening", hint: "Wind down" },
];

export default function HabitModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [emoji, setEmoji] = useState(details.emoji ?? "🌱");
  const [frequency, setFrequency] = useState(details.frequency ?? "daily");
  const [timeOfDay, setTimeOfDay] = useState(details.timeOfDay ?? "anytime");
  const [reminderTime, setReminderTime] = useState(details.reminderTime ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "plan",
      type: "habit",
      title,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      isPinned: pinned,
      details: {
        emoji,
        frequency,
        timeOfDay,
        reminderTime: reminderTime || undefined,
      },
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow={existing ? "Edit ritual" : "New ritual"}
      title="Build a small daily ritual"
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
            {saving ? "Saving…" : existing ? "Save changes" : "Add ritual"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <div className="emoji-row">
          {HABIT_EMOJI_PRESETS.map((e) => (
            <button
              key={e}
              type="button"
              className={`emoji-chip ${emoji === e ? "is-selected" : ""}`}
              onClick={() => setEmoji(e)}
              aria-label={`Icon ${e}`}
            >
              {e}
            </button>
          ))}
        </div>

        <label className="field full">
          <span>What&apos;s the habit?</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Drink water"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Frequency</span>
            <Dropdown
              options={FREQUENCIES}
              value={frequency}
              onChange={setFrequency}
              fullWidth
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

        <label className="field full">
          <span>Reminder time (optional)</span>
          <input
            type="time"
            value={reminderTime}
            onChange={(e) => setReminderTime(e.target.value)}
          />
          <small className="field-hint">
            You&apos;ll see a gentle nudge when the app is open at this time.
          </small>
        </label>

        <label className="field full">
          <span>Why does this matter to you? (optional)</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="A gentle reminder for future you."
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