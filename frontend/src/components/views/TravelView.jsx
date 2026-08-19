import {
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronRight,
  Compass,
  DollarSign,
  Edit3,
  FileText,
  Filter,
  Globe,
  Grid3X3,
  Heart,
  Home,
  Info,
  List,
  Luggage,
  MapPin,
  Package,
  Pin,
  Plane,
  Plus,
  Search,
  Sparkles,
  Star,
  Trees,
  Users,
  Waves,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSetting } from "../../hooks/useSettings";
import AddButton from "../shared/AddButton";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";
import ProgressBar from "../shared/ProgressBar";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";
import { dateDistance, displayDate, formatMoney, tripSpent } from "../../lib/utils";

// ─── Config ─────────────────────────

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "planning", label: "Planning", icon: Plane },
  { key: "booked", label: "Booked", icon: Calendar },
  { key: "someday", label: "Someday", icon: Sparkles },
  { key: "finished", label: "Been there", icon: Star },
];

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

const SORT_OPTIONS = [
  { value: "upcoming", label: "Upcoming first" },
  { value: "recent", label: "Recently updated" },
  { value: "longest", label: "Longest trips" },
  { value: "spent", label: "Most spent" },
  { value: "rating", label: "Highest rated (past)" },
  { value: "alpha", label: "Name A → Z" },
];

// ─── Helpers ─────────────────────────

function getStartDate(item) {
  return item.details?.startDate ?? item.dueDate;
}

function getEndDate(item) {
  return item.details?.endDate;
}

function daysUntilStart(item) {
  const start = getStartDate(item);
  if (!start) return null;
  return dateDistance(start);
}

function isUpcoming(item, withinDays = 90) {
  const days = daysUntilStart(item);
  return days !== null && days >= 0 && days <= withinDays;
}

function tripDurationDays(item) {
  const start = getStartDate(item);
  const end = getEndDate(item);
  if (!start || !end) return null;
  const s = new Date(`${start}T00:00:00`).valueOf();
  const e = new Date(`${end}T00:00:00`).valueOf();
  return Math.max(1, Math.round((e - s) / 86_400_000) + 1);
}

function getYear(item) {
  const start = getStartDate(item);
  if (!start) return null;
  return start.slice(0, 4);
}

function getPlacesProgress(item) {
  const places = item.details?.placesToVisit ?? [];
  if (places.length === 0) return null;
  const visited = places.filter((p) => p.visited).length;
  return { visited, total: places.length };
}

function countLinkedItems(trip, allItems, type) {
  return allItems.filter(
    (i) =>
      i.section === "travel" &&
      i.type === type &&
      !i.isArchived &&
      i.details?.tripId === trip.id,
  ).length;
}

// ─── Component ─────────────────────────

