"use client";

import { Archive, Pin, Plus, Tag, Trash2, X } from "lucide-react";
import { useState } from "react";

type Props = {
  selectedCount: number;
  onClear: () => void;
  onArchive: () => Promise<void>;
  onPin: () => Promise<void>;
  onTag: (tag: string) => Promise<void>;
  onDelete?: () => Promise<void>;
  isArchiveView?: boolean;
  onRestore?: () => Promise<void>;
};

export default function BulkBar({
  selectedCount,
  onClear,
  onArchive,
  onPin,
  onTag,
  onDelete,
  isArchiveView,
  onRestore,
}: Props) {
  const [tagInput, setTagInput] = useState("");
  const [showTag, setShowTag] = useState(false);

  async function submitTag(e: React.FormEvent) {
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
            <button onClick={() => void onRestore?.()} className="bulk-btn">
              Restore
            </button>
            {onDelete && (
              <button onClick={() => void onDelete()} className="bulk-btn danger">
                <Trash2 size={12} /> Delete forever
              </button>
            )}
          </>
        ) : (
          <>
            <button onClick={() => void onPin()} className="bulk-btn">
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
                <button type="submit" className="bulk-btn small" disabled={!tagInput.trim()}>
                  Add
                </button>
              </form>
            ) : (
              <button onClick={() => setShowTag(true)} className="bulk-btn">
                <Tag size={12} /> Tag
              </button>
            )}
            <button onClick={() => void onArchive()} className="bulk-btn">
              <Archive size={12} /> Archive
            </button>
          </>
        )}
      </div>
    </div>
  );
}