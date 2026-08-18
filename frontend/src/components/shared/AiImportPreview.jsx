import { Check, X } from "lucide-react";
import { useState } from "react";
import Button from "./Button";

/**
 * Preview modal for importing AI-generated items.
 * Shows a checklist where user can deselect items before importing.
 *
 * Props:
 * - title: modal heading
 * - items: [{ label, sublabel?, data }] — what to import
 * - onImport: (selectedItems) => void — called with items where checked=true
 * - onClose: close the modal
 * - tone: color
 */
export default function AiImportPreview({ title, items, onImport, onClose, tone = "violet" }) {
  const [selected, setSelected] = useState(() => new Set(items.map((_, i) => i)));
  const [importing, setImporting] = useState(false);

  function toggle(index) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function selectAll() {
    setSelected(new Set(items.map((_, i) => i)));
  }

  function selectNone() {
    setSelected(new Set());
  }

  async function handleImport() {
    setImporting(true);
    const selectedItems = items.filter((_, i) => selected.has(i));
    await onImport(selectedItems);
    setImporting(false);
    onClose();
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={`entry-modal modal-md modal-tone-${tone}`}>
        <header className="modal-head">
          <div className={`modal-tone-accent tone-${tone}-bg`} />
          <div>
            <span className="eyebrow">AI Import</span>
            <h2>{title}</h2>
          </div>
          <button className="icon-button" onClick={onClose}>
            <X size={15} />
          </button>
        </header>

        <div className="modal-body">
          <div className="import-preview-controls">
            <button onClick={selectAll} className="import-select-btn">
              Select all ({items.length})
            </button>
            <button onClick={selectNone} className="import-select-btn">
              Select none
            </button>
            <span className="import-selected-count">
              {selected.size} of {items.length} selected
            </span>
          </div>

          <div className="import-preview-list">
            {items.map((item, i) => (
              <button
                key={i}
                className={`import-preview-item ${selected.has(i) ? "is-selected" : ""}`}
                onClick={() => toggle(i)}
              >
                <span className="import-preview-check">
                  {selected.has(i) && <Check size={12} />}
                </span>
                <div className="import-preview-body">
                  <strong>{item.label}</strong>
                  {item.sublabel && <small>{item.sublabel}</small>}
                </div>
              </button>
            ))}
          </div>
        </div>

        <footer className="modal-actions">
          <Button variant="soft" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone={tone}
            onClick={handleImport}
            disabled={importing || selected.size === 0}
          >
            {importing
              ? "Importing…"
              : `Import ${selected.size} item${selected.size === 1 ? "" : "s"}`}
          </Button>
        </footer>
      </div>
    </div>
  );
}