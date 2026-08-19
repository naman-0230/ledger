import {
  Activity,
  BookOpen,
  Camera,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Clock,
  Coins,
  Edit3,
  Flame,
  Gamepad2,
  Grid3X3,
  Heart,
  List,
  MapPin,
  Palette,
  Plus,
  Puzzle,
  Search,
  Sparkles,
  Star,
  Trees,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  daysSinceLastPractice,
  formatMoney,
  getLastPracticedDate,
  getPracticeLog,
  getStaleness,
  getTotalPracticeMinutes,
  practiceStreak,
  todayISO,
} from "../../lib/utils";
import { useSetting } from "../../hooks/useSettings";
import AddButton from "../shared/AddButton";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";
import ProgressBar from "../shared/ProgressBar";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";

// ─── Configuration ─────────────────────────

const CATEGORY_META = {
  physical:   { label: "Physical",   icon: Activity, color: "rose" },
  creative:   { label: "Creative",   icon: Palette,  color: "purple" },
  social:     { label: "Social",     icon: Users,    color: "amber" },
  gaming:     { label: "Gaming",     icon: Gamepad2, color: "violet" },
  mental:     { label: "Mental",     icon: Puzzle,   color: "cyan" },
  collecting: { label: "Collecting", icon: Trophy,   color: "orange" },
  outdoor:    { label: "Outdoor",    icon: Trees,    color: "emerald" },
  cooking:    { label: "Cooking",    icon: ChefHat,  color: "amber" },
  music:      { label: "Music",      icon: Sparkles, color: "acid" },
  reading:    { label: "Reading",    icon: BookOpen, color: "sky" },
  other:      { label: "Other",      icon: Heart,    color: "slate" },
};

const CATEGORY_TABS = [
  { key: "all", label: "All" },
  ...Object.entries(CATEGORY_META).map(([key, meta]) => ({
    key,
    label: meta.label,
    icon: meta.icon,
  })),
];

const STATUS_ORDER = [
  { key: "active", label: "Currently doing", emoji: "🎯" },
  { key: "want to", label: "Want to try", emoji: "📋" },
  { key: "on hold", label: "On hold", emoji: "⏸️" },
  { key: "dropped", label: "Dropped", emoji: "❌" },
];

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Currently doing" },
  { value: "want to", label: "Want to try" },
  { value: "on hold", label: "On hold" },
  { value: "dropped", label: "Dropped" },
];

const SORT_OPTIONS = [
  { value: "recent", label: "Recently updated" },
  { value: "practiced", label: "Recently practiced" },
  { value: "streak", label: "Longest streak" },
  { value: "hours", label: "Most hours invested" },
  { value: "enjoyment", label: "Most enjoyed" },
  { value: "stale", label: "Most stale first" },
  { value: "title", label: "Title A → Z" },
];

// Default fallback if setting is unavailable
const STALE_THRESHOLD_DAYS = 30;

// ─── Migration helpers ─────────────────────
// Normalize legacy fields into new shape for reads

function getStatus(item) {
  if (["active", "want to", "on hold", "dropped"].includes(item.status)) {
    return item.status;
  }
  // Legacy fallback
  if (item.details?.state === "looking-forward") return "want to";
  return "active";
}

function getCategory(item) {
  return item.details?.category ?? "other";
}

// ─── Component ─────────────────────────

