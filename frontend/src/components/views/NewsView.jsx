import {
  Bookmark,
  BookOpen,
  ChevronRight,
  Cpu,
  ExternalLink,
  Flag,
  Globe,
  Loader2,
  MapPin,
  Newspaper,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { NEWS_CATEGORIES } from "../../lib/constants";
import { displayDate } from "../../lib/utils";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";

const API_URL = import.meta.env.VITE_API_URL;

const CATEGORY_ICONS = {
  all: Newspaper,
  global: Globe,
  country: Flag,
  local: MapPin,
  tech: Cpu,
  business: TrendingUp,
  longread: BookOpen,
};

export default function NewsView({
  items,
  onAdd,
  onEdit,
  onPatch,
  onArchive,
  onRefreshItems,
}) {
  const [category, setCategory] = useState("all");
  const [headlines, setHeadlines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savedLinks, setSavedLinks] = useState(new Set());
  const [lastFetched, setLastFetched] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const saved = new Set();
    for (const item of items) {
      const link = item.details?.link;
      if (link) saved.add(link);
    }
    setSavedLinks(saved);
  }, [items]);

  const fetchHeadlines = useCallback(async (cat, force = false) => {
    if (force) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/news?category=${cat}&limit=40`, {
        cache: force ? "no-store" : "default",
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setHeadlines(data.headlines ?? []);
      setLastFetched(data.fetchedAt ?? new Date().toISOString());
    } catch {
      setError("Couldn't fetch news. Check your connection.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchHeadlines(category);
  }, [category, fetchHeadlines]);

  async function saveHeadline(h) {
    try {
      const res = await fetch(`${API_URL}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "news",
          type: "headline",
          title: h.title,
          note: h.snippet || h.source,
          status: "active",
          tags: [h.source.toLowerCase().replace(/\s+/g, "-"), h.category],
          details: {
            link: h.link,
            source: h.source,
            publishedAt: h.publishedAt,
            imageUrl: h.imageUrl,
            category: h.category,
          },
        }),
      });
      if (!res.ok) throw new Error();
      setSavedLinks((prev) => new Set([...prev, h.link]));
      await onRefreshItems();
    } catch {
      setError("Couldn't save that headline.");
    }
  }

  const savedItems = items.filter((i) => i.type === "headline");

  return (
    <>
      <SectionIntro
        eyebrow="Signal, not noise"
        title="The headlines worth carrying with you."
        section="news"
        onAdd={() => onAdd("headline")}
        actionLabel="Save headline"
        right={
          <button
            className="btn btn-outline btn-sm"
            onClick={() => fetchHeadlines(category, true)}
            disabled={refreshing}
          >
            <RefreshCw size={12} className={refreshing ? "spin" : ""} />
            {refreshing ? "Fetching…" : "Refresh"}
          </button>
        }
      />

      {/* Category tabs */}
      <div className="news-tabs">
        {NEWS_CATEGORIES.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.key] ?? Newspaper;
          const isActive = category === cat.key;
          return (
            <button
              key={cat.key}
              className={`news-tab ${isActive ? "is-active" : ""}`}
              onClick={() => setCategory(cat.key)}
            >
              <Icon size={13} />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Meta line */}
      <div className="news-meta-line">
        {lastFetched && !loading && (
          <>
            <span>{headlines.length} headlines</span>
            <em>·</em>
            <span>Updated {formatRelativeTime(lastFetched)}</span>
          </>
        )}
      </div>

      {loading && (
        <div className="news-loading">
          <Loader2 size={20} className="spin" />
          <span>Loading {category === "all" ? "" : category} news…</span>
        </div>
      )}

      {error && !loading && (
        <section className="section-card">
          <div className="news-error">
            <p>{error}</p>
            <button
              className="btn btn-soft btn-sm"
              onClick={() => fetchHeadlines(category, true)}
            >
              Try again
            </button>
          </div>
        </section>
      )}

      {!loading && !error && headlines.length === 0 && (
        <section className="section-card">
          <EmptyState
            title="No headlines here."
            copy={
              category === "local"
                ? "Add local RSS feeds in src/lib/constants.js to see news from your area."
                : `No feeds configured for ${category}. Add some in src/lib/constants.js.`
            }
          />
        </section>
      )}

      {!loading && headlines.length > 0 && (
        <div className="news-card-grid">
          {headlines.map((h, i) => {
            const isSaved = savedLinks.has(h.link);
            return (
              <article key={`${h.source}-${i}`} className="news-card">
                <div className="news-card-body">
                  <div className="news-card-meta-top">
                    <span className="news-card-source">{h.source}</span>
                    <em>·</em>
                    {h.category && (
                      <>
                        <span className="news-cat-tag">{h.category}</span>
                        <em>·</em>
                      </>
                    )}
                    {h.publishedAt && <span>{formatRelativeTime(h.publishedAt)}</span>}
                  </div>

                  <a
                    href={h.link}
                    target="_blank"
                    rel="noreferrer"
                    className="news-card-title-link"
                  >
                    <h3>{h.title}</h3>
                  </a>

                  {h.snippet && <p className="news-card-snippet">{h.snippet}</p>}

                  <div className="news-card-actions">
                    <button
                      className={`news-save-btn ${isSaved ? "is-saved" : ""}`}
                      onClick={() => !isSaved && saveHeadline(h)}
                      disabled={isSaved}
                      title={isSaved ? "Already saved" : "Save headline"}
                      aria-label={isSaved ? "Already saved" : "Save"}
                    >
                      <Bookmark
                        size={13}
                        fill={isSaved ? "currentColor" : "none"}
                      />
                    </button>
                    <a
                      href={h.link}
                      target="_blank"
                      rel="noreferrer"
                      className="news-open-btn"
                      title="Open article"
                      aria-label="Open"
                    >
                      <ExternalLink size={13} />
                    </a>
                  </div>
                </div>

                {h.imageUrl && (
                  <a
                    href={h.link}
                    target="_blank"
                    rel="noreferrer"
                    className="news-card-image-link"
                  >
                    <img
                      src={h.imageUrl}
                      alt=""
                      className="news-card-image"
                      loading="lazy"
                      onError={(e) => {
                        const img = e.currentTarget;
                        const container = img.closest(".news-card-image-link");
                        if (container) container.style.display = "none";
                      }}
                    />
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Saved headlines */}
      {savedItems.length > 0 && (
        <section className="section-card" style={{ marginTop: 24 }}>
          <div className="section-card-head">
            <div>
              <h3>Your saved headlines</h3>
              <small>{savedItems.length} saved</small>
            </div>
            <AddButton section="news" onClick={() => onAdd("headline")} compact />
          </div>
          <div className="entry-list">
            {savedItems.map((item) => {
              const link = item.details?.link;
              const source = item.details?.source;
              return (
                <article
                  key={item.id}
                  data-item-id={item.id}
                  className="entry-row news-saved-row"
                >
                  <Link
                    to={`/item/${item.id}`}
                    className="news-saved-main"
                    aria-label={`Open ${item.title}`}
                  >
                    <div className="entry-type-icon entry-tone-slate">
                      <Bookmark size={13} />
                    </div>
                    <div className="entry-body">
                      <div className="entry-title-line">
                        <strong>{item.title}</strong>
                        {source && <em className="news-source-chip">{source}</em>}
                      </div>
                      {item.note && <p>{item.note}</p>}
                      <div className="entry-meta">
                        <em>saved {displayDate(item.createdAt.slice(0, 10))}</em>
                      </div>
                    </div>
                  </Link>
                  <aside className="news-saved-actions">
                    {link && (
                      <a
                        href={link}
                        target="_blank"
                        rel="noreferrer"
                        className="small-icon"
                        title="Open article"
                      >
                        <ExternalLink size={13} />
                      </a>
                    )}
                    <button
                      className="small-icon"
                      onClick={() => onArchive(item.id)}
                      aria-label="Archive"
                      title="Archive"
                    >
                      <ChevronRight size={13} />
                    </button>
                  </aside>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

function formatRelativeTime(iso) {
  const then = new Date(iso).valueOf();
  const now = Date.now();
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return displayDate(iso.slice(0, 10)) ?? iso.slice(0, 10);
}