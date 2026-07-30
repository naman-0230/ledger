import {
  AlertCircle,
  Cake,
  Clock3,
  DollarSign,
  Repeat,
  X,
} from "lucide-react";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { lsGet, lsSet, todayISO } from "../../lib/utils";

const DISMISSED_KEY = "daybook-urgent-banner-dismissed";

const KIND_ICONS = {
  subscription: Repeat,
  birthday: Cake,
  overdue: Clock3,
  iou: DollarSign,
  reminder: AlertCircle,
};

// Only surfaces urgent + soon notifications.
// Info-level ones stay in the bell dropdown, not here.
export default function UrgentBanner({ notifications, onNavigate }) {
  const today = todayISO();
  const [dismissedToday, setDismissedToday] = useState(false);

  useEffect(() => {
    const saved = lsGet(DISMISSED_KEY);
    setDismissedToday(saved === today);
  }, [today]);

  if (dismissedToday) return null;

  const urgent = notifications.filter(
    (n) => n.urgency === "urgent" || n.urgency === "soon",
  );

  if (urgent.length === 0) return null;

  function dismiss() {
    lsSet(DISMISSED_KEY, today);
    setDismissedToday(true);
  }

  return (
    <section className="urgent-banner">
      <div className="urgent-banner-head">
        <div>
          <span className="urgent-banner-badge">{urgent.length}</span>
          <strong>
            {urgent.length === 1
              ? "One thing needs attention"
              : `${urgent.length} things need attention`}
          </strong>
        </div>
        <button
          className="urgent-banner-dismiss"
          onClick={dismiss}
          aria-label="Dismiss for today"
          title="Dismiss for today"
        >
          <X size={14} />
        </button>
      </div>

      <div className="urgent-banner-list">
        {urgent.slice(0, 5).map((n) => {
          const Icon = KIND_ICONS[n.kind] ?? AlertCircle;
          const clickable = Boolean(n.itemId);
          const content = (
            <>
              <span className={`urgent-icon urgency-${n.urgency}`}>
                <Icon size={13} />
              </span>
              <span className="urgent-body">
                <strong>{n.title}</strong>
                <em>{n.subtitle}</em>
              </span>
            </>
          );

          return clickable ? (
            <Link
              key={n.id}
              to={`/item/${n.itemId}`}
              className={`urgent-row urgency-${n.urgency}`}
            >
              {content}
            </Link>
          ) : (
            <button
              key={n.id}
              className={`urgent-row urgency-${n.urgency}`}
              onClick={() => onNavigate?.(n.kind, n.itemId)}
            >
              {content}
            </button>
          );
        })}
        {urgent.length > 5 && (
          <div className="urgent-more">
            +{urgent.length - 5} more in the bell 🔔
          </div>
        )}
      </div>
    </section>
  );
}