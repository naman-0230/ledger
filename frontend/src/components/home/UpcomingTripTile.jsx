import {
  Briefcase,
  Calendar,
  ChevronRight,
  Compass,
  DollarSign,
  Heart,
  Home,
  MapPin,
  Plane,
  Sparkles,
  Trees,
  Waves,
  X,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ProgressBar from "../shared/ProgressBar";
import { dateDistance, displayDate, formatMoney, lsGet, lsSet } from "../../lib/utils";

const DISMISS_KEY = "daybook-trip-tile-dismissed";

const PURPOSE_ICON = {
  leisure: Waves,
  business: Briefcase,
  family: Home,
  adventure: Trees,
  spiritual: Sparkles,
  wedding: Heart,
  other: Compass,
};

const PURPOSE_COLOR = {
  leisure: "sky",
  business: "slate",
  family: "rose",
  adventure: "emerald",
  spiritual: "violet",
  wedding: "pink",
  other: "cyan",
};

function daysUntilStart(item) {
  const start = item.details?.startDate ?? item.dueDate;
  if (!start) return null;
  return dateDistance(start);
}

function tripSpent(tripId, allItems) {
  return allItems
    .filter(
      (i) =>
        i.section === "finance" &&
        i.type === "expense" &&
        !i.isArchived &&
        i.details?.tripId === tripId,
    )
    .reduce((s, e) => s + Number(e.amount ?? 0), 0);
}

function dismissalKey(itemId) {
  return `${itemId}-${new Date().getFullYear()}`;
}

function isDismissed(itemId) {
  const raw = lsGet(DISMISS_KEY);
  if (!raw) return false;
  try {
    const set = new Set(JSON.parse(raw));
    return set.has(dismissalKey(itemId));
  } catch {
    return false;
  }
}

function markDismissed(itemId) {
  const raw = lsGet(DISMISS_KEY);
  let set;
  try {
    set = raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    set = new Set();
  }
  set.add(dismissalKey(itemId));
  lsSet(DISMISS_KEY, JSON.stringify([...set]));
}

export default function UpcomingTripTile({ items, onView }) {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(false);

  const nearest = items
    .filter(
      (i) =>
        i.section === "travel" &&
        i.type === "trip" &&
        !i.isArchived &&
        i.status !== "finished" &&
        i.status !== "someday",
    )
    .map((t) => ({ item: t, days: daysUntilStart(t) }))
    .filter((x) => x.days !== null && x.days >= 0 && x.days <= 60)
    .filter((x) => !isDismissed(x.item.id))
    .sort((a, b) => a.days - b.days)[0];

  if (!nearest || dismissed) return null;

  const { item, days } = nearest;
  const d = item.details ?? {};
  const purpose = d.purpose;
  const tone = PURPOSE_COLOR[purpose] ?? "sky";
  const PurposeIcon = PURPOSE_ICON[purpose] ?? Plane;
  const location = [d.city, d.country].filter(Boolean).join(", ");
  const budget = Number(item.amount ?? 0);
  const spent = tripSpent(item.id, items);
  const pct = budget > 0 ? (spent / budget) * 100 : 0;

  function handleDismiss(e) {
    e.stopPropagation();
    e.preventDefault();
    markDismissed(item.id);
    setDismissed(true);
  }

  return (
    <section className="upcoming-trip-tile">
      <button
        className="upcoming-trip-dismiss"
        onClick={handleDismiss}
        aria-label="Dismiss until next year"
        title="Dismiss"
      >
        <X size={13} />
      </button>

      <button
        className="upcoming-trip-inner"
        onClick={() => navigate(`/item/${item.id}`)}
      >
        {d.coverImage ? (
          <div className="upcoming-trip-cover">
            <img src={d.coverImage} alt="" loading="lazy" />
          </div>
        ) : (
          <div className={`upcoming-trip-cover upcoming-trip-cover-fallback tone-${tone}-soft`}>
            <div className={`upcoming-trip-icon tone-${tone}-bg`}>
              <PurposeIcon size={22} />
            </div>
          </div>
        )}

        <div className="upcoming-trip-body">
          <div className="upcoming-trip-header">
            <span className="eyebrow">Coming up</span>
            <h3>{item.title}</h3>
            {location && (
              <div className="upcoming-trip-loc">
                <MapPin size={11} /> {location}
              </div>
            )}
          </div>

          <div className={`upcoming-trip-countdown ${days <= 14 ? "is-close" : ""}`}>
            <Calendar size={13} />
            <b>
              {days === 0
                ? "Today!"
                : days === 1
                  ? "Tomorrow"
                  : `In ${days} days`}
            </b>
            {(d.startDate ?? item.dueDate) && (
              <small>
                {displayDate(d.startDate ?? item.dueDate, {
                  month: "short",
                  day: "numeric",
                })}
                {d.endDate &&
                  ` → ${displayDate(d.endDate, { month: "short", day: "numeric" })}`}
              </small>
            )}
          </div>

          {budget > 0 && (
            <div className="upcoming-trip-budget">
              <div className="upcoming-trip-budget-head">
                <span>
                  <DollarSign size={11} />{" "}
                  {formatMoney(spent.toFixed(0), item.currency)} of{" "}
                  {formatMoney(budget, item.currency)}
                </span>
                <em className={pct > 100 ? "over" : ""}>{Math.round(pct)}%</em>
              </div>
              <ProgressBar
                value={Math.min(100, pct)}
                tone={pct > 100 ? "warm" : "acid"}
                size="thin"
              />
            </div>
          )}
        </div>

        <ChevronRight size={14} className="upcoming-trip-chev" />
      </button>
    </section>
  );
}