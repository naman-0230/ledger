Round 4 — Home tiles + Digest + Calendar + Notifications.

📋 Round 4 Summary
Modifying:

frontend/src/lib/digest.js — add computeTravelStats helper; wire into all 3 digests
frontend/src/components/home/WeeklyDigestTile.jsx — add travel stats + narrative
frontend/src/components/home/MonthlyDigestTile.jsx — same
frontend/src/components/home/YearlyDigestTile.jsx — enhance existing tripsCount with new stats
frontend/src/lib/growCalendar.js — add travel events (multi-day trip spans + doc expirations + itinerary items with dates)
frontend/src/components/calendar/CalendarShell.jsx — include travel items
frontend/src/components/calendar/DayView.jsx, WeekView.jsx, MonthView.jsx — render travel pills
frontend/src/components/views/HomeView.jsx — add new tile
backend/src/routes/notifications.js — add document expiration + upcoming trip notifications
Creating:

frontend/src/components/home/UpcomingTripTile.jsx — home tile for nearest upcoming trip
🛠 Powershell command — new files
PowerShell

New-Item -ItemType File -Force -Path `
  "frontend/src/components/home/UpcomingTripTile.jsx"
📄 File 1 — frontend/src/lib/digest.js (MODIFY)
Add this helper right after computeWishlistStats:

JavaScript

// ─── Travel stats helper (Travel Round 4) ─────────────

function computeTravelStats(items, inWindow, startDay, endDay) {
  const tripItems = items.filter(
    (i) => i.section === "travel" && i.type === "trip" && !i.isArchived,
  );

  // Trips planned in window (created)
  const planned = tripItems.filter((t) => inWindow(t.createdAt)).length;

  // Trips finished in window — trip's endDate falls in window OR status flipped to finished in window
  const finishedInWindow = tripItems.filter((t) => {
    if (t.status !== "finished") return false;
    const endDate = t.details?.endDate ?? t.details?.startDate ?? t.dueDate;
    const dateToCheck = endDate ?? t.updatedAt?.slice(0, 10);
    return dateToCheck && dateToCheck >= startDay && dateToCheck < endDay;
  });
  const finished = finishedInWindow.length;

  // Travel spending in window — trip expenses (finance items with details.tripId) in window
  const tripExpenses = items.filter(
    (i) =>
      i.section === "finance" &&
      i.type === "expense" &&
      i.details?.tripId &&
      !i.isArchived,
  );
  let spent = 0;
  let spentCurrency = "INR";
  for (const e of tripExpenses) {
    const dateToCheck = e.dueDate ?? e.createdAt?.slice(0, 10);
    if (dateToCheck && dateToCheck >= startDay && dateToCheck < endDay) {
      spent += Number(e.amount ?? 0);
      if (e.currency) spentCurrency = e.currency;
    }
  }

  // Countries visited (from finished trips in window)
  const countriesInWindow = new Set(
    finishedInWindow.map((t) => t.details?.country).filter(Boolean),
  );

  // Days abroad in window — sum of trip durations for finished trips in window
  let daysAbroad = 0;
  for (const t of finishedInWindow) {
    const start = t.details?.startDate;
    const end = t.details?.endDate;
    if (start && end) {
      const s = new Date(`${start}T00:00:00`).valueOf();
      const e = new Date(`${end}T00:00:00`).valueOf();
      daysAbroad += Math.max(1, Math.round((e - s) / 86_400_000) + 1);
    }
  }

  // Trip destinations for narrative
  const destinations = finishedInWindow.map((t) => t.title);

  // All-time snapshot for year digest
  const allFinished = tripItems.filter((t) => t.status === "finished");
  const allCountries = new Set(
    allFinished.map((t) => t.details?.country).filter(Boolean),
  );

  return {
    tripsPlanned: planned,
    tripsFinished: finished,
    travelSpent: spent,
    travelSpentCurrency: spentCurrency,
    travelCountries: countriesInWindow.size,
    travelDaysAbroad: daysAbroad,
    travelDestinations: destinations,
    travelAllTimeCountries: allCountries.size,
  };
}
In computeWeeklyDigest, after the wishlistStats line:

JavaScript

  const travelStats = computeTravelStats(items, inWindow, startDay, endDay);
And spread into the return:

JavaScript

    ...wishlistStats,
    ...travelStats,
  };
Do the same for computeMonthlyDigest and computeYearlyDigest.

In computeYearlyDigest specifically, remove or replace the old tripsCount computation. Find:

JavaScript

  const trips = items.filter(
    (i) => i.section === "travel" && i.type === "trip" && inWindow(i.createdAt),
  );
Leave it — but you may notice we're now computing more comprehensive stats via computeTravelStats. The old tripsCount: trips.length still works. Both can coexist.

📄 File 2 — frontend/src/components/home/WeeklyDigestTile.jsx (MODIFY)
Change 1: Add Plane to imports:

React

import { CheckCircle2, Film, GraduationCap, Heart, Plane, ShoppingBag, Sparkles, TrendingUp, Users, X } from "lucide-react";
Change 2: Update isMeaningful:

JavaScript

  const isMeaningful =
    digest.tasksCompleted > 0 ||
    digest.habitCheckins > 0 ||
    digest.itemsCreated > 0 ||
    digest.mediaFinished > 0 ||
    digest.practiceSessions > 0 ||
    digest.newVocab > 0 ||
    digest.cardsMastered > 0 ||
    digest.hobbySessions > 0 ||
    digest.peopleInteractions > 0 ||
    digest.peopleBirthdaysInWindow?.length > 0 ||
    digest.wishlistAdded > 0 ||
    digest.wishlistReceived > 0 ||
    digest.tripsPlanned > 0 ||
    digest.tripsFinished > 0;
Change 3: Add stat card after wishlist stat:

React

        {(digest.tripsPlanned > 0 || digest.tripsFinished > 0) && (
          <div className="digest-stat">
            <Plane size={15} />
            <div>
              <b>{digest.tripsFinished + digest.tripsPlanned}</b>
              <small>travel activity</small>
            </div>
          </div>
        )}
Change 4: Add narrative in digest-body after wishlist lines:

React

        {digest.tripsFinished > 0 && (
          <div className="digest-line">
            <span className="digest-icon">✈️</span>
            <p>
              Returned from <b>{digest.tripsFinished}</b> trip
              {digest.tripsFinished === 1 ? "" : "s"}
              {digest.travelDestinations.length > 0 && (
                <>
                  {": "}
                  <b>{digest.travelDestinations.join(", ")}</b>
                </>
              )}
              .
            </p>
          </div>
        )}

        {digest.tripsPlanned > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🗺️</span>
            <p>
              Started planning <b>{digest.tripsPlanned}</b> new trip
              {digest.tripsPlanned === 1 ? "" : "s"}.
            </p>
          </div>
        )}
📄 File 3 — frontend/src/components/home/MonthlyDigestTile.jsx (MODIFY)
Change 1: Add Plane to imports:

React

import { CheckCircle2, DollarSign, Film, GraduationCap, Heart, Plane, ShoppingBag, Sparkles, TrendingUp, Users, X } from "lucide-react";
Change 2: Update isMeaningful:

JavaScript

  const isMeaningful =
    digest.tasksCompleted > 0 ||
    digest.habitCheckins > 0 ||
    digest.itemsCreated > 0 ||
    digest.mediaFinished > 0 ||
    digest.practiceSessions > 0 ||
    digest.newVocab > 0 ||
    digest.hobbySessions > 0 ||
    digest.peopleInteractions > 0 ||
    digest.wishlistAdded > 0 ||
    digest.wishlistReceived > 0 ||
    digest.tripsFinished > 0 ||
    digest.tripsPlanned > 0;
Change 3: Add stat card after wishlist stat:

React

        {digest.tripsFinished > 0 && (
          <div className="digest-stat">
            <Plane size={15} />
            <div>
              <b>{digest.tripsFinished}</b>
              <small>trip{digest.tripsFinished === 1 ? "" : "s"}</small>
            </div>
          </div>
        )}
Change 4: Add narrative in digest-body after wishlist lines:

React

        {digest.tripsFinished > 0 && (
          <div className="digest-line">
            <span className="digest-icon">✈️</span>
            <p>
              Returned from <b>{digest.tripsFinished}</b> trip
              {digest.tripsFinished === 1 ? "" : "s"}
              {digest.travelDaysAbroad > 0 && (
                <>
                  {" — "}
                  <b>{digest.travelDaysAbroad}</b> day
                  {digest.travelDaysAbroad === 1 ? "" : "s"} away
                </>
              )}
              {digest.travelSpent > 0 && (
                <>
                  {", spent "}
                  <b>
                    {formatMoney(
                      digest.travelSpent.toFixed(2),
                      digest.travelSpentCurrency,
                    )}
                  </b>
                </>
              )}
              .
            </p>
          </div>
        )}

        {digest.tripsPlanned > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🗺️</span>
            <p>
              Started planning <b>{digest.tripsPlanned}</b> new trip
              {digest.tripsPlanned === 1 ? "" : "s"} this month.
            </p>
          </div>
        )}
📄 File 4 — frontend/src/components/home/YearlyDigestTile.jsx (MODIFY)
The existing YearlyDigestTile already has tripsCount. Enhance it with new stats.

Change 1: Update imports (Plane already imported I think):

React

import { CheckCircle2, DollarSign, Film, GraduationCap, Heart, Plane, ShoppingBag, Sparkles, TrendingUp, Users, X } from "lucide-react";
Change 2: Find the existing trips stat card:

React

        {digest.tripsCount > 0 && (
          <div className="digest-stat">
            <Plane size={15} />
            <div>
              <b>{digest.tripsCount}</b>
              <small>trip{digest.tripsCount === 1 ? "" : "s"}</small>
            </div>
          </div>
        )}
Replace with:

React

        {digest.tripsFinished > 0 && (
          <div className="digest-stat">
            <Plane size={15} />
            <div>
              <b>{digest.tripsFinished}</b>
              <small>trips completed</small>
            </div>
          </div>
        )}

        {digest.travelDaysAbroad > 0 && (
          <div className="digest-stat">
            <div>
              <b>{digest.travelDaysAbroad}</b>
              <small>days abroad</small>
            </div>
          </div>
        )}

        {digest.travelAllTimeCountries > 0 && (
          <div className="digest-stat">
            <div>
              <b>{digest.travelAllTimeCountries}</b>
              <small>countries visited (all-time)</small>
            </div>
          </div>
        )}
Change 3: Extend the body condition:

Find:

React

      {(digest.topHabits.length > 0 ||
        digest.mediaBreakdown?.length > 0 ||
        digest.practiceSessions > 0 ||
        digest.newVocab > 0 ||
        digest.hobbySessions > 0 ||
        digest.peopleInteractions > 0 ||
        digest.wishlistReceived > 0) && (
        <div className="digest-body">
Replace with:

React

      {(digest.topHabits.length > 0 ||
        digest.mediaBreakdown?.length > 0 ||
        digest.practiceSessions > 0 ||
        digest.newVocab > 0 ||
        digest.hobbySessions > 0 ||
        digest.peopleInteractions > 0 ||
        digest.wishlistReceived > 0 ||
        digest.tripsFinished > 0) && (
        <div className="digest-body">
Change 4: Add narrative inside body block, after wishlist line:

React

          {digest.tripsFinished > 0 && (
            <div className="digest-line">
              <span className="digest-icon">✈️</span>
              <p>
                Completed <b>{digest.tripsFinished}</b> trip
                {digest.tripsFinished === 1 ? "" : "s"} across{" "}
                <b>{digest.travelCountries}</b> countr
                {digest.travelCountries === 1 ? "y" : "ies"}
                {digest.travelDaysAbroad > 0 && (
                  <>
                    {" — "}
                    <b>{digest.travelDaysAbroad}</b> days abroad
                  </>
                )}
                {digest.travelSpent > 0 && (
                  <>
                    {", "}
                    <b>
                      {formatMoney(
                        digest.travelSpent.toFixed(2),
                        digest.travelSpentCurrency,
                      )}
                    </b>{" "}
                    spent
                  </>
                )}
                .
              </p>
            </div>
          )}
📄 File 5 — frontend/src/lib/growCalendar.js (MODIFY — add travel events)
In the main loop of getGrowCalendarEvents, after the WISHLIST SECTION block, add:

JavaScript

    // ─── TRAVEL SECTION ─────────────
    if (item.section === "travel") {
      const todayMs = new Date(`${todayIso}T00:00:00`).valueOf();

      // Trip: emit multi-day span (or single-day if no end)
      if (item.type === "trip") {
        const startDate = item.details?.startDate ?? item.dueDate;
        const endDate = item.details?.endDate ?? startDate;
        if (!startDate) continue;

        const startMs = new Date(`${startDate}T00:00:00`).valueOf();
        const endMs = new Date(`${endDate}T00:00:00`).valueOf();

        // Skip if entire trip is in past OR beyond horizon
        if (endMs < todayMs) continue;
        if (startMs > horizonMs) continue;

        // Emit an event for each day of the trip within horizon
        for (let ms = Math.max(startMs, todayMs); ms <= Math.min(endMs, horizonMs); ms += 86_400_000) {
          const dayIso = new Date(ms).toISOString().slice(0, 10);
          const isStart = dayIso === startDate;
          const isEnd = dayIso === endDate;
          const isSingleDay = startDate === endDate;

          let subtitle;
          if (isSingleDay) subtitle = "Trip";
          else if (isStart) subtitle = "Trip starts";
          else if (isEnd) subtitle = "Trip ends";
          else subtitle = "Trip day";

          results.push({
            id: `travel-trip-${item.id}-${dayIso}`,
            itemId: item.id,
            title: `✈️ ${item.title}`,
            type: "travel-trip",
            subtitle,
            date: dayIso,
            source: "travel",
            url: null,
          });
        }
        continue;
      }

      // Documents with expiration dates
      if (item.type === "document") {
        const expDate = item.details?.expirationDate;
        if (!expDate) continue;
        const expMs = new Date(`${expDate}T00:00:00`).valueOf();
        if (expMs < todayMs) continue;
        if (expMs > horizonMs) continue;

        results.push({
          id: `travel-doc-${item.id}`,
          itemId: item.id,
          title: `📄 ${item.title} expires`,
          type: "travel-doc-expiration",
          subtitle: item.details?.docType ?? "Travel document",
          date: expDate,
          source: "travel",
          url: null,
        });
        continue;
      }

      // Itinerary items with dates
      if (item.type === "itinerary") {
        const itinDate = item.details?.date;
        if (!itinDate) continue;
        const itinMs = new Date(`${itinDate}T00:00:00`).valueOf();
        if (itinMs < todayMs) continue;
        if (itinMs > horizonMs) continue;

        const time = item.details?.time;
        const subtitle = time
          ? `${time}${item.details?.location ? ` · ${item.details.location}` : ""}`
          : item.details?.location ?? "Itinerary item";

        results.push({
          id: `travel-itin-${item.id}`,
          itemId: item.id,
          title: `📍 ${item.title}`,
          type: "travel-itinerary",
          subtitle,
          date: itinDate,
          source: "travel",
          url: null,
        });
      }
    }
📄 File 6 — frontend/src/components/calendar/CalendarShell.jsx (MODIFY)
Change 1: Add travel fetch. Find:

JavaScript

      let wishlistItems = [];
      try {
        const wishRes = await fetch(`${API_URL}/items?section=wishlist`, { cache: "no-store" });
        const wishData = await wishRes.json();
        wishlistItems = (wishData.items ?? []).filter((i) => !i.isArchived);
      } catch {
        console.warn("Could not load wishlist items for calendar.");
      }
Add BELOW:

JavaScript

      let travelItems = [];
      try {
        const travelRes = await fetch(`${API_URL}/items?section=travel`, { cache: "no-store" });
        const travelData = await travelRes.json();
        travelItems = (travelData.items ?? []).filter((i) => !i.isArchived);
      } catch {
        console.warn("Could not load travel items for calendar.");
      }
Update setItems to include:

JavaScript

      setItems([
        ...(planData.items ?? []),
        ...financeItems,
        ...mediaItems,
        ...growItems,
        ...hobbyItems,
        ...peopleItems,
        ...wishlistItems,
        ...travelItems,
      ]);
Change 2: Update the useMemo. Find:

React

  const learningAndPeopleItems = useMemo(
    () =>
      items.filter(
        (i) =>
          !i.isArchived &&
          (i.section === "grow" ||
            i.section === "hobbies" ||
            i.section === "people" ||
            i.section === "wishlist"),
      ),
    [items],
  );
Replace with:

React

  const learningAndPeopleItems = useMemo(
    () =>
      items.filter(
        (i) =>
          !i.isArchived &&
          (i.section === "grow" ||
            i.section === "hobbies" ||
            i.section === "people" ||
            i.section === "wishlist" ||
            i.section === "travel"),
      ),
    [items],
  );
📄 File 7 — Calendar view files (MODIFY — render travel pills)
File 7a — frontend/src/components/calendar/DayView.jsx

In MediaReleasePill, add a travel branch. Find:

React

  if (release.source === "wishlist") {
    ...
  }
Add BELOW (before the media default branch):

React

  if (release.source === "travel") {
    const iconMap = {
      "travel-trip": "✈️",
      "travel-doc-expiration": "📄",
      "travel-itinerary": "📍",
    };
    const icon = iconMap[release.type] ?? "🧳";
    const titleClean = release.title.replace(/^[✈️📄📍🧳]\s*/, "");
    const className =
      release.type === "travel-doc-expiration"
        ? "cal-travel-pill cal-travel-doc"
        : release.type === "travel-itinerary"
          ? "cal-travel-pill cal-travel-itin"
          : "cal-travel-pill cal-travel-trip";

    return (
      <button
        className={className}
        onClick={(e) => {
          e.stopPropagation();
          if (release.itemId) navigate(`/item/${release.itemId}`);
        }}
        title={release.subtitle}
      >
        <span className="cal-travel-icon">{icon}</span>
        <span className="cal-travel-title">{titleClean}</span>
        {release.subtitle && (
          <span className="cal-travel-subtitle">{release.subtitle}</span>
        )}
      </button>
    );
  }
File 7b — frontend/src/components/calendar/WeekView.jsx

In the release map inside all-day strip, add BEFORE the media default:

React

                      // Travel events
                      if (release.source === "travel") {
                        const iconMap = {
                          "travel-trip": "✈️",
                          "travel-doc-expiration": "📄",
                          "travel-itinerary": "📍",
                        };
                        const icon = iconMap[release.type] ?? "🧳";
                        const titleClean = release.title.replace(/^[✈️📄📍🧳]\s*/, "");
                        const inlineClass =
                          release.type === "travel-doc-expiration"
                            ? "cal-travel-doc-inline"
                            : release.type === "travel-itinerary"
                              ? "cal-travel-itin-inline"
                              : "cal-travel-trip-inline";

                        return (
                          <div
                            key={release.id}
                            className={`cal-allday-pill ${inlineClass}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (release.itemId) navigate(`/item/${release.itemId}`);
                            }}
                            title={release.subtitle}
                          >
                            <span className="cal-media-release-icon">{icon}</span>
                            {titleClean}
                          </div>
                        );
                      }
