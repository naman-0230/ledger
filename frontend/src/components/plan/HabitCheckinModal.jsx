import { CheckCircle2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Small popover for habit check-in with optional unit count + note.
// Shows when a habit has a `unit` set OR when user wants to add a note.
export default function HabitCheckinModal({
  habit,
  onSubmit,
  onClose,
  existingDetails,
}) {
  const unit = habit?.details?.unit;
  const [count, setCount] = useState(
    existingDetails?.unitCount ?? unit?.target ?? "",
  );
  const [note, setNote] = useState(existingDetails?.note ?? "");
  const inputRef = useRef(null);
  const rootRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    function onDoc(e) {
      if (!rootRef.current?.contains(e.target)) onClose();
    }
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  function submit(e) {
    e?.preventDefault();
    onSubmit({
      unitCount:
        unit && count !== "" && Number.isFinite(Number(count))
          ? Number(count)
          : undefined,
      note: note.trim() || undefined,
    });
  }

  return (
    <div className="checkin-overlay">
      <div className="checkin-popover" ref={rootRef}>
        <div className="checkin-head">
          <span className="checkin-emoji">
            {habit?.details?.emoji ?? "🌱"}
          </span>
          <div>
            <strong>{habit?.title}</strong>
            <small>
              {unit
                ? `Track today's ${unit.name}`
                : "Anything to remember about today?"}
            </small>
          </div>
        </div>

        <form onSubmit={submit} className="checkin-form">
          {unit && (
            <label className="field full">
              <span>
                {unit.name.charAt(0).toUpperCase() + unit.name.slice(1)}{" "}
                <em style={{ color: "var(--muted)", fontStyle: "normal" }}>
                  (target: {unit.target})
                </em>
              </span>
              <input
                ref={inputRef}
                type="number"
                min="0"
                value={count}
                onChange={(e) => setCount(e.target.value)}
                placeholder={String(unit.target)}
              />
            </label>
          )}

          <label className="field full">
            <span>Note (optional)</span>
            <input
              ref={unit ? undefined : inputRef}
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. felt tired · double serving · morning walk"
              maxLength={300}
            />
          </label>

          <div className="checkin-actions">
            <button
              type="button"
              className="checkin-skip"
              onClick={() => onSubmit({})}
            >
              Skip details
            </button>
            <button type="submit" className="checkin-save">
              <CheckCircle2 size={13} />
              Check in
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}