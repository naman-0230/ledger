import { AlertTriangle, X } from "lucide-react";
import { useState } from "react";
import Button from "./Button";

/**
 * Custom confirm dialog with backdrop blur.
 * 
 * Usage pattern:
 *   const [confirmOpen, setConfirmOpen] = useState(false);
 *   
 *   {confirmOpen && (
 *     <ConfirmDialog
 *       title="Clear all AI history?"
 *       message="This cannot be undone."
 *       confirmLabel="Clear all"
 *       danger
 *       onConfirm={() => { doThing(); setConfirmOpen(false); }}
 *       onCancel={() => setConfirmOpen(false)}
 *     />
 *   )}
 */
export default function ConfirmDialog({
  title = "Are you sure?",
  message = "",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
  onConfirm,
  onCancel,
}) {
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    setLoading(true);
    try {
      await onConfirm?.();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="confirm-overlay" onMouseDown={(e) => {
      if (e.target === e.currentTarget) onCancel?.();
    }}>
      <div className={`confirm-dialog ${danger ? "confirm-danger" : ""}`}>
        <div className="confirm-header">
          {danger && <AlertTriangle size={20} className="confirm-warn-icon" />}
          <h3>{title}</h3>
          <button className="confirm-close" onClick={onCancel}>
            <X size={14} />
          </button>
        </div>

        {message && <p className="confirm-message">{message}</p>}

        <div className="confirm-actions">
          <Button variant="soft" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant="primary"
            tone={danger ? "red" : "ink"}
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? "Processing…" : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}