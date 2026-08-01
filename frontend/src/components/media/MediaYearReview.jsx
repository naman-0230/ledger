import {
  BookOpen,
  Film,
  Gamepad2,
  Star,
  TrendingUp,
  Tv,
} from "lucide-react";
import { useMemo, useState } from "react";
import HalfStarRating from "../shared/HalfStarRating";

const TYPE_ICONS = {
  movie: Film,
  series: Tv,
  anime: Tv,
  manga: BookOpen,
  manhwa: BookOpen,
  book: BookOpen,
  novel: BookOpen,
  lightnovel: BookOpen,
  webnovel: BookOpen,
  game: Gamepad2,
};

const PALETTE = [
  "#4c7c9e", "#b56972", "#4a8a5e", "#b58542",
  "#6e5a9e", "#529297", "#c47540", "#7a9a54",
  "#5c69a5", "#b96a86",
];

export default function MediaYearReview({ items }) {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);

  const yearItems = useMemo(
    () =>
      items.filter((i) => {
        if (i.isArchived) return false;
        const finished = i.details?.finishedAt ?? i.updatedAt ?? "";
        return finished.slice(0, 4) === String(year) && i.status === "finished";
      }),
    [items, year],
  );

  const allRated = yearItems.filter((i) => (i.details?.rating ?? 0) > 0);
  const avgRating =
    allRated.length > 0
      ? (allRated.reduce((s, i) => s + Number(i.details.rating), 0) / allRated.length).toFixed(1)
      : null;

  // By type
  const byType = useMemo(() => {
    const map = new Map();
    for (const item of yearItems) {
      const type = item.details?.mediaType ?? item.type;
      map.set(type, (map.get(type) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count);
  }, [yearItems]);

  // By genre
  const byGenre = useMemo(() => {
    const map = new Map();
    for (const item of yearItems) {
      for (const genre of item.details?.genres ?? []) {
        map.set(genre, (map.get(genre) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([genre, count]) => ({ genre, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [yearItems]);

  // By month
  const byMonth = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i,
      label: new Intl.DateTimeFormat(undefined, { month: "short" }).format(
        new Date(year, i, 1),
      ),
      count: 0,
    }));
    for (const item of yearItems) {
      const finished = item.details?.finishedAt ?? item.updatedAt ?? "";
      const m = Number(finished.slice(5, 7)) - 1;
      if (m >= 0 && m < 12) months[m].count += 1;
    }
    return months;
  }, [yearItems, year]);

  const maxMonth = Math.max(1, ...byMonth.map((m) => m.count));

  // Top rated
  const topRated = useMemo(
    () =>
      [...allRated]
        .sort((a, b) => (b.details?.rating ?? 0) - (a.details?.rating ?? 0))
        .slice(0, 5),
    [allRated],
  );

  // Rating distribution (how many 5★, 4.5★, 4★, etc.)
  const ratingDist = useMemo(() => {
    const dist = new Map();
    for (const item of allRated) {
      const r = Number(item.details.rating).toFixed(1);
      dist.set(r, (dist.get(r) ?? 0) + 1);
    }
    return Array.from(dist.entries())
      .map(([rating, count]) => ({ rating: Number(rating), count }))
      .sort((a, b) => b.rating - a.rating);
  }, [allRated]);

  const maxRatingDist = Math.max(1, ...ratingDist.map((r) => r.count));

  return (
    <div className="media-year-review">
      {/* Year picker */}
      <div className="myr-header">
        <div>
          <span className="eyebrow">Media in review</span>
          <h2>
            <em>{year}</em>, consumed.
          </h2>
        </div>
        <div className="myr-year-picker">
          {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
            <button
              key={y}
              className={`yr-year-btn ${year === y ? "is-active" : ""}`}
              onClick={() => setYear(y)}
            >
              {y}
            </button>
          ))}
        </div>
      </div>

      {yearItems.length === 0 ? (
        <div className="myr-empty">
          <Film size={28} />
          <p>No finished items in {year}.</p>
          <small>Mark something as "Finished" to see your year in review.</small>
        </div>
      ) : (
        <>
          {/* Big stats */}
          <div className="myr-stats">
            <div className="myr-stat">
              <b>{yearItems.length}</b>
              <small>finished</small>
            </div>
            {avgRating && (
              <div className="myr-stat">
                <b>
                  <Star size={14} fill="currentColor" style={{ color: "#d4a840", verticalAlign: "-2px" }} />{" "}
                  {avgRating}
                </b>
                <small>avg rating</small>
              </div>
            )}
            {byType.map((t) => {
              const Icon = TYPE_ICONS[t.type] ?? Film;
              return (
                <div key={t.type} className="myr-stat myr-stat-type">
                  <b>
                    <Icon size={13} /> {t.count}
                  </b>
                  <small>{t.type}s</small>
                </div>
              );
            })}
          </div>

          {/* Monthly consumption */}
          <div className="myr-section">
            <h3>Month by month</h3>
            <div className="myr-month-chart">
              {byMonth.map((m) => (
                <div key={m.month} className="myr-month-col">
                  <div className="myr-month-bar-wrap">
                    <div
                      className="myr-month-bar"
                      style={{ height: `${Math.max(3, (m.count / maxMonth) * 100)}%` }}
                    />
                  </div>
                  <small>{m.label}</small>
                  {m.count > 0 && <em>{m.count}</em>}
                </div>
              ))}
            </div>
          </div>

          {/* Genre breakdown */}
          {byGenre.length > 0 && (
            <div className="myr-section">
              <h3>Top genres</h3>
              <div className="myr-genre-list">
                {byGenre.map((g, i) => (
                  <div key={g.genre} className="myr-genre-row">
                    <span
                      className="myr-genre-dot"
                      style={{ background: PALETTE[i % PALETTE.length] }}
                    />
                    <span className="myr-genre-name">{g.genre}</span>
                    <div className="myr-genre-bar">
                      <i
                        style={{
                          width: `${(g.count / byGenre[0].count) * 100}%`,
                          background: PALETTE[i % PALETTE.length],
                        }}
                      />
                    </div>
                    <em>{g.count}</em>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rating distribution */}
          {ratingDist.length > 0 && (
            <div className="myr-section">
              <h3>How you rated</h3>
              <div className="myr-rating-dist">
                {ratingDist.map((r) => (
                  <div key={r.rating} className="myr-rating-row">
                    <span className="myr-rating-label">★ {r.rating}</span>
                    <div className="myr-rating-bar">
                      <i
                        style={{ width: `${(r.count / maxRatingDist) * 100}%` }}
                      />
                    </div>
                    <em>{r.count}</em>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Top rated */}
          {topRated.length > 0 && (
            <div className="myr-section">
              <h3>Your favorites</h3>
              <div className="myr-top-list">
                {topRated.map((item, i) => {
                  const d = item.details ?? {};
                  return (
                    <div key={item.id} className="myr-top-row">
                      <span className="myr-top-rank">{i + 1}</span>
                      {d.poster ? (
                        <img src={d.poster} alt="" className="myr-top-poster" />
                      ) : (
                        <div className="myr-top-poster-empty">
                          <Film size={14} />
                        </div>
                      )}
                      <div className="myr-top-info">
                        <strong>{item.title}</strong>
                        <small>
                          {d.mediaType ?? item.type}
                          {d.year && ` · ${d.year}`}
                        </small>
                      </div>
                      <HalfStarRating value={d.rating ?? 0} size={14} readonly />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}