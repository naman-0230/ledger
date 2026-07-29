import { Archive, Pin, Tag, Trash2, X } from "lucide-react";
import { useState } from "react";

export default function BulkBar({
  selectedCount,
  onClear,
  onArchive,
  onPin,
  onTag,
  onDelete,
  isArchiveView,
  onRestore,
}) {
  const [tagInput, setTagInput] = useState("");
  const [showTag, setShowTag] = useState(false);

  async function submitTag(e) {
    e.preventDefault();
    if (!tagInput.trim()) return;
    await onTag(tagInput.trim());
    setTagInput("");
    setShowTag(false);
  }

  if (selectedCount === 0) return null;

  return (
    <div className="bulk-bar">
      <div className="bulk-info">
        <button className="bulk-clear" onClick={onClear} aria-label="Clear selection">
          <X size={13} />
        </button>
        <span>
          <b>{selectedCount}</b> selected
        </span>
      </div>

      <div className="bulk-actions">
        {isArchiveView ? (
          <>
            <button onClick={() => onRestore?.()} className="bulk-btn">
              Restore
            </button>
            {onDelete && (
              <button onClick={() => onDelete()} className="bulk-btn danger">
                <Trash2 size={12} /> Delete forever
              </button>
            )}
          </>
        ) : (
          <>
            <button onClick={() => onPin()} className="bulk-btn">
              <Pin size={12} /> Pin
            </button>
            {showTag ? (
              <form onSubmit={submitTag} className="bulk-tag-form">
                <input
                  autoFocus
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="tag name"
                  onBlur={() => !tagInput && setShowTag(false)}
                />
                <button
                  type="submit"
                  className="bulk-btn small"
                  disabled={!tagInput.trim()}
                >
                  Add
                </button>
              </form>
            ) : (
              <button onClick={() => setShowTag(true)} className="bulk-btn">
                <Tag size={12} /> Tag
              </button>
            )}
            <button onClick={() => onArchive()} className="bulk-btn">
              <Archive size={12} /> Archive
            </button>
          </>
        )}
      </div>
    </div>
  );
}