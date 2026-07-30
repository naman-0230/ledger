import { ArrowRight, PauseCircle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { lsGet, lsSet } from "../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;
const DISMISSED_KEY = "daybook-someday-review-dismissed";

// Shows once per month if the user has 5+ someday items.
// "Time to revisit your Someday list?"
export default function SomedayReviewTile() {
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const saved = lsGet(DISMISSED_KEY);
    if (saved === monthKey) {
      setDismissed(true);
    }

    fetch(`${API_URL}/items?section=plan`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        const someday = (data.items ?? []).filter(
          (i) => i.type === "task" && i.status === "someday" && !i.isArchived,
        );
        setCount(someday.length);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  function dismiss() {
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    lsSet(DISMISSED_KEY, monthKey);
    setDismissed(true);
  }

  if (loading || dismissed) return null;
  // Only show if there's a meaningful backlog
  if (count < 5) return null;

  return (
    <section className="someday-review-tile">
      <button
        className="someday-review-dismiss"
        onClick={dismiss}
        aria-label="Not now"
      >
        <X size={12} />
      </button>

      <span className="someday-review-glyph">
        <PauseCircle size={16} />
      </span>

      <div className="someday-review-body">
        <strong>Your Someday list has {count} items</strong>
        <small>Take 5 minutes to revisit. Anything ready to become real?</small>
      </div>

      <Link to="/" className="someday-review-cta">
        Review <ArrowRight size={12} />
      </Link>
    </section>
  );
}