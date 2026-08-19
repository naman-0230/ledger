import { AlertCircle, ChevronRight, Clock, ShoppingBag, Sparkles } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSetting } from "../../hooks/useSettings";
import { daysSinceDate, lsGet, lsSet, todayISO } from "../../lib/utils";

const DISMISS_KEY = "daybook-wishlist-nudge-dismissed";

// Default fallbacks if settings are unavailable
const SITTING_THRESHOLD = 30;
const EXPIRATION_WARN_DAYS = 30;

function loadDismissed() {
  try {
    const raw = lsGet(DISMISS_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissed(set) {
  lsSet(DISMISS_KEY, JSON.stringify([...set]));
}

export default function WishlistNudgesTile({ items, onView }) {
  const navigate = useNavigate();
  const sittingThreshold = useSetting("wishlist_impulse_days", 30);
  const expirationWarnDays = useSetting("wishlist_expiry_warn_days", 30);
  const revisitEnabled = useSetting("notif_wishlist_revisit", true);
  const [dismissed, setDismissed] = useState(() => loadDismissed());

  const today = todayISO();

  // Categorize wishlist items into nudge buckets
  const nudges = [];

  for (const item of items) {
    if (item.section !== "wishlist" || item.isArchived) continue;
    if (dismissed.has(String(item.id))) continue;
    const d = item.details ?? {};

    // Revisit ready — only if setting enabled
    if (
      item.status === "want to" &&
      d.revisitDate &&
      d.revisitDate <= today &&
      revisitEnabled
    ) {
      nudges.push({
        item,
        type: "revisit",
        priority: 1, // highest
        icon: "🔔",
        message: "Ready to revisit",
        subtext: "Time to decide: buy or drop?",
      });
      continue;
    }

    // Skincare expiring soon
    if (item.type === "skincare" && d.expirationDate) {
      const days = daysSinceDate(d.expirationDate);
      if (days !== null && days > -expirationWarnDays && days <= 0) {
        nudges.push({
          item,
          type: "expiring",
          priority: 2,
          icon: "⏰",
          message: `Expires in ${Math.abs(days)}d`,
          subtext: d.brand ? `${d.brand} · ${d.category ?? "product"}` : "expiring soon",
        });
        continue;
      }
      if (days !== null && days > 0) {
        nudges.push({
          item,
          type: "expired",
          priority: 0, // highest — already expired
          icon: "⚠️",
          message: `Expired ${days}d ago`,
          subtext: d.brand ?? "product",
        });
        continue;
      }
    }

    // Sitting long (want-to items older than threshold, no revisitDate set)
    if (item.status === "want to" && !d.revisitDate) {
      const days = daysSinceDate(item.createdAt?.slice(0, 10));
      if (days !== null && days >= sittingThreshold) {
        nudges.push({
          item,
          type: "sitting",
          priority: 3,
          icon: "🕰️",
          message: `Saved ${days}d ago`,
          subtext: "Still want it? Or ready to drop?",
        });
      }
    }
  }

  // Sort by priority, then take top 3
  const topNudges = nudges
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 3);

  if (topNudges.length === 0) return null;

  function dismissNudge(itemId, e) {
    e.stopPropagation();
    e.preventDefault();
    const next = new Set(dismissed);
    next.add(String(itemId));
    setDismissed(next);
    saveDismissed(next);
  }

  return (
    <section className="wish-nudges-tile card-shell">
      <div className="panel-head compact">
        <div>
          <span className="eyebrow">On your list</span>
          <h2>
            <ShoppingBag size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Wishlist needs attention
          </h2>
        </div>
        {onView && (
          <button
            className="wish-nudges-see-all"
            onClick={() => onView("wishlist")}
            aria-label="Open Wishlist"
          >
            See all <ChevronRight size={13} />
          </button>
        )}
      </div>

      <div className="wish-nudges-list">
        {topNudges.map(({ item, type, icon, message, subtext }) => {
          const d = item.details ?? {};
          const image =
            (Array.isArray(d.imageUrls) && d.imageUrls[0]) || d.imageUrl;

          return (
            <div
              key={item.id}
              className={`wish-nudge-row wish-nudge-${type}`}
            >
              <button
                className="wish-nudge-inner"
                onClick={() => navigate(`/item/${item.id}`)}
              >
                {image ? (
                  <img
                    src={image}
                    alt=""
                    className="wish-nudge-thumb"
                    loading="lazy"
                  />
                ) : (
                  <div className="wish-nudge-icon">{icon}</div>
                )}
                <div className="wish-nudge-body">
                  <strong>{item.title}</strong>
                  <div className="wish-nudge-meta">
                    <span className="wish-nudge-message">{message}</span>
                    <em>{subtext}</em>
                  </div>
                </div>
              </button>
              <button
                className="wish-nudge-dismiss"
                onClick={(e) => dismissNudge(item.id, e)}
                aria-label="Dismiss this nudge"
                title="Dismiss"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}