File 7c — frontend/src/components/calendar/MonthView.jsx

In the release preview render block, add BEFORE the media default:

React

                  } else if (release.source === "travel") {
                    if (release.type === "travel-doc-expiration") {
                      className = "cal-month-event cal-month-travel-doc";
                    } else if (release.type === "travel-itinerary") {
                      className = "cal-month-event cal-month-travel-itin";
                    } else {
                      className = "cal-month-event cal-month-travel-trip";
                    }
                    prefix = "";
                    title = release.title;
                  }
📄 File 8 — frontend/src/components/home/UpcomingTripTile.jsx (NEW)
React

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

// Sum trip spending from linked expenses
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

  // Find the nearest upcoming trip within 60 days that isn't dismissed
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
📄 File 9 — frontend/src/components/views/HomeView.jsx (MODIFY — add tile)
Change 1: Add import (near other home tile imports):

React

import UpcomingTripTile from "../home/UpcomingTripTile";
Change 2: Add the tile above the birthday nudge tile. Find:

React

      {/* Upcoming birthday nudge — appears above weekly digest when within 7 days */}
      <UpcomingBirthdaysTile items={items} onView={onView} />
Replace with:

React

      {/* Upcoming trip nudge — appears above birthday tile when trip within 60 days */}
      <UpcomingTripTile items={items} onView={onView} />

      {/* Upcoming birthday nudge — appears above weekly digest when within 7 days */}
      <UpcomingBirthdaysTile items={items} onView={onView} />
📄 File 10 — backend/src/routes/notifications.js (MODIFY)
Change 1: Add document expiration notifications. Inside the main for (const item of items) loop, after the person block, add:

JavaScript

      // ─── Travel document expirations ≤90 days ───
      if (item.section === "travel" && item.type === "document") {
        const expDate = item.details?.expirationDate;
        if (expDate) {
          const days = dateDistance(expDate);
          if (days !== null && days >= 0 && days <= 90) {
            notifications.push({
              id: `travel-doc-${item.id}`,
              kind: "reminder",
              title: `📄 ${item.title} expiring`,
              subtitle:
                days === 0
                  ? "⚠️ Expires today"
                  : days === 1
                    ? "⚠️ 