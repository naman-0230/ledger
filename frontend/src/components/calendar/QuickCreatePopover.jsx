import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { prettyDate } from "../../lib/calendar";

// Small inline popover for creating a task at a specific date + time
export default function QuickCreatePopover({ date, time, onSubmit, onClose }) {
  const [title, setTitle] = useState("");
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
    if (!title.trim()) return;
    onSubmit(title.trim());
  }

  return (
    <div className="quick-create-overlay">
      <div className="quick-create-popover" ref={rootRef}>
        <div className="quick-create-head">
          <Sparkles size={14} />
          <span>
            New task · {prettyDate(date)} at <b>{time}</b>
          </span>
        </div>
        <form onSubmit={submit}>
          <input
            ref={inputRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Task name…"
            maxLength={240}
          />
          <div className="quick-create-actions">
            <button type="button" onClick={onClose}>Cancel</button>
            <button type="submit" disabled={!title.trim()} className="quick-create-submit">
              Add
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}