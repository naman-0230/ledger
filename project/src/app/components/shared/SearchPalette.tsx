"use client";

import { ChevronRight, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { HubItem, View } from "@/lib/types";
import { sectionConfigs } from "@/lib/sections";
import { groupBy, highlightMatch, titleCase } from "@/lib/utils";

type Props = {
  items: HubItem[];
  onSelect: (item: HubItem) => void;
};

// Search bar with grouped results, keyboard nav, and match highlighting
export default function SearchPalette({ items, onSelect }: Props) {
  const [term, setTerm] = useState("");
  const [focusIdx, setFocusIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const flatResults = useMemo(() => {
    const t = term.trim().toLowerCase();
    if (!t) return [];
    return items
      .filter((item) => [item.title, item.note ?? "", item.section, item.type, ...item.tags].join(" ").toLowerCase().includes(t))
      .slice(0, 20);
  }, [items, term]);

  const grouped = useMemo(() => groupBy(flatResults, (i) => i.section), [flatResults]);
  const groupOrder = Object.keys(grouped);

  useEffect(() => setFocusIdx(0), [term]);

  useEffect(() => {
    if (!open) return;
    function onDoc(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  // Global ⌘K / Ctrl+K shortcut
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  function handleKey(event: React.KeyboardEvent) {
    if (!flatResults.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setFocusIdx((i) => (i + 1) % flatResults.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setFocusIdx((i) => (i - 1 + flatResults.length) % flatResults.length);
    } else if (event.key === "Enter" && flatResults[focusIdx]) {
      event.preventDefault();
      choose(flatResults[focusIdx]);
    } else if (event.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  function choose(item: HubItem) {
    onSelect(item);
    setTerm("");
    setOpen(false);
  }

  return (
    <div ref={rootRef} className={`search-wrap ${open ? "search-open" : ""}`}>
      <Search size={16} />
      <input
        ref={inputRef}
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKey}
        placeholder="Search your daybook  ⌘K"
        aria-label="Search"
      />
      {term && (
        <button onClick={() => setTerm("")} aria-label="Clear search">
          <X size={14} />
        </button>
      )}
      {open && term && (
        <div className="search-results">
          {flatResults.length === 0 ? (
            <div className="search-empty">No entries found for “{term}”</div>
          ) : (
            groupOrder.map((sectionKey) => {
              const sectionItems = grouped[sectionKey];
              const config = sectionConfigs[sectionKey as Exclude<View, "home" | "archive">];
              return (
                <div key={sectionKey} className="search-group">
                  <div className="search-group-head">
                    <span>{config?.label ?? titleCase(sectionKey)}</span>
                    <small>{sectionItems.length}</small>
                  </div>
                  {sectionItems.map((item) => {
                    const flatIndex = flatResults.indexOf(item);
                    const parts = highlightMatch(item.title, term);
                    return (
                      <button
                        key={item.id}
                        onClick={() => choose(item)}
                        onMouseEnter={() => setFocusIdx(flatIndex)}
                        className={`search-result ${flatIndex === focusIdx ? "is-focused" : ""}`}
                      >
                        <span className="search-title">
                          {parts.map((p, i) => (
                            <span key={i} className={p.match ? "search-hit" : ""}>{p.text}</span>
                          ))}
                        </span>
                        <span className="search-meta">
                          <small>{item.type}</small>
                          <ChevronRight size={13} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}