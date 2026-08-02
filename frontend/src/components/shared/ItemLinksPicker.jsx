import { Check, ExternalLink, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { sectionConfigs } from "../../lib/sections";

const API_URL = import.meta.env.VITE_API_URL;

/**
 * Generic multi-item cross-linking picker.
 *
 * Props:
 * - currentItemId: id of the item being edited (excluded from search + saved as `fromItemId`)
 * - linkType: 'related' | 'prerequisite' | 'supports-goal' | 'reference' | 'inspired-by' | 'part-of'
 * - label: heading text ("Related knowledge", "Linked goals", etc.)
 * - hint: optional helper text below the trigger
 * - filterSections: array of section keys to restrict search (e.g. ['plan'] for goals only)
 * - filterTypes: array of type keys to restrict (e.g. ['goal'])
 * - onSaved: optional callback fired after successful sync
 * - autoSync: if true, syncs immediately on change. If false, parent controls save timing.
 *
 * Behavior:
 * - Fetches existing outgoing links of this type on mount
 * - Shows chips for currently linked items
 * - Search dropdown to add more
 * - Uses PUT /item-links/sync to persist
 * - If currentItemId is null (new item), disables and shows hint to save first
 */
export default function ItemLinksPicker({
  currentItemId,
  linkType = "related",
  label = "Related items",
  hint,
  filterSections = null,
  filterTypes = null,
  autoSync = true,
  onSaved,
}) {
  const [links, setLinks] = useState([]); // enriched links from backend
  const [allItems, setAllItems] = useState([]); // for search
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const rootRef = useRef(null);

  // ─── Fetch existing links + all items ─────────────
  useEffect(() => {
    if (!currentItemId) {
      setLoading(false);
      return;
    }
    let cancelled = false;

    Promise.all([
      fetch(`${API_URL}/item-links?itemId=${currentItemId}`, { cache: "no-store" })
        .then((r) => r.json()),
      fetch(`${API_URL}/items`, { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([linksData, itemsData]) => {
        if (cancelled) return;
        // Filter to only outgoing links of this type
        const outgoing = (linksData.links ?? []).filter(
          (l) => l.direction === "outgoing" && l.linkType === linkType,
        );
        setLinks(outgoing);
        setAllItems(itemsData.items ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));

    return () => { cancelled = true; };
  }, [currentItemId, linkType]);

  // ─── Close dropdown on outside click ─────────────
  useEffect(() => {
    if (!open) return;
    function onDoc(e) {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  // ─── Filtered search results ─────────────
  const linkedIds = useMemo(
    () => new Set(links.map((l) => l.otherItem.id)),
    [links],
  );

  const searchResults = useMemo(() => {
    let candidates = allItems.filter(
      (i) => !i.isArchived && i.id !== currentItemId && !linkedIds.has(i.id),
    );
    if (filterSections) {
      candidates = candidates.filter((i) => filterSections.includes(i.section));
    }
    if (filterTypes) {
      candidates = candidates.filter((i) => filterTypes.includes(i.type));
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      candidates = candidates.filter((i) => i.title.toLowerCase().includes(q));
    }
    return candidates.slice(0, 20);
  }, [allItems, currentItemId, linkedIds, filterSections, filterTypes, search]);

  // ─── Sync helper ─────────────
  async function syncLinks(newLinkedIds) {
    if (!currentItemId) return false;
    setSyncing(true);
    try {
      const res = await fetch(`${API_URL}/item-links/sync`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromItemId: currentItemId,
          linkType,
          toItemIds: newLinkedIds,
        }),
      });
      if (!res.ok) throw new Error();
      // Reload enriched links
      const refreshRes = await fetch(
        `${API_URL}/item-links?itemId=${currentItemId}`,
        { cache: "no-store" },
      );
      const refreshData = await refreshRes.json();
      const outgoing = (refreshData.links ?? []).filter(
        (l) => l.direction === "outgoing" && l.linkType === linkType,
      );
      setLinks(outgoing);
      onSaved?.();
      return true;
    } catch {
      return false;
    } finally {
      setSyncing(false);
    }
  }

  // ─── Add / remove handlers ─────────────
  async function addLink(item) {
    const newIds = [...linkedIds, item.id];
    setSearch("");
    if (autoSync) await syncLinks([...newIds]);
    else {
      // Optimistic local update — parent handles save
      setLinks([
        ...links,
        {
          id: `tmp-${item.id}`,
          linkType,
          direction: "outgoing",
          otherItem: {
            id: item.id,
            title: item.title,
            section: item.section,
            type: item.type,
            isArchived: false,
          },
          createdAt: new Date().toISOString(),
        },
      ]);
    }
  }

  async function removeLink(itemId) {
    const newIds = [...linkedIds].filter((id) => id !== itemId);
    if (autoSync) await syncLinks(newIds);
    else setLinks(links.filter((l) => l.otherItem.id !== itemId));
  }

  // Expose current linked IDs for parent (via imperative — parent should call
  // syncLinks manually if autoSync=false; simpler to just use autoSync=true)

  if (!currentItemId) {
    return (
      <div className="field full">
        <span>{label}</span>
        <div className="linked-picker-hint">
          💡 Save this item first, then reopen to link related items.
        </div>
      </div>
    );
  }

  return (
    <div className="field full" ref={rootRef}>
      <span>{label}</span>

      {/* Trigger + chips row */}
      <div className="links-picker">
        <button
          type="button"
          className="links-picker-trigger"
          onClick={() => setOpen((s) => !s)}
          disabled={loading}
        >
          <Search size={12} />
          <span>
            {loading
              ? "Loading…"
              : links.length === 0
                ? "Search to link items…"
                : `${links.length} linked`}
          </span>
          {syncing && <em className="links-picker-syncing">saving…</em>}
        </button>

        {links.length > 0 && (
          <div className="links-picker-chips">
            {links.map((l) => {
              const config = sectionConfigs[l.otherItem.section];
              const tone = config?.tone ?? "slate";
              return (
                <span
                  key={l.id}
                  className={`links-picker-chip tone-${tone}-soft`}
                >
                  <Link
                    to={`/item/${l.otherItem.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="links-picker-chip-link"
                  >
                    <ExternalLink size={10} />
                    <span>{l.otherItem.title}</span>
                    <em>{config?.label ?? l.otherItem.section}</em>
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeLink(l.otherItem.id)}
                    aria-label="Unlink"
                    className="links-picker-chip-x"
                  >
                    <X size={11} />
                  </button>
                </span>
              );
            })}
          </div>
        )}

        {open && (
          <div className="links-picker-menu">
            <input
              type="text"
              className="links-picker-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search all items…"
              autoFocus
            />
            {searchResults.length === 0 ? (
              <p className="links-picker-empty">
                {search
                  ? "No matches."
                  : "Start typing to search."}
              </p>
            ) : (
              <div className="links-picker-list">
                {searchResults.map((item) => {
                  const config = sectionConfigs[item.section];
                  const tone = config?.tone ?? "slate";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="links-picker-option"
                      onClick={() => addLink(item)}
                    >
                      <span className={`links-picker-dot tone-${tone}-bg`} />
                      <span className="links-picker-option-title">
                        {item.title}
                      </span>
                      <em className="links-picker-option-meta">
                        {config?.label ?? item.section} · {item.type}
                      </em>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {hint && <small className="field-hint">{hint}</small>}
    </div>
  );
}