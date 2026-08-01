import { AlertTriangle, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Custom confirm popup — replaces window.confirm() for hard deletes.
// Requires typing "DELETE" to enable the button.
export default function DeleteForeverPopover({
  title = "Delete forever?",
  message,
  onConfirm,
  onCancel,
}) {
  const [typed, setTyped] = useState("");
  const rootRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    function onDoc(e) {
      if (!rootRef.current?.contains(e.target)) onCancel();
    }
    function onKey(e) {
      if (e.key === "Escape") onCancel();
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [onCancel]);

  const canConfirm = typed.toUpperCase() === "DELETE";

  return (
    <div className="delete-forever-overlay">
      <div className="delete-forever-popover" ref={rootRef}>
        <div className="delete-forever-head">
          <span className="delete-forever-icon">
            <AlertTriangle size={17} />
          </span>
          <div>
            <strong>{title}</strong>
            <small>{message ?? "This can't be undone."}</small>
          </div>
        </div>

        <div className="delete-forever-input">
          <label>
            Type <code>DELETE</code> to confirm:
          </label>
          <input
            ref={inputRef}
            type="text"
            value={typed}
            onChange={(e) => setTyped(e.target.value.toUpperCase())}
            placeholder="DELETE"
            autoComplete="off"
          />
        </div>

        <div className="delete-forever-actions">
          <button type="button" className="delete-forever-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="delete-forever-confirm"
            onClick={onConfirm}
            disabled={!canConfirm}
          >
            <Trash2 size={12} /> Delete forever
          </button>
        </div>
      </div>
    </div>
  );
}