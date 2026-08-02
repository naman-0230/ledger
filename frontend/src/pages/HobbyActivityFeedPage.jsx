import { ArrowLeft, Calendar, Clock, Filter, Star } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Dropdown from "../components/shared/Dropdown";
import { getPracticeLog } from "../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

export default function HobbyActivityFeedPage() {
  const [hobbies, setHobbies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterHobby, setFilterHobby] = useState("all");
  const [sort, setSort] = useState("recent");

  useEffect(() => {
    fetch(`${API_URL}/items?section=hobbies`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setHobbies((data.items ?? []).filter((i) => !i.isArchived));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  // Flatten all practice log entries across all hobbies
  const entries = useMemo(() => {
    const all = [];
    for (const hobby of hobbies) {
      const log = getPracticeLog(hobby).length > 0
        ? getPracticeLog(hobby)
        : (hobby.details?.progressLog ?? []);
      for (const entry of log) {
        all.push({
          ...entry,
          hobbyId: hobby.id,
          hobbyTitle: hobby.title,
          hobbyCategory: hobby.details?.category,
        });
      }
    }
    return all;
  }, [hobbies]);

  const filtered = useMemo(() => {
    if (filterHobby === "all") return entries;
    return entries.filter((e) => e.hobbyId === Number(filterHobby));
  }, [entries, filterHobby]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    if (sort === "oldest") {
      copy.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
    } else {
      copy.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
    }
    return copy;
  }, [filtered, sort]);

  // Group entries by month for display
  const grouped = useMemo(() => {
    const map = new Map();
    for (const entry of sorted) {
      if (!entry.date) continue;
      const monthKey = entry.date.slice(0, 7); // YYYY-MM
      if (!map.has(monthKey)) map.set(monthKey, []);
      map.get(monthKey).push(entry);
    }
    return map;
  }, [sorted]);

  // Stats across filtered set
  const stats = useMemo(() => {
    let totalMinutes = 0;
    for (const e of filtered) totalMinutes += Number(e.durationMinutes) || 0;
    const totalHours = totalMinutes > 0 ? (totalMinutes / 60).toFixed(1) : 0;
    return {
      total: filtered.length,
      totalHours,
      uniqueHobbies: new Set(filtered.map((e) => e.hobbyId)).size,
    };
  }, [filtered]);

  const hobbyOptions = useMemo(
    () => [
      { value: "all", label: `All hobbies (${entries.length})` },
      ...hobbies
        .filter((h) => getPracticeLog(h).length > 0 || (h.details?.progressLog ?? []).length > 0)
        .map((h) => {
          const log = getPracticeLog(h).length > 0
            ? getPracticeLog(h)
            : (h.details?.progressLog ?? []);
          return {
            value: String(h.id),
            label: `${h.title} (${log.length})`,
          };
        }),
    ],
    [hobbies, entries.length],
  );

  return (
    <main className="activity-feed-shell">
      <header className="activity-feed-header">
        <Link to="/" className="detail-back">
          <ArrowLeft size={15} /> Back to hub
        </Link>

        <div className="activity-feed-title-row">
          <div>
            <span className="eyebrow">
              <Calendar size={12} /> Hobby activity feed
            </span>
            <h1>Everything you've done.</h1>
          </div>
        </div>

        {/* Stats */}
        <div className="activity-feed-stats">
          <div className="activity-feed-stat">
            <b>{stats.total}</b>
            <small>sessions</small>
          </div>
          {stats.totalHours > 0 && (
            <div className="activity-feed-stat">
              <b>{stats.totalHours}h</b>
              <small>logged</small>
            </div>
          )}
          <div className="activity-feed-stat">
            <b>{stats.uniqueHobbies}</b>
            <small>hobbies</small>
          </div>
        </div>

        {/* Filters */}
        <div className="activity-feed-toolbar">
          <div style={{ minWidth: 240 }}>
            <Dropdown
              options={hobbyOptions}
              value={filterHobby}
              onChange={setFilterHobby}
              size="sm"
            />
          </div>
          <div style={{ minWidth: 160 }}>
            <Dropdown
              options={[
                { value: "recent", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
              ]}
              value={sort}
              onChange={setSort}
              size="sm"
            />
          </div>
        </div>
      </header>

      <div className="activity-feed-body">
        {loading ? (
          <p className="detail-muted" style={{ padding: 40, textAlign: "center" }}>
            Loading…
          </p>
        ) : sorted.length === 0 ? (
          <p className="detail-muted" style={{ padding: 40, textAlign: "center" }}>
            No practice sessions logged yet. Start logging from any hobby card.
          </p>
        ) : (
          <div className="activity-feed-timeline">
            {Array.from(grouped.entries()).map(([month, monthEntries]) => {
              const monthLabel = new Intl.DateTimeFormat(undefined, {
                month: "long",
                year: "numeric",
              }).format(new Date(`${month}-01T00:00:00`));
              const monthMinutes = monthEntries.reduce(
                (s, e) => s + (Number(e.durationMinutes) || 0),
                0,
              );

              return (
                <div key={month} className="activity-feed-month">
                  <div className="activity-feed-month-head">
                    <h2>{monthLabel}</h2>
                    <span>
                      {monthEntries.length} session{monthEntries.length === 1 ? "" : "s"}
                      {monthMinutes > 0 && ` · ${(monthMinutes / 60).toFixed(1)}h`}
                    </span>
                  </div>

                  <div className="activity-feed-entries">
                    {monthEntries.map((entry, i) => (
                      <Link
                        key={`${entry.hobbyId}-${i}`}
                        to={`/item/${entry.hobbyId}`}
                        className="activity-feed-entry"
                      >
                        <div className="activity-feed-entry-date">
                          {new Intl.DateTimeFormat(undefined, {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          }).format(new Date(`${entry.date}T12:00:00`))}
                        </div>
                        <div className="activity-feed-entry-body">
                          <div className="activity-feed-entry-title">
                            <strong>{entry.hobbyTitle}</strong>
                            {entry.hobbyCategory && (
                              <em className="hobby-chip">{entry.hobbyCategory}</em>
                            )}
                          </div>
                          <p>{entry.note}</p>
                          <div className="activity-feed-entry-meta">
                            {entry.durationMinutes && (
                              <span>
                                <Clock size={10} /> {entry.durationMinutes}m
                              </span>
                            )}
                            {entry.quality > 0 && (
                              <span className="activity-feed-quality">
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <Star
                                    key={n}
                                    size={9}
                                    fill={n <= entry.quality ? "currentColor" : "none"}
                                  />
                                ))}
                              </span>
                            )}
                            {entry.stat && (
                              <em className="hobby-practice-stat-chip">{entry.stat}</em>
                            )}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}