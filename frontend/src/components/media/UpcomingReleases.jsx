import { Calendar, ExternalLink, Film, Loader2, Tv } from "lucide-react";
import { useEffect, useState } from "react";
import { dateDistance, displayDate } from "../../lib/utils";
import { Link } from "react-router-dom";

const TMDB_TOKEN = import.meta.env.VITE_TMDB_READ_TOKEN;
const CACHE_KEY = "daybook-media-upcoming-cache";
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

// Load cache from localStorage
function loadCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() > parsed.expiresAt) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function saveCache(data) {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ data, expiresAt: Date.now() + CACHE_TTL }),
    );
  } catch {}
}

export default function UpcomingReleases({ items }) {
  const [upcoming, setUpcoming] = useState([]);
  const [loading, setLoading] = useState(true);

  // Items that are series/anime and in-progress or finished (user is tracking them)
  const tracked = items.filter(
    (i) =>
      !i.isArchived &&
      (i.status === "in progress" ||
        i.status === "finished" ||
        i.status === "on hold" ||
        i.status === "rewatching") &&
      ["series", "anime"].includes(i.details?.mediaType ?? i.type) &&
      i.details?.externalId,
  );

  // Manual reminders (any media item with a future reminderDate)
  const manualReminders = items.filter((i) => {
    if (i.isArchived) return false;
    const rd = i.details?.reminderDate;
    if (!rd) return false;
    const d = dateDistance(rd);
    return d !== null && d >= 0 && d <= 90;
  });

  useEffect(() => {
    async function fetchUpcoming() {
      // Check cache first
      const cached = loadCache();
      if (cached) {
        setUpcoming(cached);
        setLoading(false);
        return;
      }

      const results = [];

      // Fetch upcoming episodes for TMDB series
      const tmdbSeries = tracked.filter(
        (i) => i.details?.externalSource === "tmdb" && i.details?.externalId,
      );

      for (const item of tmdbSeries.slice(0, 10)) {
        try {
          const res = await fetch(
            `https://api.themoviedb.org/3/tv/${item.details.externalId}?language=en-US`,
            {
              headers: {
                Authorization: `Bearer ${TMDB_TOKEN}`,
                accept: "application/json",
              },
            },
          );
          if (!res.ok) continue;
          const data = await res.json();

          // Check if there's a next episode
          if (data.next_episode_to_air) {
            const ep = data.next_episode_to_air;
            results.push({
              id: `tmdb-next-${item.id}`,
              itemId: item.id,
              title: item.title,
              poster: item.details?.poster,
              type: "next-episode",
              subtitle: `S${ep.season_number}E${ep.episode_number}: ${ep.name ?? ""}`,
              date: ep.air_date,
              source: "tmdb",
              url: `https://www.themoviedb.org/tv/${item.details.externalId}`,
            });
          }

          // Check if series status is "Returning Series" (new season coming)
          if (
            data.status === "Returning Series" &&
            !data.next_episode_to_air &&
            data.last_air_date
          ) {
            results.push({
              id: `tmdb-returning-${item.id}`,
              itemId: item.id,
              title: item.title,
              poster: item.details?.poster,
              type: "returning",
              subtitle: "New season expected (no date yet)",
              date: null,
              source: "tmdb",
              url: `https://www.themoviedb.org/tv/${item.details.externalId}`,
            });
          }
        } catch {
          // Silent — API call failed for this item
        }
      }

      // Fetch for Kitsu/Jikan anime (if they have external IDs)
      // Kitsu doesn't have a good "upcoming episode" endpoint, so skip for now
      // Jikan is unreliable — skip

      saveCache(results);
      setUpcoming(results);
      setLoading(false);
    }

    if (tracked.length > 0 && TMDB_TOKEN) {
      fetchUpcoming();
    } else {
      setLoading(false);
    }
  }, [tracked.length]);

  // Combine auto-fetched + manual reminders
  const allUpcoming = [
    ...upcoming,
    ...manualReminders.map((item) => ({
      id: `manual-${item.id}`,
      itemId: item.id,
      title: item.title,
      poster: item.details?.poster,
      type: "reminder",
      subtitle: item.details?.reminderNote ?? "Reminder set",
      date: item.details?.reminderDate,
      source: "manual",
      url: null,
    })),
  ].sort((a, b) => {
    // Items with dates first, sorted by date
    if (a.date && b.date) return a.date.localeCompare(b.date);
    if (a.date) return -1;
    if (b.date) return 1;
    return 0;
  });

  if (allUpcoming.length === 0 && !loading) return null;

  return (
    <section className="media-upcoming">
      <div className="media-upcoming-head">
        <div>
          <span className="eyebrow">Coming up</span>
          <h3>Upcoming releases</h3>
        </div>
        {loading && <Loader2 size={14} className="spin" />}
      </div>

      {allUpcoming.length === 0 && loading && (
        <p className="detail-muted">Checking for upcoming episodes…</p>
      )}

      <div className="media-upcoming-list">
        {allUpcoming.map((item) => {
          const days = item.date ? dateDistance(item.date) : null;
          return (
            <Link
              key={item.id}
              to={`/item/${item.itemId}`}
              className="media-upcoming-row"
            >
              {item.poster ? (
                <img
                  src={item.poster}
                  alt=""
                  className="media-upcoming-poster"
                  loading="lazy"
                />
              ) : (
                <div className="media-upcoming-poster-empty">
                  {item.type === "reminder" ? (
                    <Calendar size={14} />
                  ) : (
                    <Tv size={14} />
                  )}
                </div>
              )}

              <div className="media-upcoming-body">
                <strong>{item.title}</strong>
                <small>{item.subtitle}</small>
              </div>

              <div className="media-upcoming-date">
                {item.date ? (
                  <>
                    <b>
                      {days === 0
                        ? "Today!"
                        : days === 1
                          ? "Tomorrow"
                          : days !== null && days <= 7
                            ? `In ${days} days`
                            : displayDate(item.date, {
                                month: "short",
                                day: "numeric",
                              })}
                    </b>
                    {days !== null && days <= 0 && (
                      <em className="media-upcoming-now">🎉</em>
                    )}
                  </>
                ) : (
                  <small>TBD</small>
                )}
              </div>

              {item.url && (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="media-upcoming-link"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ExternalLink size={12} />
                </a>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}