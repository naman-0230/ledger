import {
  AlertCircle,
  Cake,
  Clock3,
  DollarSign,
  Heart,
  Repeat,
  Star,
  X,
} from "lucide-react";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { lsGet, lsSet, todayISO } from "../../lib/utils";
import {
  dismiss as dismissNotification,
  isDismissed,
} from "../../lib/notificationDismissal";

const DISMISSED_KEY = "daybook-urgent-banner-dismissed";

const KIND_ICONS = {
  subscription: Repeat,
  birthday: Cake,
  overdue: Clock3,
  iou: DollarSign,
  reminder: AlertCircle,
};

// Special icons for people-specific titles (detect by emoji prefix from backend)
function iconForNotification(n) {
  if (n.title?.startsWith("🎂")) return Cake;
  if (n.title?.startsWith("💝")) return Heart;
  if (n.title?.startsWith("⭐")) return Star;
  return KIND_ICONS[n.kind] ?? AlertCircle;
}

export default function UrgentBanner({ notifications, onNavigate, onRefresh }) {
  const today = todayISO();
  const [dismissedToday, setDismissedToday] = useState(false);
  const [locallyDismissed, setLocallyDismissed] = useState(new Set());

  useEffect(() => {
    const saved = lsGet(DISMISSED_KEY);
    setDismissedToday(saved === today);
  }, [today]);

  if (dismissedToday) return null;

  const urgent = notifications
    .filter((n) => n.urgency === "urgent" || n.urgency === "soon")
    .filter((n) => !locallyDismissed.has(n.id))
    .filter((n) => !isDismissed(n));

  if (urgent.length === 0) return null;

  function dismissAll() {
    lsSet(DISMISSED_KEY, today);
    setDismissedToday(true);
  }

  function dismissOne(n, e) {
    e.stopPropagation();
    e.preventDefault();
    // Persist to localStorage (per-year for recurring items)
    dismissNotification(n);
    // Optimistic local hide
    setLocallyDismissed(new Set([...locallyDismissed, n.id]));
    // Trigger LifeHub re-fetch to sync
    onRefresh?.();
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
          onClick={dismissAll}
          aria-label="Dismiss all for today"
          title="Dismiss all for today"
        >
          <X size={14} />
        </button>
      </div>

      <div className="urgent-banner-list">
        {urgent.slice(0, 5).map((n) => {
          const Icon = iconForNotification(n);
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

          return (
            <div key={n.id} className={`urgent-row-wrap urgency-${n.urgency}`}>
              {clickable ? (
                <Link
                  to={`/item/${n.itemId}`}
                  className="urgent-row urgent-row-clickable"
                >
                  {content}
                </Link>
              ) : (
                <button
                  className="urgent-row urgent-row-clickable"
                  onClick={() => onNavigate?.(n.kind, n.itemId)}
                >
                  {content}
                </button>
              )}
              <button
                className="urgent-row-dismiss"
                onClick={(e) => dismissOne(n, e)}
                aria-label="Dismiss this notification"
                title={
                  n.year
                    ? "Dismiss until next year"
                    : "Dismiss this notification"
                }
              >
                <X size={11} />
              </button>
            </div>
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