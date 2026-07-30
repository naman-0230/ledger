import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Multi-select dropdown for linking multiple tasks or habits to a goal.
// `items` = full item list from parent
// `type` = "task" or "habit"
// `selectedIds` = array of item IDs currently linked
// `onChange` = called with new array of IDs
export default function LinkedItemsPicker({ items, type, selectedIds, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e) {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const available = items.filter(
    (i) => i.type === type && !i.isArchived && i.section === "plan",
  );

  const filtered = search.trim()
    ? available.filter((i) => i.title.toLowerCase().includes(search.toLowerCase()))
    : available;

  const selectedSet = new Set(selectedIds);

  function toggle(id) {
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  const selectedItems = available.filter((i) => selectedSet.has(i.id));

  return (
    <div className="linked-picker" ref={rootRef}>
      <button
        type="button"
        className="linked-picker-trigger"
        onClick={() => !disabled && setOpen((s) => !s)}
        disabled={disabled}
      >
        <span>
          {selectedItems.length === 0
            ? `Link ${type}s…`
            : `${selectedItems.length} linked`}
        </span>
        <em>{available.length} available</em>
      </button>

      {selectedItems.length > 0 && (
        <div className="linked-picker-chips">
          {selectedItems.map((i) => (
            <span key={i.id} className="linked-picker-chip">
              {i.title}
              <button
                type="button"
                onClick={() => toggle(i.id)}
                aria-label="Remove"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {open && (
        <div className="linked-picker-menu">
          <input
            type="text"
            className="linked-picker-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${type}s…`}
            autoFocus
          />
          {filtered.length === 0 ? (
            <p className="linked-picker-empty">
              {available.length === 0
                ? `No ${type}s exist yet. Create one first.`
                : "No matches."}
            </p>
          ) : (
            <div className="linked-picker-list">
              {filtered.slice(0, 20).map((i) => {
                const isSelected = selectedSet.has(i.id);
                return (
                  <button
                    key={i.id}
                    type="button"
                    className={`linked-picker-option ${isSelected ? "is-selected" : ""}`}
                    onClick={() => toggle(i.id)}
                  >
                    <span className="linked-picker-check">
                      {isSelected && <Check size={12} />}
                    </span>
                    <span>{i.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}