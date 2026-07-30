import { ChevronDown, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { sectionConfigs } from "../../lib/sections";

// Section-styled combo button: main click adds the primary type,
// dropdown arrow reveals alternates.
export default function AddMenuButton({ section, primary, options, onSelect }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const config = sectionConfigs[section];
  const tone = config?.tone ?? "slate";

  useEffect(() => {
    if (!open) return;
    function onDoc(e) {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const primaryOption = options.find((o) => o.value === primary) ?? options[0];

  return (
    <div ref={rootRef} className="add-menu-btn-wrap">
      <div className={`add-menu-btn add-btn-${tone}`}>
        <button
          type="button"
          className="add-menu-btn-main"
          onClick={() => onSelect(primaryOption.value)}
        >
          <Plus size={14} />
          <span>{primaryOption.label}</span>
        </button>
        <button
          type="button"
          className="add-menu-btn-arrow"
          onClick={() => setOpen((s) => !s)}
          aria-label="More add options"
        >
          <ChevronDown size={13} />
        </button>
      </div>

      {open && (
        <div className="add-menu-btn-popover">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className="add-menu-btn-option"
              onClick={() => {
                onSelect(opt.value);
                setOpen(false);
              }}
            >
              <Plus size={12} />
              <span>{opt.label}</span>
              {opt.hint && <em>{opt.hint}</em>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}