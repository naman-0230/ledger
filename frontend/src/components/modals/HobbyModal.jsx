import { Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import AreaPicker from "../shared/AreaPicker";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ItemLinksPicker from "../shared/ItemLinksPicker";
import NextActionField from "../shared/NextActionField";
import PracticeLogList from "../shared/PracticeLogList";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";
import { todayISO } from "../../lib/utils";

const STATUS_OPTIONS = [
  { value: "active", label: "Currently doing", hint: "In your regular rotation" },
  { value: "want to", label: "Want to try", hint: "Haven't started yet" },
  { value: "on hold", label: "On hold", hint: "Paused, might come back" },
  { value: "dropped", label: "Dropped", hint: "Not doing anymore" },
];

const INTENSITY_OPTIONS = [
  { value: "passionate", label: "Passionate", hint: "A core part of my life" },
  { value: "regular", label: "Regular", hint: "Consistent, meaningful" },
  { value: "casual", label: "Casual", hint: "Enjoy sometimes" },
  { value: "occasional", label: "Occasional", hint: "Every now and then" },
];

const CATEGORY_OPTIONS = [
  { value: "", label: "— Uncategorized —" },
  { value: "physical", label: "Physical / Sports" },
  { value: "creative", label: "Creative / Arts" },
  { value: "social", label: "Social" },
  { value: "gaming", label: "Gaming" },
  { value: "mental", label: "Mental / Puzzle" },
  { value: "collecting", label: "Collecting" },
  { value: "outdoor", label: "Outdoor / Nature" },
  { value: "cooking", label: "Cooking / Food" },
  { value: "music", label: "Music" },
  { value: "reading", label: "Reading" },
  { value: "other", label: "Other" },
];

const FREQUENCY_OPTIONS = [
  { value: "", label: "— No goal —" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "monthly", label: "Monthly" },
  { value: "when-inspired", label: "When inspired" },
];

function newId() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// ─── Migration: read old shape (state, kind, progressLog), write new shape ───
function migrateDetails(details) {
  const d = details ?? {};
  return {
    ...d,
    // state → status is handled at item.status level, but we may still see state present.
    // intensity: prefer new "intensity" over old "kind" (main/mini)
    intensity: d.intensity ?? (d.kind === "mini" ? "casual" : d.kind === "main" ? "regular" : undefined),
    // progressLog → practiceLog
    practiceLog: d.practiceLog ?? d.progressLog ?? [],
  };
}

export default function HobbyModal({ open, onClose, onSaved, existing }) {
  const migrated = migrateDetails(existing?.details);

  // Core
  const [title, setTitle] = useState(existing?.title ?? "");
  // Map legacy state → status (only if item.status wasn't already set correctly)
  const [status, setStatus] = useState(() => {
    const raw = existing?.status;
    if (raw === "active" || raw === "want to" || raw === "on hold" || raw === "dropped") {
      return raw;
    }
    // Legacy fallback
    if (migrated.state === "looking-forward") return "want to";
    return "active";
  });
  const [intensity, setIntensity] = useState(migrated.intensity ?? "regular");
  const [category, setCategory] = useState(migrated.category ?? "");
  const [areaId, setAreaId] = useState(existing?.areaId ?? null);
  const [note, setNote] = useState(existing?.note ?? "");
  const [tags, setTags] = useState((existing?.tags ?? []).join(", "));
  const [pinned, setPinned] = useState(existing?.isPinned ?? false);

  // Time & frequency
  const [timeInvested, setTimeInvested] = useState(
    migrated.timeInvested?.toString() ?? "",
  );
  const [startedAt, setStartedAt] = useState(migrated.startedAt ?? "");
  const [frequencyGoal, setFrequencyGoal] = useState(migrated.frequencyGoal ?? "");

  // Context
  const [location, setLocation] = useState(migrated.location ?? "");
  const [enjoymentRating, setEnjoymentRating] = useState(
    Number(migrated.enjoymentRating ?? 0),
  );
  const [nextAction, setNextAction] = useState(migrated.nextAction ?? "");

  // Equipment
  const [equipment, setEquipment] = useState(migrated.equipment ?? []);
  const [newEquip, setNewEquip] = useState("");

  // Photos (URL list)
  const [photos, setPhotos] = useState(migrated.photos ?? []);
  const [newPhoto, setNewPhoto] = useState("");

  // Cost tracking
  const [totalCost, setTotalCost] = useState(migrated.totalCost?.toString() ?? "");

  // Achievements
  const [achievements, setAchievements] = useState(() =>
    (migrated.achievements ?? []).map((a) => ({
      id: a.id ?? newId(),
      text: a.text ?? "",
      done: Boolean(a.done),
      date: a.date ?? "",
    })),
  );
  const [newAchievement, setNewAchievement] = useState("");

  // Reminder
  const [reminderDate, setReminderDate] = useState(migrated.reminderDate ?? "");
  const [reminderNote, setReminderNote] = useState(migrated.reminderNote ?? "");

  // Recurrence (for repeating hobby sessions on the calendar)
  const [recurrence, setRecurrence] = useState(existing?.recurrence ?? "");
  const [recurrenceInterval, setRecurrenceInterval] = useState(
    existing?.recurrenceInterval ?? 1,
  );

  // Practice log
  const [practiceLog, setPracticeLog] = useState(migrated.practiceLog ?? []);

  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  function addEquipment() {
    if (!newEquip.trim()) return;
    setEquipment([...equipment, newEquip.trim()]);
    setNewEquip("");
  }

  function addPhoto() {
    if (!newPhoto.trim()) return;
    setPhotos([...photos, newPhoto.trim()]);
    setNewPhoto("");
  }

  function addAchievement() {
    if (!newAchievement.trim()) return;
    setAchievements([
      ...achievements,
      { id: newId(), text: newAchievement.trim(), done: false, date: "" },
    ]);
    setNewAchievement("");
  }

  function updateAchievement(id, patch) {
    setAchievements(achievements.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }

  function removeAchievement(id) {
    setAchievements(achievements.filter((a) => a.id !== id));
  }

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;

    const parsedTags = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    // Recurrence uses top-level dueDate + recurrence fields (calendar's existing engine).
    // Non-recurring reminders stay in details.reminderDate (routed via growCalendar helper).
    const usesRecurrence = Boolean(recurrence);

    const ok = await save({
      section: "hobbies",
      type: "hobby",
      title,
      note: note.trim() || null,
      status,
      isPinned: pinned,
      areaId,
      tags: parsedTags,
      dueDate: usesRecurrence ? (reminderDate || todayISO()) : null,
      recurrence: usesRecurrence ? recurrence : null,
      recurrenceInterval: usesRecurrence ? Number(recurrenceInterval) || 1 : null,
      details: {
        // New canonical shape
        intensity,
        category: category || undefined,
        timeInvested: timeInvested ? Number(timeInvested) : 0,
        startedAt: startedAt || undefined,
        frequencyGoal: frequencyGoal || undefined,
        location: location.trim() || undefined,
        enjoymentRating: enjoymentRating > 0 ? enjoymentRating : undefined,
        nextAction: nextAction.trim() || undefined,
        equipment,
        photos,
        totalCost: totalCost ? Number(totalCost) : undefined,
        reminderDate: reminderDate || undefined,
        reminderNote: reminderNote.trim() || undefined,
        practiceLog,
        achievements: achievements.map((a) => ({
          id: a.id,
          text: a.text,
          done: a.done,
          date: a.date || undefined,
        })),
        // Preserve any unrecognized keys from migration
        ...(migrated.state && { state: migrated.state }), // read but don't rely on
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
      size="lg"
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
        {/* ─── Core ─── */}
        <label className="field full">
          <span>Hobby name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Running, pottery, chess, birdwatching"
            autoFocus
          />
        </label>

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
            <span>Intensity</span>
            <Dropdown
              options={INTENSITY_OPTIONS}
              value={intensity}
              onChange={setIntensity}
              fullWidth
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Category</span>
            <Dropdown
              options={CATEGORY_OPTIONS}
              value={category}
              onChange={setCategory}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Area (optional)</span>
            <AreaPicker value={areaId} onChange={setAreaId} />
          </label>
        </div>

        {/* ─── Enjoyment ─── */}
        <div className="field full">
          <span>Enjoyment rating</span>
          <div className="confidence-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={enjoymentRating >= n ? "is-active" : ""}
                onClick={() => setEnjoymentRating(enjoymentRating === n ? 0 : n)}
                aria-label={`${n} stars`}
              >
                <Star
                  size={20}
                  fill={enjoymentRating >= n ? "currentColor" : "none"}
                />
              </button>
            ))}
            {enjoymentRating > 0 && (
              <em className="confidence-label">{enjoymentRating}/5</em>
            )}
          </div>
          <small className="field-hint">
            How much do you actually enjoy this? (Not how much you think you should.)
          </small>
        </div>

        {/* ─── Time & Frequency ─── */}
        <div className="form-grid">
          <label className="field">
            <span>Hours invested so far</span>
            <input
              type="number"
              min="0"
              value={timeInvested}
              onChange={(e) => setTimeInvested(e.target.value)}
              placeholder="0"
            />
            <small className="field-hint">Manual estimate — practice log adds automatically.</small>
          </label>
          <label className="field">
            <span>Started doing</span>
            <input
              type="date"
              value={startedAt}
              onChange={(e) => setStartedAt(e.target.value)}
            />
          </label>
        </div>

        <label className="field full">
          <span>Frequency goal</span>
          <Dropdown
            options={FREQUENCY_OPTIONS}
            value={frequencyGoal}
            onChange={setFrequencyGoal}
            fullWidth
          />
          <small className="field-hint">
            How often do you want to do this? (Helps consistency tracking.)
          </small>
        </label>

        {/* ─── Context ─── */}
        <label className="field full">
          <span>Location / venue (optional)</span>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. local park, home studio, chess club"
          />
        </label>

        {/* ─── Cost ─── */}
        <label className="field full">
          <span>Total cost so far (optional)</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={totalCost}
            onChange={(e) => setTotalCost(e.target.value)}
            placeholder="Cumulative spend on this hobby"
          />
        </label>

        {/* ─── Next action ─── */}
        <NextActionField
          value={nextAction}
          onChange={setNextAction}
          placeholder="e.g. Try a new route for morning run"
          hint="What's the next thing to try or improve?"
        />

        {/* ─── Equipment ─── */}
        <div className="field full">
          <span>Equipment / gear</span>
          <div className="milestone-list">
            {equipment.map((eq, i) => (
              <div key={i} className="milestone-row">
                <span style={{ color: "var(--muted)" }}>·</span>
                <input
                  type="text"
                  value={eq}
                  onChange={(e) =>
                    setEquipment(
                      equipment.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setEquipment(equipment.filter((_, j) => j !== i))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newEquip}
                onChange={(e) => setNewEquip(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addEquipment();
                  }
                }}
                placeholder="e.g. Running shoes, chess set"
              />
              <button type="button" className="row-icon active" onClick={addEquipment}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Achievements ─── */}
        <div className="field full">
          <span>Achievements / milestones</span>
          <div className="milestone-list">
            {achievements.map((a) => (
              <div key={a.id} className="milestone-row-full">
                <input
                  type="checkbox"
                  checked={a.done}
                  onChange={() => updateAchievement(a.id, { done: !a.done })}
                />
                <input
                  type="text"
                  value={a.text}
                  onChange={(e) => updateAchievement(a.id, { text: e.target.value })}
                  className={a.done ? "milestone-done" : ""}
                  placeholder="e.g. Ran my first 5k"
                />
                <input
                  type="date"
                  value={a.date ?? ""}
                  onChange={(e) => updateAchievement(a.id, { date: e.target.value })}
                  className="milestone-date"
                  title="Date achieved (optional)"
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => removeAchievement(a.id)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                value={newAchievement}
                onChange={(e) => setNewAchievement(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addAchievement();
                  }
                }}
                placeholder="Add an achievement…"
              />
              <button type="button" className="row-icon active" onClick={addAchievement}>
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* ─── Photos (URL list) ─── */}
        <div className="field full">
          <span>Photos (URLs — attachments below add more)</span>
          <div className="milestone-list">
            {photos.map((p, i) => (
              <div key={i} className="milestone-row">
                <input
                  type="url"
                  value={p}
                  onChange={(e) =>
                    setPhotos(
                      photos.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                />
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="milestone-add">
              <input
                type="url"
                value={newPhoto}
                onChange={(e) => setNewPhoto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addPhoto();
                  }
                }}
                placeholder="Photo URL"
              />
              <button type="button" className="row-icon active" onClick={addPhoto}>
                <Plus size={13} />
              </button>
            </div>
          </div>
          <small className="field-hint">
            Add proper file attachments from the detail page after saving.
          </small>
        </div>

        {/* ─── Reminder + Recurrence ─── */}
        <div className="form-grid">
          <label className="field">
            <span>{recurrence ? "Start date" : "Reminder date (optional)"}</span>
            <input
              type="date"
              value={reminderDate}
              onChange={(e) => setReminderDate(e.target.value)}
            />
            {recurrence && (
              <small className="field-hint">
                First occurrence — repeats {recurrence}
                {Number(recurrenceInterval) > 1
                  ? ` every ${recurrenceInterval} ${recurrence === "daily" ? "days" : recurrence === "weekly" ? "weeks" : recurrence === "monthly" ? "months" : "yrs"}`
                  : ""}
                .
              </small>
            )}
          </label>
          <label className="field">
            <span>Reminder note</span>
            <input
              value={reminderNote}
              onChange={(e) => setReminderNote(e.target.value)}
              placeholder="e.g. Book pottery class"
              disabled={!reminderDate}
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Recurring session (optional)</span>
            <Dropdown
              options={[
                { value: "", label: "One-off (no repeat)" },
                { value: "daily", label: "Daily" },
                { value: "weekly", label: "Weekly" },
                { value: "monthly", label: "Monthly" },
                { value: "yearly", label: "Yearly" },
              ]}
              value={recurrence}
              onChange={setRecurrence}
              fullWidth
            />
            <small className="field-hint">
              Recurring sessions show on the calendar; click one to log it.
            </small>
          </label>
          {recurrence && recurrence !== "yearly" && (
            <label className="field">
              <span>Every</span>
              <input
                type="number"
                min="1"
                max="99"
                value={recurrenceInterval}
                onChange={(e) => setRecurrenceInterval(e.target.value)}
              />
              <small className="field-hint">
                E.g. 2 = every 2 {recurrence === "daily" ? "days" : recurrence === "weekly" ? "weeks" : "months"}.
              </small>
            </label>
          )}
        </div>

        {/* ─── Practice log ─── */}
        <PracticeLogList
          entries={practiceLog}
          onChange={setPracticeLog}
          label="Practice log"
          unit="session"
          showDuration
          showQuality
          showStat
          showCost
          currency="INR"
          compact={practiceLog.length > 0}
        />

        {/* ─── Cross-links ─── */}
        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related skills & knowledge"
          filterSections={["grow"]}
          filterTypes={["skill", "knowledge"]}
          hint="Skills this hobby builds, or knowledge topics it draws on."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="related"
          label="Related people"
          filterSections={["people"]}
          hint="People you do this hobby with, mentors, teachers."
        />

        <ItemLinksPicker
          currentItemId={existing?.id}
          linkType="reference"
          label="Related media & wishlist"
          filterSections={["media", "wishlist"]}
          hint="Books, videos, gear you want that support this hobby."
        />

        {/* ─── Note ─── */}
        <label className="field full">
          <span>Why this hobby matters to you</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What draws you to it? What does it give you?"
          />
        </label>

        {/* ─── Tags + Pin ─── */}
        <label className="field full">
          <span>Tags</span>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Comma-separated"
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