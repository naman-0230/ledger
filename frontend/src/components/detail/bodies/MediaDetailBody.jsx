import { BookOpen, Calendar, Clock, ExternalLink, Film, Gamepad2, Star, Tv } from "lucide-react";
import { Link } from "react-router-dom";
import { displayDate } from "../../../lib/utils";
import HalfStarRating from "../../shared/HalfStarRating";
import ProgressBar from "../../shared/ProgressBar";
import LinkedItemsList from "../../shared/LinkedItemsList";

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

export default function MediaDetailBody({ item }) {
  const d = item.details ?? {};
  const mediaType = d.mediaType ?? item.type;
  const poster = d.posterLarge ?? d.poster ?? null;
  const rating = d.rating ?? 0;
  const officialRating = d.officialRating ?? null;
  const genres = d.genres ?? [];
  const synopsis = d.synopsis ?? "";
  const review = d.review ?? "";
  const year = d.year ?? null;
  const author = d.author ?? null;
  const platform = d.platform ?? null;
  const externalUrl = d.externalUrl ?? d.link ?? null;
  const startedAt = d.startedAt ?? null;
  const finishedAt = d.finishedAt ?? null;
  const progress = d.progress ?? null;
  const isInProgress = item.status === "in progress" || item.status === "rewatching";
  const isFinished = item.status === "finished";

  const progressPct =
    progress && progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : null;

  const progressLabel =
    ["manga", "manhwa", "book", "novel", "lightnovel", "webnovel"].includes(mediaType)
      ? "chapters"
      : "episodes";

  const TypeIcon = TYPE_ICONS[mediaType] ?? Film;

  return (
    <div className="media-detail">
      {/* Poster + info side by side */}
      <div className="media-detail-hero">
        {poster ? (
          <img src={poster} alt={item.title} className="media-detail-poster" />
        ) : (
          <div className="media-detail-poster-empty">
            <TypeIcon size={40} />
          </div>
        )}

        <div className="media-detail-info">
          {/* Type + year */}
          <div className="media-detail-meta-row">
            <span className="media-type-chip">{mediaType}</span>
            {year && <span className="media-detail-year">{year}</span>}
            {platform && <span className="media-detail-platform">{platform}</span>}
          </div>

          {/* Ratings */}
          <div className="media-detail-ratings">
            {rating > 0 && (
              <div className="media-detail-your-rating">
                <span className="media-detail-rating-label">Your rating</span>
                <HalfStarRating value={rating} size={20} readonly />
              </div>
            )}
            {officialRating && (
              <div className="media-detail-official-rating">
                <span className="media-detail-rating-label">
                  {d.externalSource === "tmdb"
                    ? "TMDB"
                    : d.externalSource === "jikan" || d.externalSource === "kitsu"
                      ? "MAL"
                      : "Official"}
                </span>
                <span className="media-detail-official-score">
                  <Star size={14} fill="currentColor" /> {officialRating}
                </span>
              </div>
            )}
          </div>

          {/* Genres */}
          {genres.length > 0 && (
            <div className="media-detail-genres">
              {genres.slice(0, 8).map((g, i) => (
                <span key={i} className="media-detail-genre">{g}</span>
              ))}
            </div>
          )}

          {/* Author / Director */}
          {author && (
            <p className="media-detail-author">
              {["book", "novel", "lightnovel", "webnovel", "manga", "manhwa"].includes(mediaType)
                ? "By"
                : "Director"}{" "}
              <strong>{author}</strong>
            </p>
          )}

          {/* Dates */}
          <div className="media-detail-dates">
            {startedAt && (
              <span>
                <Calendar size={11} /> Started{" "}
                {displayDate(startedAt, { month: "short", day: "numeric", year: "numeric" })}
              </span>
            )}
            {finishedAt && (
              <span>
                <Calendar size={11} /> Finished{" "}
                {displayDate(finishedAt, { month: "short", day: "numeric", year: "numeric" })}
              </span>
            )}
          </div>

          {/* External link */}
          {externalUrl && (
            <a
              href={externalUrl}
              target="_blank"
              rel="noreferrer"
              className="detail-external"
            >
              <ExternalLink size={12} /> View on{" "}
              {d.externalSource === "tmdb"
                ? "TMDB"
                : d.externalSource === "jikan"
                  ? "MyAnimeList"
                  : d.externalSource === "kitsu"
                    ? "Kitsu"
                    : d.externalSource === "openlibrary"
                      ? "OpenLibrary"
                      : "external site"}
            </a>
          )}
        </div>
      </div>

      {/* Progress (for in-progress items) */}
      {isInProgress && progress && (
        <section className="detail-block">
          <h3>Progress</h3>
          <div className="media-detail-progress">
            <div className="media-detail-progress-numbers">
              <b>
                {progress.current} <em>/ {progress.total}</em>
              </b>
              <small>{progressLabel}</small>
            </div>
            <div className="media-detail-progress-bar">
              <ProgressBar
                value={progressPct ?? 0}
                tone="acid"
                showLabel
              />
            </div>
          </div>
        </section>
      )}

      {/* Synopsis */}
      {synopsis && (
        <section className="detail-block">
          <h3>Synopsis</h3>
          <p className="detail-prose">{synopsis}</p>
        </section>
      )}

      {/* Your review */}
      {review && (
        <section className="detail-block">
          <h3>Your thoughts</h3>
          <p className="detail-prose media-detail-review">{review}</p>
        </section>
      )}

      {/* Note */}
      {item.note && !review && (
        <section className="detail-block">
          <h3>Note</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}

      {/* Cross-linked items (from Grow: knowledge, skills, etc.) */}
      <LinkedItemsList itemId={item.id} title="Linked items" />
    </div>
  );
}