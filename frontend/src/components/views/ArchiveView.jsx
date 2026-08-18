import { Archive, CheckSquare, RefreshCw, Square } from "lucide-react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { sectionConfigs } from "../../lib/sections";
import { displayDate, groupBy, titleCase } from "../../lib/utils";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";

const API_URL = import.meta.env.VITE_API_URL;

export default function ArchiveView({ items, onPatch }) {

  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(false);

  const sections = Array.from(new Set(items.map((i) => i.section)));
  const filterOptions = [
    { value: "all", label: "All sections", hint: `${items.length} items` },
    ...sections.map((s) => ({
      value: s,
      label: sectionConfigs[s]?.label ?? titleCase(s),
      hint: `${items.filter((i) => i.section === s).length}`,
    })),
  ];

  const visible = filter === "all" ? items : items.filter((i) => i.section === filter);
  const grouped = groupBy(visible, (i) => i.section);

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() {
    setSelected(new Set(visible.map((i) => i.id)));
  }

  function clearSelection() {
    setSelected(new Set());
  }

  async function bulkRestore() {
    setBusy(true);
    try {
      await fetch(`${API_URL}/items/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected), action: "restore" }),
      });
clearSelection();
queryClient.invalidateQueries({ queryKey: ["items"] });
    } finally {
      setBusy(false);
    }
  }

  async function bulkDelete() {
    if (!confirm(`Delete ${selected.size} items forever? This can't be undone.`)) return;
    setBusy(true);
    try {
      await fetch(`${API_URL}/items/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected), action: "delete" }),
      });
clearSelection();
queryClient.invalidateQueries({ queryKey: ["items"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SectionIntro
        eyebrow="Nothing disappears by accident"
        title="Your archive."
        right={
          <div className="archive-controls">
            {selected.size > 0 ? (
              <>
                <span className="archive-selected-count">
                  <b>{selected.size}</b> selected
                </span>
                <button className="btn btn-outline btn-sm" onClick={clearSelection}>
                  Clear
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={bulkRestore}
                  disabled={busy}
                >
                  <RefreshCw size={12} /> Restore all
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={bulkDelete}
                  disabled={busy}
                >
                  Delete forever
                </button>
              </>
            ) : (
              <>
                <button
                  className="btn btn-soft btn-sm"
                  onClick={selectAll}
                  disabled={visible.length === 0}
                >
                  Select all
                </button>
                <div style={{ minWidth: 200 }}>
                  <Dropdown
                    options={filterOptions}
                    value={filter}
                    onChange={setFilter}
                    fullWidth
                  />
                </div>
              </>
            )}
          </div>
        }
      />

      {visible.length ? (
        <div className="archive-groups">
          {Object.keys(grouped).map((sectionKey) => {
            const config = sectionConfigs[sectionKey];
            const Icon = config?.icon ?? Archive;
            return (
              <section key={sectionKey} className="section-card">
                <div className="section-card-head">
                  <div className="archive-group-head">
                    <span
                      className={`entry-type-icon entry-tone-${config?.tone ?? "slate"}`}
                    >
                      <Icon size={14} />
                    </span>
                    <div>
                      <h3>{config?.label ?? titleCase(sectionKey)}</h3>
                      <small>{grouped[sectionKey].length} archived</small>
                    </div>
                  </div>
                </div>
                <div className="entry-list">
                  {grouped[sectionKey].map((item) => {
                    const isSelected = selected.has(item.id);
                    return (
                      <article
                        key={item.id}
                        className={`entry-row archive-row ${
                          isSelected ? "is-selected" : ""
                        }`}
                      >
                        <button
                          className="archive-check"
                          onClick={() => toggle(item.id)}
                          aria-label={isSelected ? "Deselect" : "Select"}
                        >
                          {isSelected ? (
                            <CheckSquare size={16} />
                          ) : (
                            <Square size={16} />
                          )}
                        </button>
                        <div className="entry-body">
                          <div className="entry-title-line">
                            <strong>{item.title}</strong>
                            <StatusPill>{item.type}</StatusPill>
                          </div>
                          {item.note && <p>{item.note}</p>}
                          <div className="entry-meta">
                            <em>archived {displayDate(item.updatedAt.slice(0, 10))}</em>
                            {item.tags.map((tag) => (
                              <em key={tag}>#{tag}</em>
                            ))}
                          </div>
                        </div>
                        <aside>
                          <button
                            className="restore-button"
                            onClick={() => onPatch(item.id, { isArchived: false })}
                          >
                            <RefreshCw size={12} /> Restore
                          </button>
                        </aside>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section className="section-card">
          <EmptyState
            title="The archive is clear."
            copy="Anything you archive from the hub will stay safely here."
          />
        </section>
      )}
    </>
  );
}