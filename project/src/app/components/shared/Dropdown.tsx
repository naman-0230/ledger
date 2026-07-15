"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type DropdownOption = {
  value: string;
  label: string;
  hint?: string;
  icon?: React.ReactNode;
};

type Props = {
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  fullWidth?: boolean;
  size?: "sm" | "md";
  disabled?: boolean;
};

// Custom dropdown that replaces native <select> — matches app design
export default function Dropdown({
  options,
  value,
  onChange,
  placeholder = "Select…",
  fullWidth,
  size = "md",
  disabled,
}: Props) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    function onDoc(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onEsc(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const idx = options.findIndex((o) => o.value === value);
      setFocus(idx === -1 ? 0 : idx);
    }
  }, [open, options, value]);

  function handleKey(event: React.KeyboardEvent) {
    if (disabled) return;
    if (!open && (event.key === "Enter" || event.key === " " || event.key === "ArrowDown")) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setFocus((f) => (f + 1) % options.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setFocus((f) => (f - 1 + options.length) % options.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      onChange(options[focus].value);
      setOpen(false);
    }
  }

  return (
    <div
      ref={rootRef}
      className={`dd ${fullWidth ? "dd-full" : ""} dd-${size} ${open ? "dd-open" : ""} ${disabled ? "dd-disabled" : ""}`}
    >
      <button
        type="button"
        className="dd-trigger"
        onClick={() => !disabled && setOpen((s) => !s)}
        onKeyDown={handleKey}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="dd-value">
          {selected?.icon && <span className="dd-icon">{selected.icon}</span>}
          <span>{selected?.label ?? placeholder}</span>
        </span>
        <ChevronDown size={14} className="dd-caret" />
      </button>

      {open && (
        <div ref={listRef} className="dd-menu" role="listbox">
          {options.map((opt, i) => (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={opt.value === value}
              className={`dd-option ${i === focus ? "dd-focused" : ""} ${opt.value === value ? "dd-selected" : ""}`}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              onMouseEnter={() => setFocus(i)}
            >
              {opt.icon && <span className="dd-icon">{opt.icon}</span>}
              <span className="dd-option-label">
                <span>{opt.label}</span>
                {opt.hint && <small>{opt.hint}</small>}
              </span>
              {opt.value === value && <Check size={13} className="dd-check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}