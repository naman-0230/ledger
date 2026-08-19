import { ChevronRight, Target, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { dateDistance, lsGet, lsSet, todayISO } from "../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;
const DISMISS_KEY = "daybook-goal-review-dismissed";

// Shows goals whose nextReviewDate is today or overdue.
// One-click to open the goal.
export default function GoalReviewTile() {
  const [dueForReview, setDueForReview] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState(() => lsGet(DISMISS_KEY) === todayISO());

  useEffect(() => {
    fetch(`${API_URL}/items?section=plan`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        const goals = (data.items ?? []).filter(
          (i) =>
            i.type === "goal" &&
            !i.isArchived &&
            i.status !== "achieved" &&
            i.status !== "dropped",
        );
        const due = goals.filter((g) => {
          const reviewDate = g.details?.nextReviewDate;
          if (!reviewDate) return false;
          const d = dateDistance(reviewDate);
          return d !== null && d <= 0; // today or overdue
        });
        setDueForReview(due);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  function dismissForToday() {
    lsSet(DISMISS_KEY, todayISO());
    setDismissed(true);
  }

  if (loading) return null;
  if (dismissed) return null;
  if (dueForReview.length === 0) return null;

  return (
    <section className="goal-review-tile">
      <div className="goal-review-head">
        <span className="goal-review-glyph">
          <Target size={15} />
        </span>
        <div>
          <span className="eyebrow">Goal review · time to check in</span>
          <h3>
            {dueForReview.length === 1
              ? "One goal wants your attention"
              : `${dueForReview.length} goals ready for review`}
          </h3>
        </div>
        <button
          className="goal-review-dismiss"
          onClick={dismissForToday}
          title="Dismiss for today"
          aria-label="Dismiss for today"
        >
          <X size={13} />
        </button>
      </div>

      <div className="goal-review-list">
        {dueForReview.map((goal) => {
          const days = dateDistance(goal.details.nextReviewDate);
          const progress = Number(goal.details.progress ?? 0);
          return (
            <Link key={goal.id} to={`/item/${goal.id}`} className="goal-review-row">
              <div>
                <strong>{goal.title}</strong>
                <small>
                  {days === 0
                    ? "Review today"
                    : days < 0
                      ? `Overdue by ${Math.abs(days)} days`
                      : `In ${days} days`}{" "}
                  · {progress}% complete
                </small>
              </div>
              <ChevronRight size={14} />
            </Link>
          );
        })}
      </div>
    </section>
  );
}