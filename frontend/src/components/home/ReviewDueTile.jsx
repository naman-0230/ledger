import { BookOpen, Flame, Layers, Play } from "lucide-react";
import { useState } from "react";
import { countDue, reviewStreak } from "../../lib/spacedRepetition";
import ReviewSessionModal from "../grow/ReviewSessionModal";

export default function ReviewDueTile({ items }) {
  const [sessionOpen, setSessionOpen] = useState(false);
  const [filter, setFilter] = useState({});

  const due = countDue(items);
  const streak = reviewStreak();

  if (due.total === 0) return null;

  function startSession(type = null) {
    setFilter(type ? { type } : {});
    setSessionOpen(true);
  }

  return (
    <>
      <section className="review-due-tile card-shell">
        <div className="review-due-head">
          <div>
            <span className="eyebrow">Daily review</span>
            <h2>
              <b>{due.total}</b> card{due.total === 1 ? "" : "s"} ready for you
            </h2>
          </div>
          {streak > 1 && (
            <div className="review-due-streak" title={`${streak}-day review streak`}>
              <Flame size={13} />
              <span>{streak}d</span>
            </div>
          )}
        </div>

        <div className="review-due-breakdown">
          {due.vocab > 0 && (
            <button
              className="review-due-chip"
              onClick={() => startSession("vocabulary")}
              title="Study vocabulary only"
            >
              <BookOpen size={12} />
              <b>{due.vocab}</b>
              <span>vocabulary</span>
            </button>
          )}
          {due.flash > 0 && (
            <button
              className="review-due-chip"
              onClick={() => startSession("flashcard")}
              title="Study flashcards only"
            >
              <Layers size={12} />
              <b>{due.flash}</b>
              <span>flashcards</span>
            </button>
          )}
        </div>

        <button
          className="review-due-start"
          onClick={() => startSession(null)}
        >
          <Play size={13} fill="currentColor" /> Start review · {due.total} cards
        </button>
      </section>

            <ReviewSessionModal
        open={sessionOpen}
        items={items}
        filter={filter}
        onClose={() => setSessionOpen(false)}
      />
    </>
  );
}