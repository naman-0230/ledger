import { Calendar, Eye, EyeOff, Layers, Star, TrendingUp } from "lucide-react";
import { useState } from "react";
import LinkedItemsList from "../../shared/LinkedItemsList";

export default function FlashcardDetailBody({ item }) {
  const d = item.details ?? {};
  const back = d.back ?? item.note ?? "";
  const review = d.review ?? {};
  const [revealed, setRevealed] = useState(false);

  return (
    <div className="flashcard-detail">
      {/* ─── Card display (front + reveal back) ─── */}
      <section className="detail-block">
        <div className="flashcard-display">
          <div className="flashcard-face flashcard-front">
            <small className="flashcard-label">Front</small>
            <p>{item.title}</p>
          </div>

          <div className={`flashcard-face flashcard-back ${revealed ? "is-revealed" : ""}`}>
            <small className="flashcard-label">Back</small>
            {revealed ? (
              <p>{back}</p>
            ) : (
              <button
                type="button"
                className="flashcard-reveal-btn"
                onClick={() => setRevealed(true)}
              >
                <Eye size={14} /> Reveal answer
              </button>
            )}
          </div>

          {revealed && (
            <button
              type="button"
              className="flashcard-hide-btn"
              onClick={() => setRevealed(false)}
            >
              <EyeOff size={11} /> Hide
            </button>
          )}
        </div>
      </section>

      {/* ─── Card meta ─── */}
      <section className="detail-block">
        <h3>Card info</h3>
        <div className="flashcard-meta">
          {d.deck && (
            <div>
              <span className="detail-label">Deck</span>
              <b>
                <Layers size={12} /> {d.deck}
              </b>
            </div>
          )}
          {d.category && (
            <div>
              <span className="detail-label">Category</span>
              <b>{d.category}</b>
            </div>
          )}
          {d.difficulty && (
            <div>
              <span className="detail-label">Difficulty</span>
              <b>{d.difficulty}</b>
            </div>
          )}
          {d.source && (
            <div>
              <span className="detail-label">Source</span>
              <b>{d.source}</b>
            </div>
          )}
          <div>
            <span className="detail-label">Status</span>
            <b>{item.status}</b>
          </div>
        </div>
      </section>

      {/* ─── Review stats ─── */}
      <section className="detail-block">
        <h3>Review stats</h3>
        <div className="flashcard-review-stats">
          <div className="flashcard-review-stat">
            <TrendingUp size={14} />
            <div>
              <b>{review.reps ?? 0}</b>
              <small>times reviewed</small>
            </div>
          </div>
          <div className="flashcard-review-stat">
            <Star size={14} />
            <div>
              <b>{review.ease?.toFixed(2) ?? "2.50"}</b>
              <small>ease factor</small>
            </div>
          </div>
          <div className="flashcard-review-stat">
            <div>
              <b>{review.interval ?? 1}d</b>
              <small>current interval</small>
            </div>
          </div>
          {review.lapses > 0 && (
            <div className="flashcard-review-stat">
              <div>
                <b>{review.lapses}</b>
                <small>lapses</small>
              </div>
            </div>
          )}
          {review.nextDueDate && (
            <div className="flashcard-review-stat">
              <Calendar size={14} />
              <div>
                <b>{review.nextDueDate}</b>
                <small>next due</small>
              </div>
            </div>
          )}
          {review.lastReviewedDate && (
            <div className="flashcard-review-stat">
              <div>
                <b>{review.lastReviewedDate}</b>
                <small>last reviewed</small>
              </div>
            </div>
          )}
        </div>
        {review.reps === 0 && (
          <p className="detail-muted flashcard-review-hint">
            Not yet reviewed. The daily review flow (Round 5) will schedule this card automatically.
          </p>
        )}
      </section>

      {/* ─── Linked items ─── */}
      <LinkedItemsList itemId={item.id} title="Related items" />
    </div>
  );
}