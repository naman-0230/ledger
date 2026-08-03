import { Coffee, MessageCircle, Phone, Plus, Trash2, Users, Video } from "lucide-react";
import { useState } from "react";
import { todayISO } from "../../lib/utils";

const INTERACTION_TYPES = [
  { value: "call",    label: "Call",    icon: Phone },
  { value: "text",    label: "Text",    icon: MessageCircle },
  { value: "meet",    label: "In person", icon: Coffee },
  { value: "video",   label: "Video",   icon: Video },
  { value: "hangout", label: "Hangout", icon: Users },
  { value: "other",   label: "Other",   icon: MessageCircle },
];

const TYPE_META = INTERACTION_TYPES.reduce((acc, t) => {
  acc[t.value] = t;
  return acc;
}, {});

/**
 * Interaction log for People items.
 * Entry shape: { date, type, note, mood? }
 *
 * Props:
 * - entries: current array
 * - onChange: called with new array
 * - compact: hide add form until "+" clicked
 */
export default function InteractionLog({
  entries = [],
  onChange,
  compact = false,
}) {
  const [adding, setAdding] = useState(!compact);
  const [date, setDate] = useState(todayISO());
  const [type, setType] = useState("meet");
  const [note, setNote] = useState("");
  const [mood, setMood] = useState("");

  function addEntry() {
    if (!note.trim()) return;
    const entry = {
      date,
      type,
      note: note.trim(),
    };
    if (mood.trim()) entry.mood = mood.trim();

    onChange([...entries, entry]);

    setNote("");
    setMood("");
    setDate(todayISO());
    setType("meet");
    if (compact) setAdding(false);
  }

  function removeEntry(idx) {
    onChange(entries.filter((_, i) => i !== idx));
  }

  const sortedEntries = [...entries]
    .map((e, originalIdx) => ({ ...e, _originalIdx: originalIdx }))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));

  return (
    <div className="interaction-log field full">
      <div className="interaction-log-head">
        <span>Interaction log</span>
        <em className="interaction-log-count">
          {entries.length} logged
        </em>
      </div>

      {sortedEntries.length > 0 && (
        <div className="interaction-log-list">
          {sortedEntries.map((entry) => {
            const meta = TYPE_META[entry.type] ?? TYPE_META.other;
            const Icon = meta.icon;
            return (
              <div key={entry._originalIdx} className="interaction-log-entry">
                <div className="interaction-log-icon">
                  <Icon size={12} />
                </div>
                <div className="interaction-log-entry-body">
                  <div className="interaction-log-entry-head">
                    <em className="interaction-log-type">{meta.label}</em>
                    <span className="interaction-log-date">{entry.date}</span>
                  </div>
                  <p>{entry.note}</p>
                  {entry.mood && (
                    <em className="interaction-log-mood">{entry.mood}</em>
                  )}
                </div>
                <button
                  type="button"
                  className="row-icon"
                  onClick={() => removeEntry(entry._originalIdx)}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {adding ? (
        <div className="interaction-log-add">
          <div className="interaction-log-add-row">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="interaction-log-date-input"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="interaction-log-type-input"
            >
              {INTERACTION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What did you talk about? How was it?"
            className="interaction-log-note-input"
          />

          <input
            type="text"
            value={mood}
            onChange={(e) => setMood(e.target.value)}
            placeholder="Vibe / mood (optional) — e.g. warm, awkward, energizing"
            className="interaction-log-mood-input"
          />

          <div className="interaction-log-add-actions">
            {compact && (
              <button
                type="button"
                className="btn btn-soft btn-xs"
                onClick={() => setAdding(false)}
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-xs"
              onClick={addEntry}
              disabled={!note.trim()}
            >
              <Plus size={11} /> Log interaction
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="interaction-log-add-toggle"
          onClick={() => setAdding(true)}
        >
          <Plus size={12} /> Log an interaction
        </button>
      )}
    </div>
  );
}