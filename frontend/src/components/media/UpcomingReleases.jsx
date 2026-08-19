import { Calendar, ExternalLink, Loader2, Tv } from "lucide-react";
import { Link } from "react-router-dom";
import { dateDistance, displayDate } from "../../lib/utils";
import { useMediaReleases } from "../../hooks/useMediaReleases";
import { useSetting } from "../../hooks/useSettings";

export default function UpcomingReleases({ items }) {
  const releasesEnabled = useSetting("notif_media_releases", true);
  const { releases, loading } = useMediaReleases(items);

  if (!releasesEnabled) return null;
  if (releases.length === 0 && !loading) return null;

  return (
    <section className="media-upcoming">
      <div className="media-upcoming-head">
        <div>
          <span className="eyebrow">Coming up</span>
          <h3>Upcoming releases</h3>
        </div>
        {loading && <Loader2 size={14} className="spin" />}
      </div>

      {releases.length === 0 && loading && (
        <p className="detail-muted">Checking for upcoming episodes…</p>
      )}

      <div className="media-upcoming-list">
        {releases.map((item) => {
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