export default function HobbiesView({ items, onAdd, onEdit, onPatch, onArchive }) {
  const navigate = useNavigate();
  const staleThresholdDays = useSetting("hobby_stale_days", 30);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recent");
  const [viewMode, setViewMode] = useState("grid");
  const [logFor, setLogFor] = useState(null);

  const activeItems = items.filter((i) => !i.isArchived);

  // ─── Category filter ─────────────────────
  const categoryFiltered = useMemo(() => {
    if (categoryFilter === "all") return activeItems;
    return activeItems.filter((i) => getCategory(i) === categoryFilter);
  }, [activeItems, categoryFilter]);

  // ─── Status filter ─────────────────────
  const statusFiltered = useMemo(() => {
    if (statusFilter === "all") return categoryFiltered;
    return categoryFiltered.filter((i) => getStatus(i) === statusFilter);
  }, [categoryFiltered, statusFilter]);

  // ─── Search ─────────────────────
  const searched = useMemo(() => {
    if (!search.trim()) return statusFiltered;
    const q = search.trim().toLowerCase();
    return statusFiltered.filter((i) => {
      if (i.title.toLowerCase().includes(q)) return true;
      if ((i.note ?? "").toLowerCase().includes(q)) return true;
      if ((i.tags ?? []).some((t) => t.toLowerCase().includes(q))) return true;
      const d = i.details ?? {};
      if ((d.location ?? "").toLowerCase().includes(q)) return true;
      if ((d.equipment ?? []).some((e) => e.toLowerCase().includes(q))) return true;
      if ((d.category ?? "").toLowerCase().includes(q)) return true;
      if ((d.intensity ?? "").toLowerCase().includes(q)) return true;
      return false;
    });
  }, [statusFiltered, search]);

  // ─── Sort ─────────────────────
  const sorted = useMemo(() => {
    const copy = [...searched];
    switch (sort) {
      case "practiced":
        copy.sort((a, b) => {
          const ad = getLastPracticedDate(a) ?? "";
          const bd = getLastPracticedDate(b) ?? "";
          return bd.localeCompare(ad);
        });
        break;
      case "streak":
        copy.sort((a, b) => practiceStreak(b) - practiceStreak(a));
        break;
      case "hours":
        copy.sort(
          (a, b) => getTotalPracticeMinutes(b) - getTotalPracticeMinutes(a),
        );
        break;
      case "enjoyment":
        copy.sort(
          (a, b) =>
            (b.details?.enjoymentRating ?? 0) -
            (a.details?.enjoymentRating ?? 0),
        );
        break;
      case "stale":
        copy.sort((a, b) => {
          const as = getStaleness(a, staleThresholdDays).daysSince ?? -1;
          const bs = getStaleness(b, staleThresholdDays).daysSince ?? -1;
          return bs - as;
        });
        break;
      case "title":
        copy.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "recent":
      default:
        copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return copy;
  }, [searched, sort, staleThresholdDays]);

  // ─── Grouping by status (only when no status filter) ─────────────────────
  const grouped = useMemo(() => {
    if (statusFilter !== "all") return null;

    const map = new Map();
    for (const s of STATUS_ORDER) map.set(s.key, []);
    const stale = [];
    const other = [];

    for (const item of sorted) {
      const s = getStatus(item);
      const staleness = getStaleness(item, staleThresholdDays);
      const isStale =
        s === "active" && staleness.stale;

      if (isStale) {
        stale.push(item);
        continue;
      }

      const bucket = map.get(s);
      if (bucket) bucket.push(item);
      else other.push(item);
    }

    return { map, stale, other };
  }, [sorted, statusFilter, staleThresholdDays]);

  // ─── Stats ─────────────────────
  const stats = useMemo(() => {
    const active = activeItems.filter((i) => getStatus(i) === "active");
    const categoryCounts = new Map();
    let totalMinutes = 0;
    let totalCost = 0;

    for (const item of activeItems) {
      const cat = getCategory(item);
      categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1);
      totalMinutes += getTotalPracticeMinutes(item);
      totalCost += Number(item.details?.totalCost ?? 0);
    }

    const staleCount = activeItems.filter(
      (i) =>
        getStatus(i) === "active" &&
        getStaleness(i, staleThresholdDays).stale,
    ).length;

    const totalHours = totalMinutes > 0 ? (totalMinutes / 60).toFixed(0) : 0;

    return {
      total: activeItems.length,
      active: active.length,
      wantTo: activeItems.filter((i) => getStatus(i) === "want to").length,
      totalHours,
      totalCost,
      staleCount,
      categoryCounts,
    };
  }, [activeItems, staleThresholdDays]);

  // ─── Practice streaks (top 3) ─────────────────────
  const topStreaks = useMemo(() => {
    return activeItems
      .filter((i) => getPracticeLog(i).length > 0)
      .map((i) => ({ item: i, streak: practiceStreak(i) }))
      .filter((s) => s.streak > 0)
      .sort((a, b) => b.streak - a.streak)
      .slice(0, 3);
  }, [activeItems]);

  return (
    <>
      <SectionIntro
        eyebrow="Make time for what makes you, you"
        title="Do the things that fill your cup."
        section="hobbies"
        right={
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Link to="/hobbies/activity" className="btn btn-outline btn-sm hobbies-feed-link">
              <Activity size={12} /> Activity feed
            </Link>
            <button className="btn btn-primary btn-sm" onClick={() => onAdd("hobby")}>
              + Add hobby
            </button>
          </div>
        }
      />

      {/* ─── Stats bar ─── */}
      <div className="hobby-stats">
        <div className="hobby-stat">
          <b>{stats.total}</b>
          <small>total</small>
        </div>
        <div className="hobby-stat">
          <b>{stats.active}</b>
          <small>currently doing</small>
        </div>
        <div className="hobby-stat">
          <b>{stats.wantTo}</b>
          <small>want to try</small>
        </div>
        {stats.totalHours > 0 && (
          <div className="hobby-stat">
            <b>{stats.totalHours}h</b>
            <small>total invested</small>
          </div>
        )}
        {stats.totalCost > 0 && (
          <div className="hobby-stat">
            <b>{formatMoney(stats.totalCost, "INR")}</b>
            <small>total spent</small>
          </div>
        )}
        {stats.staleCount > 0 && (
          <div className="hobby-stat hobby-stat-warn">
            <b>{stats.staleCount}</b>
            <small>stale ({staleThresholdDays}d+)</small>
          </div>
        )}
      </div>

      {/* ─── Practice streaks strip ─── */}
      {topStreaks.length > 0 && (
        <div className="hobby-streaks">
          <div className="hobby-streaks-head">
            <Flame size={14} />
            <span className="eyebrow">Consistency streaks</span>
          </div>
          <div className="hobby-streaks-list">
            {topStreaks.map(({ item, streak }) => (
              <button
                key={item.id}
                className="hobby-streak-chip"
                onClick={() => navigate(`/item/${item.id}`)}
                title={`${streak} days on ${item.title}`}
              >
                <span className="hobby-streak-days">{streak}d</span>
                <span>{item.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Category tabs ─── */}
      <div className="hobby-category-tabs">
        {CATEGORY_TABS.map((tab) => {
          const count =
            tab.key === "all"
              ? activeItems.length
              : stats.categoryCounts.get(tab.key) ?? 0;
          if (tab.key !== "all" && count === 0) return null;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              className={`hobby-category-tab ${categoryFilter === tab.key ? "is-active" : ""}`}
              onClick={() => setCategoryFilter(tab.key)}
            >
              {Icon && <Icon size={12} />}
              {tab.label}
              {count > 0 && <em>{count}</em>}
            </button>
          );
        })}
      </div>

      {/* ─── Toolbar ─── */}
      <div className="hobby-toolbar">
        <div className="hobby-search-bar">
          <Search size={13} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search titles, tags, location, equipment…"
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear">
              <X size={12} />
            </button>
          )}
        </div>

        <div className="hobby-toolbar-controls">
          <div style={{ minWidth: 160 }}>
            <Dropdown
              options={STATUS_FILTER_OPTIONS}
              value={statusFilter}
              onChange={setStatusFilter}
              size="sm"
            />
          </div>
          <div style={{ minWidth: 180 }}>
            <Dropdown
              options={SORT_OPTIONS}
              value={sort}
              onChange={setSort}
              size="sm"
            />
          </div>
          <div className="hobby-view-toggle">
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
          title={search ? "No matches." : "Nothing here yet."}
          copy={
            search
              ? "Try different search terms."
              : "Add the things that make you, you."
          }
          section="hobbies"
          onAdd={() => onAdd("hobby")}
        />
      ) : grouped ? (
        <div className="hobby-sections">
          {/* Stale section first (attention) */}
          {grouped.stale.length > 0 && (
            <HobbySection
              label={`⏰ Currently doing but not touched in ${staleThresholdDays}+ days`}
              count={grouped.stale.length}
              items={grouped.stale}
              viewMode={viewMode}
              onEdit={onEdit}
              onPatch={onPatch}
              onLog={setLogFor}
              navigate={navigate}
              tone="warn"
              staleThresholdDays={staleThresholdDays}
            />
          )}

          {STATUS_ORDER.map((statusDef) => {
            const list = grouped.map.get(statusDef.key) ?? [];
            if (list.length === 0) return null;
            return (
              <HobbySection
                key={statusDef.key}
                label={`${statusDef.emoji} ${statusDef.label}`}
                count={list.length}
                items={list}
                viewMode={viewMode}
                onEdit={onEdit}
                onPatch={onPatch}
                onLog={setLogFor}
                navigate={navigate}
                staleThresholdDays={staleThresholdDays}
              />
            );
          })}

          {grouped.other.length > 0 && (
            <HobbySection
              label="Other"
              count={grouped.other.length}
              items={grouped.other}
              viewMode={viewMode}
              onEdit={onEdit}
              onPatch={onPatch}
              onLog={setLogFor}
              navigate={navigate}
              staleThresholdDays={staleThresholdDays}
            />
          )}
        </div>
      ) : (
        <div className="hobby-sections">
          <HobbySection
            label={`${sorted.length} results`}
            count={sorted.length}
            items={sorted}
            viewMode={viewMode}
            onEdit={onEdit}
            onPatch={onPatch}
            onLog={setLogFor}
            navigate={navigate}
            staleThresholdDays={staleThresholdDays}
          />
        </div>
      )}

      {/* ─── Practice log mini modal (kept from old view) ─── */}
      {logFor && (
        <ProgressLogModal
          hobby={logFor}
          onClose={() => setLogFor(null)}
          onSave={async (entry) => {
            const d = logFor.details ?? {};
            const existingLog = d.practiceLog ?? d.progressLog ?? [];
            const newLog = [...existingLog, entry];
            const nextDetails = { ...(logFor.details ?? {}), practiceLog: newLog };
            delete nextDetails.progressLog; // migrate on write
            await onPatch(logFor.id, { details: nextDetails });
            setLogFor(null);
          }}
        />
      )}
    </>
  );
}

