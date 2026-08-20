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

function iconForNotification(n) {
  if (n.title?.startsWith("🎂")) return Cake;
  if (n.title?.startsWith("💝")) return Heart;
  if (n.title?.startsWith("⭐")) return Star;
  return KIND_ICONS[n.kind] ?? AlertCircle;
}

/** Prefer higher urgency; stable otherwise. */
const URGENCY_RANK = { urgent: 0, soon: 1 };

/**
 * 1) Dedupe by itemId (same item → one row)
 * 2) Cluster identical titles for trip-like kinds so outbound/return
 *    don't render as two identical rows
 */
function dedupeUrgent(list) {
  const byItem = new Map();
  for (const n of list) {
    const key = n.itemId != null ? `id:${n.itemId}` : `nid:${n.id}`;
    const prev = byItem.get(key);
    if (!prev) {
      byItem.set(key, n);
      continue;
    }
    const pr = URGENCY_RANK[prev.urgency] ?? 9;
    const nr = URGENCY_RANK[n.urgency] ?? 9;
    if (nr < pr) byItem.set(key, n);
  }

  const itemDeduped = [...byItem.values()];

  // Merge same-title trip/travel notifications (outbound + return)
  const byTitle = new Map();
  for (const n of itemDeduped) {
    const isTrip =
      n.kind === "trip" ||
      n.kind === "travel" ||
      /trip starts/i.test(n.subtitle ?? "");
    const tKey = isTrip ? `trip:${(n.title || "").trim().toLowerCase()}` : `solo:${n.id}`;
    const prev = byTitle.get(tKey);
    if (!prev) {
      byTitle.set(tKey, { ...n, _merged: 1 });
      continue;
    }
    prev._merged = (prev._merged ?? 1) + 1;
    // Prefer more urgent
    if ((URGENCY_RANK[n.urgency] ?? 9) < (URGENCY_RANK[prev.urgency] ?? 9)) {
      prev.urgency = n.urgency;
    }
    if (prev._merged === 2) {
      prev.subtitle = "Round trip · outbound & return · " + (prev.subtitle || "").replace(/^Trip\s+/i, "");
    }
  }
  return [...byTitle.values()];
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

  const urgent = dedupeUrgent(
    notifications
      .filter((n) => n.urgency === "urgent" || n.urgency === "soon")
      .filter((n) => !locallyDismissed.has(n.id))
      .filter((n) => !isDismissed(n)),
  );

  if (urgent.length === 0) return null;

  function dismissAll() {
    lsSet(DISMISSED_KEY, today);
    setDismissedToday(true);
  }

  function dismissOne(n, e) {
    e.stopPropagation();
    e.preventDefault();
    dismissNotification(n);
    setLocallyDismissed(new Set([...locallyDismissed, n.id]));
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