export default function TravelView({
  items,
  allItems,
  onAdd,
  onAddTripExpense,
  onEdit,
  onPatch,
  onArchive,
}) {
  const navigate = useNavigate();
  const planningNudgeEnabled = useSetting("notif_travel_planning", true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("upcoming");
  const [viewMode, setViewMode] = useState("grid");

  const activeItems = items.filter((i) => !i.isArchived);
  const trips = activeItems.filter((i) => i.type === "trip");

  // ─── Status filter ─────────────────────
  const statusFiltered = useMemo(() => {
    if (statusFilter === "all") return trips;
    return trips.filter((t) => t.status === statusFilter);
  }, [trips, statusFilter]);

  // ─── Search ─────────────────────
  const searched = useMemo(() => {
    if (!search.trim()) return statusFiltered;
    const q = search.trim().toLowerCase();
    return statusFiltered.filter((t) => {
      if (t.title.toLowerCase().includes(q)) return true;
      if ((t.note ?? "").toLowerCase().includes(q)) return true;
      if ((t.tags ?? []).some((tag) => tag.toLowerCase().includes(q))) return true;
      const d = t.details ?? {};
      if ((d.country ?? "").toLowerCase().includes(q)) return true;
      if ((d.city ?? "").toLowerCase().includes(q)) return true;
      if ((d.purpose ?? "").toLowerCase().includes(q)) return true;
      if ((d.tripType ?? "").toLowerCase().includes(q)) return true;
      return false;
    });
  }, [statusFiltered, search]);

  // ─── Sort ─────────────────────
  const sorted = useMemo(() => {
    const copy = [...searched];
    switch (sort) {
      case "upcoming":
        copy.sort((a, b) => {
          const ad = daysUntilStart(a);
          const bd = daysUntilStart(b);
          // Future dates first (positive), sorted ascending
          if (ad !== null && bd !== null) {
            if (ad >= 0 && bd < 0) return -1;
            if (bd >= 0 && ad < 0) return 1;
            return ad - bd;
          }
          if (ad !== null) return -1;
          if (bd !== null) return 1;
          return 0;
        });
        break;
      case "recent":
        copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        break;
      case "longest":
        copy.sort((a, b) => (tripDurationDays(b) ?? 0) - (tripDurationDays(a) ?? 0));
        break;
      case "spent":
        copy.sort(
          (a, b) => tripSpent(b.id, allItems) - tripSpent(a.id, allItems),
        );
        break;
      case "rating":
        copy.sort(
          (a, b) => Number(b.details?.rating ?? 0) - Number(a.details?.rating ?? 0),
        );
        break;
      case "alpha":
        copy.sort((a, b) => a.title.localeCompare(b.title));
        break;
    }
    return copy;
  }, [searched, sort, allItems]);

  // ─── Grouping when no filter ─────────────────────
  const grouped = useMemo(() => {
    if (statusFilter !== "all") return null;

    const upcoming = [];
    const planning = [];
    const someday = [];
    const past = new Map(); // year → trips

    for (const t of sorted) {
      if (t.status === "finished") {
        const year = getYear(t) ?? "Undated";
        if (!past.has(year)) past.set(year, []);
        past.get(year).push(t);
        continue;
      }
      // Upcoming = booked + start within 90 days
      if (t.status === "booked" && isUpcoming(t, 90)) {
        upcoming.push(t);
        continue;
      }
      if (t.status === "planning") planning.push(t);
      else if (t.status === "someday") someday.push(t);
      else if (t.status === "booked") upcoming.push(t); // booked but far off — still under upcoming
    }

    // Sort past by year descending
    const pastSorted = new Map(
      [...past.entries()].sort((a, b) => b[0].localeCompare(a[0])),
    );

    return { upcoming, planning, someday, past: pastSorted };
  }, [sorted, statusFilter]);

  // ─── Planning nudges (booked trips missing key items) ─────────────────────
  const planningNudges = useMemo(() => {
    return trips
      .filter((t) => {
        if (t.status !== "booked") return false;
        const days = daysUntilStart(t);
        if (days === null || days < 0 || days > 30) return false;
        // Missing anything?
        const hasPacking = countLinkedItems(t, allItems, "packing") > 0;
        const hasDocs = countLinkedItems(t, allItems, "document") > 0;
        return !hasPacking || !hasDocs;
      })
      .slice(0, 3);
  }, [trips, allItems]);

  // ─── Stats ─────────────────────
  const stats = useMemo(() => {
    const thisYear = String(new Date().getFullYear());
    const finished = trips.filter((t) => t.status === "finished");
    const thisYearTrips = finished.filter((t) => getYear(t) === thisYear);
    const countries = new Set(
      finished.map((t) => t.details?.country).filter(Boolean),
    );

    let totalDays = 0;
    let totalSpent = 0;
    let spentCurrency = "INR";
    for (const t of finished) {
      const days = tripDurationDays(t);
      if (days) totalDays += days;
      const s = tripSpent(t.id, allItems);
      totalSpent += s;
      if (t.currency) spentCurrency = t.currency;
    }

    return {
      total: trips.length,
      upcoming: trips.filter((t) => isUpcoming(t, 90) && t.status !== "finished").length,
      thisYear: thisYearTrips.length,
      countries: countries.size,
      totalDays,
      totalSpent,
      spentCurrency,
    };
  }, [trips, allItems]);

  return (
    <>
      <SectionIntro
        eyebrow="Somewhere else"
        title="Keep a window open to the world."
        section="travel"
        onAdd={() => onAdd("trip")}
        actionLabel="Plan a trip"
      />

      {/* ─── Stats bar ─── */}
      <div className="travel-stats">
        <div className="travel-stat">
          <b>{stats.total}</b>
          <small>total trips</small>
        </div>
        {stats.upcoming > 0 && (
          <div className="travel-stat travel-stat-upcoming">
            <b>{stats.upcoming}</b>
            <small>upcoming (90d)</small>
          </div>
        )}
        {stats.thisYear > 0 && (
          <div className="travel-stat travel-stat-good">
            <b>{stats.thisYear}</b>
            <small>trips this year</small>
          </div>
        )}
        {stats.countries > 0 && (
          <div className="travel-stat">
            <b>{stats.countries}</b>
            <small>countries visited</small>
          </div>
        )}
        {stats.totalDays > 0 && (
          <div className="travel-stat">
            <b>{stats.totalDays}</b>
            <small>days abroad (all-time)</small>
          </div>
        )}
        {stats.totalSpent > 0 && (
          <div className="travel-stat travel-stat-money">
            <b>{formatMoney(stats.totalSpent, stats.spentCurrency)}</b>
            <small>total spent</small>
          </div>
        )}
      </div>

      {/* ─── Planning nudges ─── */}
      {planningNudgeEnabled && planningNudges.length > 0 && (
        <div className="travel-nudges">
          <div className="travel-nudges-head">
            <Info size={13} />
            <span className="eyebrow">Trip prep needed</span>
          </div>
          <div className="travel-nudges-list">
            {planningNudges.map((t) => {
              const days = daysUntilStart(t);
              const hasPacking = countLinkedItems(t, allItems, "packing") > 0;
              const hasDocs = countLinkedItems(t, allItems, "document") > 0;
              const missing = [];
              if (!hasPacking) missing.push("packing list");
              if (!hasDocs) missing.push("documents");
              return (
                <button
                  key={t.id}
                  className="travel-nudge-chip"
                  onClick={() => navigate(`/item/${t.id}`)}
                >
                  <strong>{t.title}</strong>
                  <small>
                    in {days}d · missing {missing.join(" + ")}
                  </small>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── Status tabs ─── */}
      <div className="travel-status-tabs">
        {STATUS_TABS.map((tab) => {
          const count =
            tab.key === "all"
              ? trips.length
              : trips.filter((t) => t.status === tab.key).length;
          if (tab.key !== "all" && count === 0) return null;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              className={`travel-status-tab ${statusFilter === tab.key ? "is-active" : ""}`}
              onClick={() => setStatusFilter(tab.key)}
            >
              {Icon && <Icon size={12} />}
              {tab.label}
              {count > 0 && <em>{count}</em>}
            </button>
          );
        })}
      </div>

      {/* ─── Toolbar ─── */}
      <div className="travel-toolbar">
        <div className="travel-search-bar">
          <Search size={13} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search destination, country, purpose…"
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear">
              <X size={12} />
            </button>
          )}
        </div>

        <div className="travel-toolbar-controls">
          <div style={{ minWidth: 180 }}>
            <Dropdown
              options={SORT_OPTIONS}
              value={sort}
              onChange={setSort}
              size="sm"
            />
          </div>
          <div className="travel-view-toggle">
            <button
              className={viewMode === "grid" ? "is-active" : ""}
              onClick={() => setViewMode("grid")}
              title="Grid view"
            >
              <Grid3X3 size={14} />
            </button>
            <button
              className={viewMode === "list" ? "is-active" : ""}
              onClick={() => setViewMode("list")}
              title="List view"
            >
              <List size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ─── Content ─── */}
      {sorted.length === 0 ? (
        <EmptyState
          title={search ? "No matching trips." : "Where to next?"}
          copy={
            search
              ? "Try different search terms."
              : "Save a destination, a date, and every useful detail when it starts becoming real."
          }
          section="travel"
          onAdd={() => onAdd("trip")}
        />
      ) : grouped ? (
        <div className="travel-sections">
          {grouped.upcoming.length > 0 && (
            <TripSection
              label="🎯 Upcoming"
              count={grouped.upcoming.length}
              items={grouped.upcoming}
              viewMode={viewMode}
              allItems={allItems}
              onEdit={onEdit}
              onPatch={onPatch}
              onAddTripExpense={onAddTripExpense}
              navigate={navigate}
              tone="upcoming"
            />
          )}
          {grouped.planning.length > 0 && (
            <TripSection
              label="📋 Planning"
              count={grouped.planning.length}
              items={grouped.planning}
              viewMode={viewMode}
              allItems={allItems}
              onEdit={onEdit}
              onPatch={onPatch}
              onAddTripExpense={onAddTripExpense}
              navigate={navigate}
            />
          )}
          {grouped.someday.length > 0 && (
            <TripSection
              label="💭 Someday"
              count={grouped.someday.length}
              items={grouped.someday}
              viewMode={viewMode}
              allItems={allItems}
              onEdit={onEdit}
              onPatch={onPatch}
              onAddTripExpense={onAddTripExpense}
              navigate={navigate}
            />
          )}
          {Array.from(grouped.past.entries()).map(([year, list]) => (
            <TripSection
              key={year}
              label={`✅ Been there · ${year}`}
              count={list.length}
              items={list}
              viewMode={viewMode}
              allItems={allItems}
              onEdit={onEdit}
              onPatch={onPatch}
              onAddTripExpense={onAddTripExpense}
              navigate={navigate}
            />
          ))}
        </div>
      ) : (
        <div className="travel-sections">
          <TripSection
            label={`${sorted.length} results`}
            count={sorted.length}
            items={sorted}
            viewMode={viewMode}
            allItems={allItems}
            onEdit={onEdit}
            onPatch={onPatch}
            onAddTripExpense={onAddTripExpense}
            navigate={navigate}
          />
        </div>
      )}

      {/* ─── Unlinked packing / docs / itinerary (fallback) ─── */}
      {(() => {
        const unlinkedPacking = activeItems.filter(
          (i) => i.type === "packing" && !i.details?.tripId,
        );
        const unlinkedDocs = activeItems.filter(
          (i) => i.type === "document" && !i.details?.tripId,
        );
        const unlinkedItin = activeItems.filter(
          (i) => i.type === "itinerary" && !i.details?.tripId,
        );
        const totalUnlinked =
          unlinkedPacking.length + unlinkedDocs.length + unlinkedItin.length;

        if (totalUnlinked === 0) return null;

        return (
          <section className="travel-unlinked">
            <div className="travel-unlinked-head">
              <div>
                <span className="eyebrow">General / unlinked</span>
                <h3>Not tied to a specific trip</h3>
                <small>Consider linking these to a trip when you edit them.</small>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button className="mini-cta" onClick={() => onAdd("packing")}>
                  <Plus size={12} /> Pack
                </button>
                <button className="mini-cta" onClick={() => onAdd("document")}>
                  <Plus size={12} /> Doc
                </button>
                <button className="mini-cta" onClick={() => onAdd("itinerary")}>
                  <Plus size={12} /> Itinerary
                </button>
              </div>
            </div>

            <div className="travel-unlinked-grid">
              {unlinkedPacking.length > 0 && (
                <div className="travel-unlinked-block">
                  <h4>
                    <Luggage size={12} /> Packing ({unlinkedPacking.length})
                  </h4>
                  <ul>
                    {unlinkedPacking.slice(0, 5).map((i) => (
                      <li key={i.id} onClick={() => navigate(`/item/${i.id}`)}>
                        {i.title}
                      </li>
                    ))}
                    {unlinkedPacking.length > 5 && (
                      <li className="more">+{unlinkedPacking.length - 5} more</li>
                    )}
                  </ul>
                </div>
              )}
              {unlinkedDocs.length > 0 && (
                <div className="travel-unlinked-block">
                  <h4>
                    <FileText size={12} /> Documents ({unlinkedDocs.length})
                  </h4>
                  <ul>
                    {unlinkedDocs.slice(0, 5).map((i) => (
                      <li key={i.id} onClick={() => navigate(`/item/${i.id}`)}>
                        {i.title}
                      </li>
                    ))}
                    {unlinkedDocs.length > 5 && (
                      <li className="more">+{unlinkedDocs.length - 5} more</li>
                    )}
                  </ul>
                </div>
              )}
              {unlinkedItin.length > 0 && (
                <div className="travel-unlinked-block">
                  <h4>
                    <MapPin size={12} /> Itinerary ({unlinkedItin.length})
                  </h4>
                  <ul>
                    {unlinkedItin.slice(0, 5).map((i) => (
                      <li key={i.id} onClick={() => navigate(`/item/${i.id}`)}>
                        {i.title}
                      </li>
                    ))}
                    {unlinkedItin.length > 5 && (
                      <li className="more">+{unlinkedItin.length - 5} more</li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          </section>
        );
      })()}
    </>
  );
}

// ─── TripSection ─────────────────────────

function TripSection({
  label,
  count,
  items,
  viewMode,
  allItems,
  onEdit,
  onPatch,
  onAddTripExpense,
  navigate,
  tone,
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={`travel-section ${tone ? `travel-section-${tone}` : ""}`}>
      <button
        className="travel-section-head"
        onClick={() => setCollapsed(!collapsed)}
      >
        {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        <span>{label}</span>
        <em>{count}</em>
      </button>

      {!collapsed && (
        <div className={`travel-grid ${viewMode === "list" ? "travel-list-mode" : ""}`}>
          {items.map((item) => (
            <TripCard
              key={item.id}
              item={item}
              viewMode={viewMode}
              allItems={allItems}
              onEdit={onEdit}
              onPatch={onPatch}
              onAddTripExpense={onAddTripExpense}
              navigate={navigate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── TripCoverImage — cover with graceful fallback ─────────

function TripCoverImage({ cover, title, purpose, tone }) {
  const [imgError, setImgError] = useState(false);
  const showImage = cover && !imgError;
  const Icon = PURPOSE_ICON[purpose] ?? Compass;

  if (showImage) {
    return (
      <div className="trip-cover">
        <img src={cover} alt={title} loading="lazy" onError={() => setImgError(true)} />
      </div>
    );
  }

  // Fallback: category-tinted gradient with purpose icon
  return (
    <div className={`trip-cover trip-cover-fallback tone-${tone}-soft`}>
      <div className={`trip-cover-icon tone-${tone}-bg`}>
        <Icon size={22} />
      </div>
      <div className="trip-cover-shape" />
    </div>
  );
}

// ─── TripCard ─────────────────────────

function TripCard({ item, viewMode, allItems, onEdit, onPatch, onAddTripExpense, navigate }) {
  const d = item.details ?? {};
  const startDate = getStartDate(item);
  const endDate = getEndDate(item);
  const days = daysUntilStart(item);
  const duration = tripDurationDays(item);
  const budget = Number(item.amount ?? 0);
  const spent = tripSpent(item.id, allItems);
  const pct = budget > 0 ? (spent / budget) * 100 : 0;
  const overBudget = spent > budget && budget > 0;
  const purpose = d.purpose;
  const tone = PURPOSE_COLOR[purpose] ?? "sky";
  const placesProgress = getPlacesProgress(item);
  const packingCount = countLinkedItems(item, allItems, "packing");
  const docCount = countLinkedItems(item, allItems, "document");
  const itinCount = countLinkedItems(item, allItems, "itinerary");
  const rating = Number(d.rating ?? 0);
  const isPast = item.status === "finished";

  const location = [d.city, d.country].filter(Boolean).join(", ");

  function handlePin(e) {
    e.stopPropagation();
    e.preventDefault();
    onPatch(item.id, { isPinned: !item.isPinned });
  }

  function handleAddExpense(e) {
    e.stopPropagation();
    e.preventDefault();
    onAddTripExpense(item.id);
  }

  function handleEdit(e) {
    e.stopPropagation();
    onEdit(item);
  }

  if (viewMode === "list") {
    return (
      <div
        className="travel-list-row"
        onClick={() => navigate(`/item/${item.id}`)}
      >
        <div className="travel-list-cover">
          <TripCoverImage cover={d.coverImage} title={item.title} purpose={purpose} tone={tone} />
        </div>
        <div className="travel-list-body">
          <div className="travel-list-title-row">
            <strong>{item.title}</strong>
            {location && (
              <em className="travel-chip">
                <MapPin size={9} /> {location}
              </em>
            )}
            <StatusPill tone="neutral">{item.status}</StatusPill>
          </div>
          <div className="travel-list-meta">
            {days !== null && (
              <span
                className={days >= 0 && days <= 30 ? "travel-list-upcoming" : ""}
              >
                {days === 0
                  ? "Today"
                  : days === 1
                    ? "Tomorrow"
                    : days > 0
                      ? `In ${days} days`
                      : `${Math.abs(days)}d ago`}
              </span>
            )}
            {duration && <span>{duration}d trip</span>}
            {budget > 0 && (
              <span>
                {formatMoney(spent.toFixed(0), item.currency)} of{" "}
                {formatMoney(budget, item.currency)}
              </span>
            )}
            {rating > 0 && (
              <span>
                <Star size={9} fill="currentColor" /> {rating}
              </span>
            )}
          </div>
        </div>
        <button className="travel-card-edit" onClick={handleEdit} title="Edit">
          <Edit3 size={12} />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`travel-card ${isPast ? "travel-card-past" : ""}`}
      onClick={() => navigate(`/item/${item.id}`)}
    >
      <TripCoverImage cover={d.coverImage} title={item.title} purpose={purpose} tone={tone} />

      <div className="travel-card-body">
        <div className="travel-card-top">
          <StatusPill tone={isPast ? "success" : "neutral"}>{item.status}</StatusPill>
          <div className="travel-card-top-actions">
            <button
              className={`row-icon ${item.isPinned ? "active" : ""}`}
              onClick={handlePin}
              aria-label="Pin"
              title="Pin"
            >
              <Pin size={12} />
            </button>
            <button className="travel-card-edit" onClick={handleEdit} title="Edit">
              <Edit3 size={12} />
            </button>
          </div>
        </div>

        <h4>{item.title}</h4>

        {location && (
          <div className="travel-card-location">
            <MapPin size={11} />
            <span>{location}</span>
          </div>
        )}

        <div className="travel-card-chips">
          {purpose && (
            <em className={`travel-chip tone-${tone}-soft`}>
              {purpose}
            </em>
          )}
          {d.tripType && <em className="travel-chip">{d.tripType}</em>}
          {duration && <em className="travel-chip">{duration}d</em>}
        </div>

        {/* Countdown or completed rating */}
        {isPast ? (
          rating > 0 && (
            <div className="travel-card-rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  size={13}
                  fill={n <= rating ? "currentColor" : "none"}
                  className={n <= rating ? "on" : "off"}
                />
              ))}
              <em>{rating}/5</em>
            </div>
          )
        ) : (
          days !== null && (
            <div className={`travel-card-countdown ${days >= 0 && days <= 14 ? "is-close" : ""}`}>
              <Calendar size={12} />
              <b>
                {days === 0
                  ? "Today!"
                  : days === 1
                    ? "Tomorrow"
                    : days > 0
                      ? `In ${days} days`
                      : `${Math.abs(days)} days ago`}
              </b>
              {startDate && (
                <small>
                  {displayDate(startDate, { month: "short", day: "numeric" })}
                  {endDate &&
                    ` → ${displayDate(endDate, { month: "short", day: "numeric" })}`}
                </small>
              )}
            </div>
          )
        )}

        {/* Budget */}
        {budget > 0 && (
          <div className="travel-card-budget">
            <div className="travel-card-budget-head">
              <span>
                {formatMoney(spent.toFixed(0), item.currency)} of{" "}
                {formatMoney(budget, item.currency)}
              </span>
              <em className={overBudget ? "over" : ""}>{Math.round(pct)}%</em>
            </div>
            <ProgressBar
              value={Math.min(100, pct)}
              tone={overBudget ? "warm" : "acid"}
              size="thin"
            />
          </div>
        )}

        {/* Places progress */}
        {placesProgress && (
          <div className="travel-card-places">
            <span>📍 Places</span>
            <em>
              {placesProgress.visited}/{placesProgress.total} visited
            </em>
          </div>
        )}

        {/* Linked counts strip */}
        {(itinCount > 0 || packingCount > 0 || docCount > 0) && (
          <div className="travel-card-counts">
            {itinCount > 0 && (
              <span title="Itinerary items">
                <MapPin size={9} /> {itinCount}
              </span>
            )}
            {packingCount > 0 && (
              <span title="Packing items">
                <Luggage size={9} /> {packingCount}
              </span>
            )}
            {docCount > 0 && (
              <span title="Documents">
                <FileText size={9} /> {docCount}
              </span>
            )}
          </div>
        )}

        <div className="travel-card-foot">
          <button
            className="travel-expense-cta"
            onClick={handleAddExpense}
            title="Log a trip expense"
          >
            <DollarSign size={11} /> Add expense
          </button>
        </div>
      </div>
    </div>
  );
}