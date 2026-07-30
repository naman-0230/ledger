import { useState } from "react";
import { HABIT_EMOJI_PRESETS } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import AreaPicker from "../shared/AreaPicker";
import GoalPicker from "../shared/GoalPicker";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const FREQUENCY_MODES = [
  { value: "daily", label: "Every day", hint: "Sun–Sat" },
  { value: "weekdays", label: "Weekdays", hint: "Mon–Fri" },
  { value: "weekends", label: "Weekends", hint: "Sat–Sun" },
  { value: "specific-days", label: "Specific days", hint: "Pick which" },
  { value: "x-per-week", label: "X times per week", hint: "Flexible" },
  { value: "x-per-month", label: "X times per month", hint: "Loose cadence" },
];

const TIMES_OF_DAY = [
  { value: "anytime", label: "Anytime" },
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
];

const SKIP_ALLOWANCE = [
  { value: "0", label: "Strict", hint: "One miss = broken streak" },
  { value: "1", label: "Forgiving", hint: "1 miss/week allowed" },
  { value: "2", label: "Generous", hint: "2 misses/week allowed" },
];

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_FULL = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function HabitModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};

  const [title, setTitle] = useState(existing?.title ?? "");
  const [emoji, setEmoji] = useState(details.emoji ?? "🌱");
  const [frequencyMode, setFrequencyMode] = useState(
    details.frequencyMode ?? details.frequency ?? "daily",
  );
  const [frequencyDays, setFrequencyDays] = useState(details.frequencyDays ?? []);
  const [frequencyCount, setFrequencyCount] = useState(
    details.frequencyCount ?? 3,
  );
  const [timeOfDay, setTimeOfDay] = useState(details.timeOfDay ?? "anytime");
  const [reminderTime, setReminderTime] = useState(details.reminderTime ?? "");
  const [targetStreak, setTargetStreak] = useState(details.targetStreak ?? "");
  const [skipAllowance, setSkipAllowance] = useState(
    String(details.skipAllowance ?? 0),
  );
  const [unitEnabled, setUnitEnabled] = useState(Boolean(details.unit));
  const [unitName, setUnitName] = useState(details.unit?.name ?? "");
  const [unitTarget, setUnitTarget] = useState(details.unit?.target ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [parentGoalId, setParentGoalId] = useState(existing?.parentGoalId ?? null);

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function toggleDay(day) {
    if (frequencyDays.includes(day)) {
      setFrequencyDays(frequencyDays.filter((d) => d !== day));
    } else {
      setFrequencyDays([...frequencyDays, day].sort());
    }
  }

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;

    // Validation
    if (frequencyMode === "specific-days" && frequencyDays.length === 0) {
      return; // silently fail; validation UI shown inline
    }

    const unitPayload =
      unitEnabled && unitName.trim() && Number(unitTarget) > 0
        ? { name: unitName.trim().slice(0, 40), target: Number(unitTarget) }
        : undefined;

    const ok = await save({
      section: "plan",
      type: "habit",
      title,
      note: note.trim() || null,
      status: existing?.status ?? "active",
      isPinned: pinned,
      areaId,
      parentGoalId,
      details: {
        emoji,
        frequencyMode,
        frequencyDays: frequencyMode === "specific-days" ? frequencyDays : undefined,
        frequencyCount:
          frequencyMode === "x-per-week" || frequencyMode === "x-per-month"
            ? Number(frequencyCount)
            : undefined,
        timeOfDay,
        reminderTime: reminderTime || undefined,
        targetStreak: targetStreak ? Number(targetStreak) : undefined,
        skipAllowance: Number(skipAllowance),
        unit: unitPayload,
      },
    });
    if (ok) onClose();
  }

  const specificDaysInvalid =
    frequencyMode === "specific-days" && frequencyDays.length === 0;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow={existing ? "Edit habit" : "New habit"}
      title="Build a small ritual"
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
            disabled={saving || !title.trim() || specificDaysInvalid}
          >
            {saving ? "Saving…" : existing ? "Save changes" : "Add habit"}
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

        {/* ─── FREQUENCY ─── */}
        <label className="field full">
          <span>Frequency</span>
          <Dropdown
            options={FREQUENCY_MODES}
            value={frequencyMode}
            onChange={setFrequencyMode}
            fullWidth
          />
        </label>

        {frequencyMode === "specific-days" && (
          <div className="field full">
            <span>Which days?</span>
            <div className="day-picker">
              {DAY_LABELS.map((label, idx) => {
                const selected = frequencyDays.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`day-picker-btn ${selected ? "is-selected" : ""}`}
                    onClick={() => toggleDay(idx)}
                    title={DAY_FULL[idx]}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {specificDaysInvalid && (
              <small className="field-hint" style={{ color: "var(--warn)" }}>
                Pick at least one day.
              </small>
            )}
          </div>
        )}

        {(frequencyMode === "x-per-week" || frequencyMode === "x-per-month") && (
          <label className="field full">
            <span>
              How many times per {frequencyMode === "x-per-week" ? "week" : "month"}?
            </span>
            <input
              type="number"
              min="1"
              max={frequencyMode === "x-per-week" ? 7 : 31}
              value={frequencyCount}
              onChange={(e) => setFrequencyCount(e.target.value)}
            />
          </label>
        )}

        {/* ─── TIME OF DAY + REMINDER ─── */}
        <div className="form-grid">
          <label className="field">
            <span>Time of day</span>
            <Dropdown
              options={TIMES_OF_DAY}
              value={timeOfDay}
              onChange={setTimeOfDay}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Reminder time (optional)</span>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
            />
          </label>
        </div>

        {/* ─── STREAK CONFIG ─── */}
        <div className="form-grid">
          <label className="field">
            <span>Target streak (optional)</span>
            <input
              type="number"
              min="1"
              value={targetStreak}
              onChange={(e) => setTargetStreak(e.target.value)}
              placeholder="e.g. 30"
            />
            <small className="field-hint">
              Something to aim for. Celebrated when reached.
            </small>
          </label>
          <label className="field">
            <span>Miss forgiveness</span>
            <Dropdown
              options={SKIP_ALLOWANCE}
              value={skipAllowance}
              onChange={setSkipAllowance}
              fullWidth
            />
          </label>
        </div>

        {/* ─── UNIT TRACKING ─── */}
        {/* ─── UNIT TRACKING ─── */}
        <label className="toggle-line">
          <input
            type="checkbox"
            checked={unitEnabled}
            onChange={(e) => setUnitEnabled(e.target.checked)}
          />
          <div className="toggle-line-text">
            <strong>Track a count</strong>
            <small>e.g. "8 glasses of water", "20 pages read"</small>
          </div>
        </label>

        {unitEnabled && (
          <div className="form-grid">
            <label className="field">
              <span>Unit name</span>
              <input
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                placeholder="glasses, pages, minutes"
                maxLength={40}
              />
            </label>
            <label className="field">
              <span>Daily target</span>
              <input
                type="number"
                min="1"
                value={unitTarget}
                onChange={(e) => setUnitTarget(e.target.value)}
                placeholder="8"
              />
            </label>
          </div>
        )}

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