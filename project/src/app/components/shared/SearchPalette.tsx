"use client";

import { ChevronRight, Filter, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { HubItem, View } from "@/lib/types";
import { sectionConfigs } from "@/lib/sections";
import { groupBy, highlightMatch, titleCase } from "@/lib/utils";

type Props = {
  items: HubItem[];
  onSelect: (item: HubItem) => void;
};

type SearchFilters = {
  section: string; // "all" or section key
  status: string; // "all", "active", "done", etc.
  pinnedOnly: boolean;
};

export default function SearchPalette({ items, onSelect }: Props) {
  const [term, setTerm] = useState("");
  const [focusIdx, setFocusIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<SearchFilters>({
    section: "all",
    status: "all",
    pinnedOnly: false,
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasActiveFilters =
    filters.section !== "all" || filters.status !== "all" || filters.pinnedOnly;

  const flatResults = useMemo(() => {
    const t = term.trim().toLowerCase();
    return items
      .filter((item) => {
        // Filters first
        if (filters.section !== "all" && item.section !== filters.section) return false;
        if (filters.status !== "all" && item.status !== filters.status) return false;
        if (filters.pinnedOnly && !item.isPinned) return false;

        // Then search term
        if (!t) return hasActiveFilters; // if only filters, show all matching
        return [item.title, item.note ?? "", item.section, item.type, ...item.tags]
          .join(" ")
          .toLowerCase()
          .includes(t);
      })
      .slice(0, 30);
  }, [items, term, filters, hasActiveFilters]);

  const grouped = useMemo(() => groupBy(flatResults, (i) => i.section), [flatResults]);
  const groupOrder = Object.keys(grouped);

  useEffect(() => setFocusIdx(0), [term, filters]);

  useEffect(() => {
    if (!open) return;
    function onDoc(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setShowFilters(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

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

  function clearFilters() {
    setFilters({ section: "all", status: "all", pinnedOnly: false });
  }

  const uniqueSections = Array.from(new Set(items.map((i) => i.section)));
  const uniqueStatuses = Array.from(new Set(items.map((i) => i.status)));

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
      <button
        onClick={() => setShowFilters(!showFilters)}
        className={`search-filter-btn ${hasActiveFilters ? "is-active" : ""}`}
        aria-label="Filters"
        title="Filters"
      >
        <Filter size={13} />
      </button>
      {term && (
        <button onClick={() => setTerm("")} aria-label="Clear search">
          <X size={14} />
        </button>
      )}

      {open && showFilters && (
        <div className="search-filters">
          <div className="search-filter-row">
            <label>Section</label>
            <select
              value={filters.section}
              onChange={(e) => setFilters({ ...filters, section: e.target.value })}
            >
              <option value="all">All sections</option>
              {uniqueSections.map((s) => (
                <option key={s} value={s}>
                  {sectionConfigs[s as keyof typeof sectionConfigs]?.label ?? titleCase(s)}
                </option>
              ))}
            </select>
          </div>
          <div className="search-filter-row">
            <label>Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="all">Any status</option>
              {uniqueStatuses.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </select>
          </div>
          <label className="search-filter-check">
            <input
              type="checkbox"
              checked={filters.pinnedOnly}
              onChange={(e) => setFilters({ ...filters, pinnedOnly: e.target.checked })}
            />
            Pinned only
          </label>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="search-clear-filters">
              Clear filters
            </button>
          )}
        </div>
      )}

      {open && (term || hasActiveFilters) && (
        <div className="search-results">
          {flatResults.length === 0 ? (
            <div className="search-empty">
              No entries found{term && ` for "${term}"`}
              {hasActiveFilters && " with these filters"}
            </div>
          ) : (
            groupOrder.map((sectionKey) => {
              const sectionItems = grouped[sectionKey];
              const config = sectionConfigs[sectionKey as keyof typeof sectionConfigs];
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
                            <span key={i} className={p.match ? "search-hit" : ""}>
                              {p.text}
                            </span>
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