// ─── HobbySection ─────────────────────────

function HobbySection({
  label,
  count,
  items,
  viewMode,
  onEdit,
  onPatch,
  onLog,
  navigate,
  tone,
  staleThresholdDays,
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={`hobby-section ${tone ? `hobby-section-${tone}` : ""}`}>
      <button
        className="hobby-section-head"
        onClick={() => setCollapsed(!collapsed)}
      >
        {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        <span>{label}</span>
        <em>{count}</em>
      </button>

      {!collapsed && (
        <div className={`hobby-grid ${viewMode === "list" ? "hobby-list-mode" : ""}`}>
          {items.map((item) => (
            <HobbyCard
              key={item.id}
              item={item}
              viewMode={viewMode}
              onEdit={onEdit}
              onPatch={onPatch}
              onLog={onLog}
              navigate={navigate}
              staleThresholdDays={staleThresholdDays}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── HobbyCardPhoto — poster with graceful fallback ─────────────────

function HobbyCardPhoto({ photo, title, tone, Icon, enjoyment }) {
  const [imgError, setImgError] = useState(false);
  const showImage = photo && !imgError;

  return (
    <div className="hobby-card-photo">
      {showImage ? (
        <img
          src={photo}
          alt={title}
          loading="lazy"
          onError={() => setImgError(true)}
        />
      ) : (
        <div className={`hobby-card-photo-placeholder tone-${tone}-soft`}>
          <div className={`hobby-card-photo-placeholder-icon tone-${tone}-bg`}>
            {Icon && <Icon size={28} />}
          </div>
          <div className="hobby-card-photo-placeholder-shape" />
        </div>
      )}
      {enjoyment > 0 && (
        <span className="hobby-card-photo-rating">
          <Star size={10} fill="currentColor" /> {enjoyment}
        </span>
      )}
    </div>
  );
}



// ─── HobbyCard ─────────────────────────

function HobbyCard({ item, viewMode, onEdit, onLog, navigate, staleThresholdDays }) {
  const d = item.details ?? {};
  const category = getCategory(item);
  const meta = CATEGORY_META[category] ?? CATEGORY_META.other;
  const Icon = meta.icon;
  const intensity = d.intensity;
  const enjoyment = Number(d.enjoymentRating ?? 0);
  const nextAction = d.nextAction;
  const streak = practiceStreak(item);
  const totalMinutes = getTotalPracticeMinutes(item);
  const totalHours = totalMinutes > 0 ? (totalMinutes / 60).toFixed(1) : null;
  const daysSince = daysSinceLastPractice(item);
  const isStale = getStaleness(item, staleThresholdDays ?? STALE_THRESHOLD_DAYS).stale;
  const photo = d.photos?.[0];
  const status = getStatus(item);

  function handleLogClick(e) {
    e.stopPropagation();
    e.preventDefault();
    onLog(item);
  }

  function handleEditClick(e) {
    e.stopPropagation();
    onEdit(item);
  }

  if (viewMode === "list") {
    return (
      <div
        className={`hobby-list-row ${isStale ? "is-stale" : ""}`}
        onClick={() => navigate(`/item/${item.id}`)}
      >
        {photo ? (
          <img src={photo} alt="" className="hobby-list-thumb" loading="lazy" />
        ) : (
          <span className={`hobby-list-icon tone-${meta.color}-soft`}>
            <Icon size={13} />
          </span>
        )}
        <div className="hobby-list-body">
          <div className="hobby-list-title-row">
            <strong>{item.title}</strong>
            {intensity && <em className="hobby-chip">{intensity}</em>}
            <em className={`hobby-chip tone-${meta.color}-soft`}>{meta.label}</em>
          </div>
          <div className="hobby-list-meta">
            {enjoyment > 0 && (
              <span>
                <Star size={10} fill="currentColor" /> {enjoyment}/5
              </span>
            )}
            {streak > 0 && (
              <span className="hobby-list-streak">
                <Flame size={10} /> {streak}d
              </span>
            )}
            {totalHours && <span>{totalHours}h</span>}
            {d.location && (
              <span>
                <MapPin size={10} /> {d.location}
              </span>
            )}
          </div>
          {nextAction && (
            <small className="hobby-list-next">→ {nextAction}</small>
          )}
        </div>
        {status === "active" && (
          <button
            className="hobby-log-btn"
            onClick={handleLogClick}
            title="Log a session"
          >
            <Plus size={11} /> Log
          </button>
        )}
        <button
          className="hobby-card-edit"
          onClick={handleEditClick}
          aria-label="Edit"
          title="Edit"
        >
          <Edit3 size={12} />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`hobby-card ${isStale ? "is-stale" : ""}`}
      onClick={() => navigate(`/item/${item.id}`)}
    >
      <HobbyCardPhoto
        photo={photo}
        title={item.title}
        tone={meta.color}
        Icon={Icon}
        enjoyment={enjoyment}
      />

      <div className="hobby-card-top">
        <span className={`hobby-card-cat-icon tone-${meta.color}-soft`}>
          <Icon size={12} />
        </span>
        <StatusPill tone={status === "active" ? "success" : "neutral"}>
          {status}
        </StatusPill>
        <button
          className="hobby-card-edit"
          onClick={handleEditClick}
          aria-label="Edit"
          title="Edit"
        >
          <Edit3 size={12} />
        </button>
      </div>

      <h4>{item.title}</h4>

      <div className="hobby-card-chips">
        <em className={`hobby-chip tone-${meta.color}-soft`}>{meta.label}</em>
        {intensity && <em className="hobby-chip">{intensity}</em>}
      </div>

      {enjoyment > 0 && !photo && (
        <div className="hobby-card-enjoyment">
          {[1, 2, 3, 4, 5].map((n) => (
            <Star
              key={n}
              size={11}
              fill={n <= enjoyment ? "currentColor" : "none"}
              className={n <= enjoyment ? "on" : "off"}
            />
          ))}
        </div>
      )}

      {item.note && (
        <p className="hobby-card-note">
          {item.note.slice(0, 120)}
          {item.note.length > 120 && "…"}
        </p>
      )}

      {nextAction && (
        <div className="hobby-card-next">
          <small>→ {nextAction}</small>
        </div>
      )}

      <div className="hobby-card-foot">
        {streak > 0 && (
          <span className="hobby-card-streak">
            <Flame size={10} /> {streak}d
          </span>
        )}
        {totalHours && (
          <span>
            <Clock size={10} /> {totalHours}h
          </span>
        )}
        {d.totalCost > 0 && (
          <span>
            <Coins size={10} /> {formatMoney(d.totalCost, "INR")}
          </span>
        )}
        {daysSince !== null && daysSince > 0 && (
          <span className={isStale ? "hobby-card-stale" : ""}>
            {daysSince}d ago
          </span>
        )}
        {daysSince === 0 && (
          <span className="hobby-card-today">Today ✓</span>
        )}
      </div>

      {status === "active" && (
        <button className="hobby-card-log-btn" onClick={handleLogClick}>
          <Plus size={11} /> Log a session
        </button>
      )}
    </div>
  );
}

// ─── Practice log mini modal (kept from old HobbiesView) ─────────────────

function ProgressLogModal({ hobby, onClose, onSave }) {
  const [note, setNote] = useState("");
  const [stat, setStat] = useState("");
  const [duration, setDuration] = useState("");
  const [quality, setQuality] = useState(0);
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);
    const [cost, setCost] = useState("");

  async function handle(e) {
    e.preventDefault();
    if (!note.trim()) return;
    setSaving(true);
        const entry = {
      date,
      note: note.trim(),
    };
    if (duration) {
      const mins = Number(duration);
      if (Number.isFinite(mins) && mins > 0) entry.durationMinutes = mins;
    }
    if (quality > 0) entry.quality = quality;
    if (stat.trim()) entry.stat = stat.trim();
    if (cost) {
      const c = Number(cost);
      if (Number.isFinite(c) && c > 0) entry.cost = c;
    }
    await onSave(entry);
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="entry-modal modal-sm modal-tone-rose">
        <header className="modal-head modal-head-rose">
          <div className="modal-tone-accent tone-rose-bg" />
          <div>
            <span className="eyebrow">Log a session</span>
            <h2>{hobby.title}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="modal-body">
          <form onSubmit={handle} className="modal-form">
            <div className="form-grid">
              <label className="field">
                <span>Date</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Duration (min)</span>
                <input
                  type="number"
                  min="0"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="60"
                />
              </label>
            </div>

            <label className="field full">
              <span>What happened?</span>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Practiced scales for 30 min"
                autoFocus
              />
            </label>

            <div className="field full">
              <span>Quality</span>
              <div className="confidence-stars">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={quality >= n ? "is-active" : ""}
                    onClick={() => setQuality(quality === n ? 0 : n)}
                  >
                    <Star
                      size={16}
                      fill={quality >= n ? "currentColor" : "none"}
                    />
                  </button>
                ))}
                {quality > 0 && <em className="confidence-label">{quality}/5</em>}
              </div>
            </div>

            <label className="field full">
              <span>Stat (optional)</span>
              <input
                value={stat}
                onChange={(e) => setStat(e.target.value)}
                placeholder="e.g. ran 5k, read 20 pages"
              />
            </label>
                        <label className="field full">
              <span>Cost (optional)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="e.g. 500 (₹)"
              />
            </label>
          </form>
        </div>

        <footer className="modal-actions">
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="rose"
            onClick={handle}
            disabled={saving || !note.trim()}
          >
            {saving ? "Saving…" : "Log entry"}
          </Button>
        </footer>
      </div>
    </div>
  );
}