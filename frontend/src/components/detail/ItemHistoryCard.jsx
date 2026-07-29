import { Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { displayDate } from "../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

export default function ItemHistoryCard({ itemId }) {
  const [revisions, setRevisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${API_URL}/items/history/${itemId}`, {
          cache: "no-store",
        });
        const data = await res.json();
        setRevisions(data.revisions ?? []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [itemId]);

  if (loading) return null;
  if (revisions.length === 0) return null;

  const visible = expanded ? revisions : revisions.slice(0, 3);

  return (
    <div className="detail-side-card">
      <h4>
        <Clock size={12} style={{ marginRight: 5, verticalAlign: "-2px" }} />
        History
      </h4>
      <div className="revision-list">
        {visible.map((rev) => (
          <div key={rev.id} className="revision-item">
            <div className="revision-head">
              <span className={`revision-action revision-${rev.action}`}>
                {rev.action}
              </span>
              <time>{displayDate(rev.createdAt.slice(0, 10))}</time>
            </div>
            {Object.keys(rev.changedFields).length > 0 && (
              <ul className="revision-changes">
                {Object.entries(rev.changedFields)
                  .slice(0, 3)
                  .map(([field, change]) => (
                    <li key={field}>
                      <b>{field}</b>: <em>{formatValue(change.from)}</em> →{" "}
                      <em>{formatValue(change.to)}</em>
                    </li>
                  ))}
                {Object.keys(rev.changedFields).length > 3 && (
                  <li className="revision-more">
                    + {Object.keys(rev.changedFields).length - 3} more
                  </li>
                )}
              </ul>
            )}
          </div>
        ))}
      </div>
      {revisions.length > 3 && (
        <button
          className="revision-toggle"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Show less" : `Show all ${revisions.length}`}
        </button>
      )}
    </div>
  );
}

function formatValue(v) {
  if (v === null || v === undefined || v === "") return "empty";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (Array.isArray(v)) return v.length === 0 ? "empty" : v.join(", ");
  return String(v).slice(0, 30);
}