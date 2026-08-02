import { Clock, Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { todayISO } from "../../lib/utils";

/**
 * Practice log for any Grow item (skill, cooking, music-playing, etc.)
 *
 * Props:
 * - entries: current array of practice log entries
 *   [{ date, note, durationMinutes?, quality? (1-5), stat?, cost? }]
 * - onChange: called with new array whenever entries change
 * - label: heading (defaults to "Practice log")
 * - unit: what to call a "session" — "session" | "cook" | "practice" | "study"
 * - showDuration: boolean, show duration input
 * - showQuality: boolean, show 1-5 rating input
 * - showStat: boolean, show freeform stat field
 * - showCost: boolean, show cost input
 * - currency: "INR" | "USD" (affects symbol shown)
 * - compact: if true, hides the add form until "+" clicked
 */
export default function PracticeLogList({
  entries = [],
  onChange,
  label = "Practice log",
  unit = "session",
  showDuration = true,
  showQuality = false,
  showStat = false,
  showCost = false,
  currency = "INR",
  compact = false,
}) {
  const [adding, setAdding] = useState(!compact);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [duration, setDuration] = useState("");
  const [quality, setQuality] = useState(0);
  const [stat, setStat] = useState("");
  const [cost, setCost] = useState("");

  function addEntry() {
    if (!note.trim()) return;
    const entry = {
      date,
      note: note.trim(),
    };
    if (showDuration && duration) {
      const mins = Number(duration);
      if (Number.isFinite(mins) && mins > 0) entry.durationMinutes = mins;
    }
    if (showQuality && quality > 0) entry.quality = quality;
    if (showStat && stat.trim()) entry.stat = stat.trim();
    if (showCost && cost) {
      const c = Number(cost);
      if (Number.isFinite(c) && c > 0) entry.cost = c;
    }

    onChange([...entries, entry]);

    // Reset form
    setNote("");
    setDuration("");
    setQuality(0);
    setStat("");
    setCost("");
    setDate(todayISO());
    if (compact) setAdding(false);
  }

  function removeEntry(idx) {
    onChange(entries.filter((_, i) => i !== idx));
  }

  // Sort newest first for display
  const sortedEntries = [...entries]
    .map((e, originalIdx) => ({ ...e, _originalIdx: originalIdx }))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));

  const totalMinutes = entries.reduce(
    (s, e) => s + (Number(e.durationMinutes) || 0),
    0,
  );
  const totalHours = totalMinutes > 0 ? (totalMinutes / 60).toFixed(1) : null;

  return (
    <div className="practice-log field full">
      <div className="practice-log-head">
        <span>{label}</span>
        <em className="practice-log-count">
          {entries.length} {unit}{entries.length === 1 ? "" : "s"}
          {totalHours && ` · ${totalHours}h total`}
        </em>
      </div>

      {/* Existing entries list */}
      {sortedEntries.length > 0 && (
        <div className="practice-log-list">
          {sortedEntries.map((entry) => (
            <div key={entry._originalIdx} className="practice-log-entry">
              <div className="practice-log-entry-date">
                {entry.date}
                {entry.durationMinutes && (
                  <em>
                    <Clock size={9} /> {entry.durationMinutes}m
                  </em>
                )}
              </div>
              <div className="practice-log-entry-body">
                <p>{entry.note}</p>
                <div className="practice-log-entry-meta">
                  {entry.quality > 0 && (
                    <span className="practice-log-quality">
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star
                          key={i}
                          size={10}
                          fill={i < entry.quality ? "currentColor" : "none"}
                        />
                      ))}
                    </span>
                  )}
                  {entry.stat && (
                    <em className="practice-log-stat">{entry.stat}</em>
                  )}
                  {entry.cost > 0 && (
                    <em className="practice-log-cost">
                      {currency === "INR" ? "₹" : "$"}{entry.cost}
                    </em>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="row-icon"
                onClick={() => removeEntry(entry._originalIdx)}
                aria-label="Remove entry"
              >
                <Trash2 size={11} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add-entry form */}
      {adding ? (
        <div className="practice-log-add">
          <div className="practice-log-add-row">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="practice-log-date-input"
            />
            {showDuration && (
              <input
                type="number"
                min="0"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="min"
                className="practice-log-duration-input"
              />
            )}
          </div>

          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={`What happened this ${unit}?`}
            className="practice-log-note-input"
          />

          {showQuality && (
            <div className="practice-log-quality-input">
              <span>Quality:</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQuality(quality === n ? 0 : n)}
                  className={quality >= n ? "is-active" : ""}
                >
                  <Star size={13} fill={quality >= n ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
          )}

          {showStat && (
            <input
              type="text"
              value={stat}
              onChange={(e) => setStat(e.target.value)}
              placeholder="Stat (e.g. ran 5k, pages 12-30)"
              className="practice-log-stat-input"
            />
          )}

          {showCost && (
            <input
              type="number"
              min="0"
              step="0.01"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder={`Cost (${currency === "INR" ? "₹" : "$"})`}
              className="practice-log-cost-input"
            />
          )}

          <div className="practice-log-add-actions">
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
              <Plus size={11} /> Log {unit}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="practice-log-add-toggle"
          onClick={() => setAdding(true)}
        >
          <Plus size={12} /> Log a {unit}
        </button>
      )}
    </div>
  );
}