import { ArrowRight, ExternalLink, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { sectionConfigs } from "../../lib/sections";

const API_URL = import.meta.env.VITE_API_URL;

// Human-friendly labels per link type + direction
const LINK_TYPE_LABELS = {
  related: { outgoing: "Related", incoming: "Related from" },
  prerequisite: { outgoing: "Prerequisites", incoming: "Needed for" },
  "supports-goal": { outgoing: "Supports", incoming: "Supported by" },
  reference: { outgoing: "References", incoming: "Referenced by" },
  "inspired-by": { outgoing: "Inspired by", incoming: "Inspired" },
  "part-of": { outgoing: "Part of", incoming: "Includes" },
};

function labelFor(linkType, direction) {
  return LINK_TYPE_LABELS[linkType]?.[direction] ?? linkType;
}

/**
 * Renders all links for a given item, grouped by "link-type + direction".
 *
 * Props:
 * - itemId: number
 * - hideIfEmpty: bool — if true, render nothing when no links exist
 * - title: string — section heading (default "Linked items")
 */
export default function LinkedItemsList({
  itemId,
  hideIfEmpty = true,
  title = "Linked items",
}) {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/item-links?itemId=${itemId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setLinks(data.links ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [itemId]);

  if (loading) {
    return (
      <section className="detail-block">
        <h3>{title}</h3>
        <p className="detail-muted">
          <Loader2 size={12} className="spin" /> Loading…
        </p>
      </section>
    );
  }

  // Filter out links to archived items (defensive)
  const active = links.filter((l) => !l.otherItem?.isArchived);

  if (active.length === 0) {
    if (hideIfEmpty) return null;
    return (
      <section className="detail-block">
        <h3>{title}</h3>
        <p className="detail-muted">No linked items yet.</p>
      </section>
    );
  }

  // Group by "linkType-direction" combined key
  const groups = new Map();
  for (const link of active) {
    const key = `${link.linkType}-${link.direction}`;
    if (!groups.has(key)) {
      groups.set(key, {
        linkType: link.linkType,
        direction: link.direction,
        links: [],
      });
    }
    groups.get(key).links.push(link);
  }

  return (
    <section className="detail-block">
      <h3>{title}</h3>
      <div className="linked-items-groups">
        {Array.from(groups.values()).map((group) => (
          <div key={`${group.linkType}-${group.direction}`} className="linked-items-group">
            <div className="linked-items-group-label">
              {group.direction === "outgoing" ? (
                <>
                  <ArrowRight size={11} /> {labelFor(group.linkType, "outgoing")}
                </>
              ) : (
                <>
                  <ArrowRight size={11} className="linked-items-arrow-in" />
                  {labelFor(group.linkType, "incoming")}
                </>
              )}
              <em>{group.links.length}</em>
            </div>
            <div className="linked-items-list">
              {group.links.map((link) => {
                const config = sectionConfigs[link.otherItem.section];
                const tone = config?.tone ?? "slate";
                return (
                  <Link
                    key={link.id}
                    to={`/item/${link.otherItem.id}`}
                    className={`linked-items-row tone-${tone}-soft`}
                  >
                    <span className={`linked-items-dot tone-${tone}-bg`} />
                    <span className="linked-items-title">{link.otherItem.title}</span>
                    <em className="linked-items-meta">
                      {config?.label ?? link.otherItem.section} · {link.otherItem.type}
                    </em>
                    <ExternalLink size={11} className="linked-items-chev" />
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}