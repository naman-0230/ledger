import { ChevronRight, Film } from "lucide-react";
import { useNavigate } from "react-router-dom";

const PROGRESS_UNIT = {
  manga: "ch",
  manhwa: "ch",
  book: "pg",
  novel: "pg",
  lightnovel: "ch",
  webnovel: "ch",
  series: "ep",
  anime: "ep",
  movie: "min",
  game: "hr",
};

export default function CurrentlyConsumingTile({ items, onView }) {
  const navigate = useNavigate();

  const consuming = items
    .filter(
      (i) =>
        i.section === "media" &&
        !i.isArchived &&
        (i.status === "in progress" || i.status === "rewatching"),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 3);

  if (consuming.length === 0) return null;

  return (
    <section className="consuming-shelf card-shell">
      <div className="panel-head compact">
        <div>
          <span className="eyebrow">On your plate</span>
          <h2>Currently watching &amp; reading</h2>
        </div>
        {onView && (
          <button
            className="consuming-see-all"
            onClick={() => onView("media")}
            aria-label="Open media log"
          >
            See all <ChevronRight size={13} />
          </button>
        )}
      </div>

      <div className="consuming-cards">
        {consuming.map((item) => {
          const d = item.details ?? {};
          const poster = d.poster ?? d.posterLarge ?? null;
          const mediaType = d.mediaType ?? item.type;
          const progress = d.progress ?? null;
          const pct =
            progress && progress.total > 0
              ? Math.round((progress.current / progress.total) * 100)
              : null;
          const unit = PROGRESS_UNIT[mediaType] ?? "ep";
          const isRewatch = item.status === "rewatching";

          return (
            <button
              key={item.id}
              className="consuming-card"
              onClick={() => navigate(`/item/${item.id}`)}
              title={item.title}
            >
              <div className="consuming-card-poster">
                {poster ? (
                  <img src={poster} alt="" loading="lazy" />
                ) : (
                  <div className="consuming-card-poster-empty">
                    <Film size={22} />
                  </div>
                )}
                {pct !== null && (
                  <div
                    className="consuming-card-progress-fill"
                    style={{ width: `${pct}%` }}
                  />
                )}
                {isRewatch && (
                  <span className="consuming-card-badge">rewatch</span>
                )}
              </div>
              <div className="consuming-card-body">
                <strong>{item.title}</strong>
                <small>
                  <span className="consuming-card-type">{mediaType}</span>
                  {progress && progress.total > 0 && (
                    <>
                      {" · "}
                      {progress.current}/{progress.total} {unit}
                    </>
                  )}
                </small>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}