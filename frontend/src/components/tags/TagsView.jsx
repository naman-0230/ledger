import { ArrowLeft, Hash } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMemo } from "react";
import { sectionConfigs } from "../../lib/sections";
import { titleCase } from "../../lib/utils";
import StatusPill from "../shared/StatusPill";

export default function TagsView({ items }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedTag = searchParams.get("tag");

  // Build tag → items map + counts
  const { tagCounts, filteredItems } = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      for (const tag of item.tags) {
        map.set(tag, (map.get(tag) ?? 0) + 1);
      }
    }
    const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    const filtered = selectedTag
      ? items.filter((i) => i.tags.includes(selectedTag))
      : [];
    return { tagCounts: sorted, filteredItems: filtered };
  }, [items, selectedTag]);

  function selectTag(tag) {
    navigate(`/tags?tag=${encodeURIComponent(tag)}`);
  }

  function clearTag() {
    navigate("/tags");
  }

  return (
    <main className="tags-shell">
      <div className="tags-topbar">
        <button
          type="button"
          className="detail-back"
          onClick={() => {
            if (window.history.length > 1) {
              window.history.back();
            } else {
              window.location.href = "/";
            }
          }}
        >
          <ArrowLeft size={15} /> Back to hub
        </button>
        <h1>Tags</h1>
      </div>

      <div className="tags-layout">
        <aside className="tags-sidebar">
          <div className="tags-side-head">
            <h3>All tags</h3>
            <small>{tagCounts.length} unique</small>
          </div>
          {tagCounts.length === 0 ? (
            <p className="detail-muted">
              No tags yet. Add tags to any entry to organize.
            </p>
          ) : (
            <div className="tag-cloud">
              {tagCounts.map(([tag, count]) => (
                <button
                  key={tag}
                  className={`tag-chip ${selectedTag === tag ? "is-active" : ""}`}
                  onClick={() => selectTag(tag)}
                >
                  <Hash size={11} />
                  <span>{tag}</span>
                  <em>{count}</em>
                </button>
              ))}
            </div>
          )}
        </aside>

        <section className="tags-main">
          {selectedTag ? (
            <>
              <div className="tags-main-head">
                <h2>#{selectedTag}</h2>
                <button className="btn btn-soft btn-sm" onClick={clearTag}>
                  Clear filter
                </button>
              </div>
              <p className="detail-muted">
                {filteredItems.length} item{filteredItems.length === 1 ? "" : "s"}{" "}
                across {new Set(filteredItems.map((i) => i.section)).size} section
                {new Set(filteredItems.map((i) => i.section)).size === 1 ? "" : "s"}.
              </p>

              <div className="tag-results">
                {filteredItems.map((item) => {
                  const config = sectionConfigs[item.section];
                  const Icon = config?.icon;
                  return (
                    <Link
                      key={item.id}
                      to={`/item/${item.id}`}
                      className="tag-result"
                    >
                      <span
                        className={`tag-result-icon entry-tone-${config?.tone ?? "slate"}`}
                      >
                        {Icon && <Icon size={13} />}
                      </span>
                      <div>
                        <strong>{item.title}</strong>
                        <small>
                          {config?.label ?? titleCase(item.section)} · {item.type}
                        </small>
                      </div>
                      <StatusPill>{item.status}</StatusPill>
                    </Link>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="tags-placeholder">
              <Hash size={30} />
              <h2>Pick a tag</h2>
              <p>
                Select any tag from the sidebar to see everything associated with
                it — across every section.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}