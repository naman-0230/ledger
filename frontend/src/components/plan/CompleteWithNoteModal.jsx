import { CheckCircle2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Small popover-style modal to add a completion note.
// Auto-focuses. Enter saves. Escape or click-outside closes without saving.
export default function CompleteWithNoteModal({ task, onSave, onClose }) {
  const [note, setNote] = useState("");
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
    onSave(note.trim());
  }

  return (
    <div className="complete-note-overlay">
      <div className="complete-note-popover" ref={rootRef}>
        <div className="complete-note-head">
          <CheckCircle2 size={14} />
          <span>Completed &mdash; anything to remember?</span>
        </div>
        <form onSubmit={submit}>
          <input
            ref={inputRef}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note (took 2 hrs, harder than expected...)"
            maxLength={300}
          />
          <div className="complete-note-actions">
            <button
              type="button"
              className="complete-note-skip"
              onClick={onClose}
            >
              Skip
            </button>
            <button
              type="submit"
              className="complete-note-save"
              disabled={!note.trim()}
            >
              Save note
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}