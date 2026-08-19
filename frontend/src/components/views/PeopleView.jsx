import {
  Briefcase,
  Cake,
  Coffee,
  Edit3,
  Grid3X3,
  Heart,
  Home,
  List,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Sparkles,
  Star,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";
import InteractionLog from "../shared/InteractionLog";
import PersonAvatar from "../shared/PersonAvatar";
import SectionIntro from "../shared/SectionIntro";
import { useSetting } from "../../hooks/useSettings";
import { todayISO } from "../../lib/utils";

// ─── Config ─────────────────────────

const CATEGORY_META = {
  family:         { label: "Family",         icon: Home,        color: "rose" },
  "close-friend": { label: "Close friends",  icon: Heart,       color: "pink" },
  friend:         { label: "Friends",        icon: Users,       color: "purple" },
  work:           { label: "Work",           icon: Briefcase,   color: "blue" },
  mentor:         { label: "Mentors",        icon: Sparkles,    color: "amber" },
  acquaintance:   { label: "Acquaintances",  icon: UserCircle,  color: "slate" },
  other:          { label: "Other",          icon: UserCircle,  color: "slate" },
  uncategorized:  { label: "Uncategorized",  icon: UserCircle,  color: "slate" },
};

const CATEGORY_TABS = [
  { key: "all", label: "All" },
  { key: "family", label: "Family", icon: Home },
  { key: "close-friend", label: "Close friends", icon: Heart },
  { key: "friend", label: "Friends", icon: Users },
  { key: "work", label: "Work", icon: Briefcase },
  { key: "mentor", label: "Mentors", icon: Sparkles },
  { key: "acquaintance", label: "Acquaintances", icon: UserCircle },
];

const SORT_OPTIONS = [
  { value: "recent", label: "Recently updated" },
  { value: "birthday", label: "Upcoming birthday" },
  { value: "name", label: "Name A → Z" },
  { value: "last-contact", label: "Longest since contact" },
  { value: "most-contact", label: "Most interactions" },
  { value: "added", label: "Recently added" },
];

// Default fallback if setting is unavailable
const STALE_THRESHOLD_DAYS = 30;

// ─── Helpers ─────────────────────────

function getCategory(item) {
  return item.details?.category || "uncategorized";
}

function daysToNextBirthday(iso) {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const month = Number(match[2]);
  const day = Number(match[3]);
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const thisYear = new Date(today.getFullYear(), month - 1, day);
  const next = thisYear >= startOfToday
    ? thisYear
    : new Date(today.getFullYear() + 1, month - 1, day);
  return Math.round((next.valueOf() - startOfToday.valueOf()) / 86_400_000);
}

function daysSinceContact(iso) {
  if (!iso) return null;
  const now = new Date();
  const then = new Date(`${iso}T00:00:00`);
  return Math.floor((now.valueOf() - then.valueOf()) / 86_400_000);
}

// Different stale thresholds based on frequency goal.
// `defaultThreshold` is the user's setting (fallback when no frequencyGoal set)
function getStaleThreshold(item, defaultThreshold = STALE_THRESHOLD_DAYS) {
  const goal = item.details?.frequencyGoal;
  const map = {
    weekly: 14,
    monthly: 45,
    quarterly: 120,
    yearly: 400,
  };
  return map[goal] ?? defaultThreshold;
}

function isStale(item, defaultThreshold = STALE_THRESHOLD_DAYS) {
  const goal = item.details?.frequencyGoal;
  if (!goal) return false; // no goal = no staleness concept
  const lc = item.details?.lastContact;
  if (!lc) return true; // has goal but never logged = stale
  const days = daysSinceContact(lc);
  return days !== null && days >= getStaleThreshold(item, defaultThreshold);
}

function getInteractionCount(item) {
  return (item.details?.interactionLog ?? []).length;
}

// ─── Component ─────────────────────────

export default function PeopleView({ items, onAdd, onEdit, onPatch, onArchive }) {
  const navigate = useNavigate();
  const defaultStaleThreshold = useSetting("people_stale_days", 30);
  const birthdayWindow = useSetting("people_birthday_window", 15);
  const reachOutEnabled = useSetting("notif_reach_out", true);
  const [categoryFilter, setCategoryFilter] = useState("all");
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

  // ─── Search ─────────────────────
  const searched = useMemo(() => {
    if (!search.trim()) return categoryFiltered;
    const q = search.trim().toLowerCase();
    return categoryFiltered.filter((i) => {
      if (i.title.toLowerCase().includes(q)) return true;
      if ((i.note ?? "").toLowerCase().includes(q)) return true;
      if ((i.tags ?? []).some((t) => t.toLowerCase().includes(q))) return true;
      const d = i.details ?? {};
      if ((d.relationship ?? "").toLowerCase().includes(q)) return true;
      if ((d.location ?? "").toLowerCase().includes(q)) return true;
      if ((d.howWeMet ?? "").toLowerCase().includes(q)) return true;
      if ((d.category ?? "").toLowerCase().includes(q)) return true;
      return false;
    });
  }, [categoryFiltered, search]);

  // ─── Sort ─────────────────────
  const sorted = useMemo(() => {
    const copy = [...searched];
    switch (sort) {
      case "birthday":
        copy.sort((a, b) => {
          const ad = daysToNextBirthday(a.details?.birthday) ?? 9999;
          const bd = daysToNextBirthday(b.details?.birthday) ?? 9999;
          return ad - bd;
        });
        break;
      case "name":
        copy.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "last-contact":
        copy.sort((a, b) => {
          const ad = daysSinceContact(a.details?.lastContact) ?? -1;
          const bd = daysSinceContact(b.details?.lastContact) ?? -1;
          return bd - ad;
        });
        break;
      case "most-contact":
        copy.sort((a, b) => getInteractionCount(b) - getInteractionCount(a));
        break;
      case "added":
        copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      case "recent":
      default:
        copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return copy;
  }, [searched, sort]);

  // ─── Grouping (by category, only when no filter) ─────────────────────
  const grouped = useMemo(() => {
    if (categoryFilter !== "all") return null;

    // Special sections first
    const birthdayThisMonth = [];
    const staleList = [];
    const remaining = [];

    for (const item of sorted) {
      const bDays = daysToNextBirthday(item.details?.birthday);
      const inBdayWindow = bDays !== null && bDays >= 0 && bDays <= birthdayWindow;

      if (inBdayWindow) {
        birthdayThisMonth.push(item);
      }

      if (isStale(item, defaultStaleThreshold) && !inBdayWindow) {
        staleList.push(item);
        continue;
      }

      if (!inBdayWindow) {
        remaining.push(item);
      }
    }

    // Group remaining by category
    const byCategory = new Map();
    for (const item of remaining) {
      const cat = getCategory(item);
      if (!byCategory.has(cat)) byCategory.set(cat, []);
      byCategory.get(cat).push(item);
    }

    return { birthdayThisMonth, staleList, byCategory };
  }, [sorted, categoryFilter, birthdayWindow, defaultStaleThreshold]);

  // ─── Stats ─────────────────────
  const stats = useMemo(() => {
    const categoryCounts = new Map();
    let birthdayThisMonthCount = 0;
    let staleCount = 0;

    for (const item of activeItems) {
      const cat = getCategory(item);
      categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1);
      const bDays = daysToNextBirthday(item.details?.birthday);
      if (bDays !== null && bDays >= 0 && bDays <= birthdayWindow) birthdayThisMonthCount++;
      if (isStale(item, defaultStaleThreshold)) staleCount++;
    }

    return {
      total: activeItems.length,
      birthdayThisMonth: birthdayThisMonthCount,
      stale: staleCount,
      categoryCounts,
    };
  }, [activeItems, birthdayWindow, defaultStaleThreshold]);

  // ─── Upcoming birthdays strip (top 6, next 2× window days) ─────────────────────
  const upcomingBirthdays = useMemo(() => {
    return activeItems
      .filter((i) => i.details?.birthday)
      .map((i) => ({ item: i, days: daysToNextBirthday(i.details.birthday) }))
      .filter((x) => x.days !== null && x.days >= 0 && x.days <= birthdayWindow * 2)
      .sort((a, b) => a.days - b.days)
      .slice(0, 6);
  }, [activeItems, birthdayWindow]);

  // ─── Reach-out nudges (top 3 stalest) ─────────────────────
  const reachOutList = useMemo(() => {
    return activeItems
      .filter((i) => isStale(i, defaultStaleThreshold))
      .map((i) => ({
        item: i,
        daysSince: daysSinceContact(i.details?.lastContact),
      }))
      .sort((a, b) => (b.daysSince ?? 9999) - (a.daysSince ?? 9999))
      .slice(0, 3);
  }, [activeItems, defaultStaleThreshold]);

  return (
    <>
      <SectionIntro
        eyebrow="The people who matter"
        title="Stay close to your people."
        section="people"
        onAdd={() => onAdd("person")}
        actionLabel="Add person"
      />

      {/* ─── Stats bar ─── */}
      <div className="people-stats">
        <div className="people-stat">
          <b>{stats.total}</b>
          <small>total</small>
        </div>
        {stats.birthdayThisMonth > 0 && (
          <div className="people-stat people-stat-birthday">
            <b>{stats.birthdayThisMonth}</b>
            <small>birthday{stats.birthdayThisMonth === 1 ? "" : "s"} in {birthdayWindow} days</small>
          </div>
        )}
        {stats.stale > 0 && (
          <div className="people-stat people-stat-warn">
            <b>{stats.stale}</b>
            <small>need reach-out</small>
          </div>
        )}
        {Array.from(stats.categoryCounts.entries())
          .filter(([k]) => k !== "uncategorized")
          .map(([cat, count]) => {
            const meta = CATEGORY_META[cat] ?? CATEGORY_META.other;
            return (
              <div key={cat} className="people-stat people-stat-cat">
                <b>{count}</b>
                <small>{meta.label.toLowerCase()}</small>
              </div>
            );
          })}
      </div>

      {/* ─── Upcoming birthdays strip ─── */}
      {upcomingBirthdays.length > 0 && (
        <div className="people-birthdays-strip">
          <div className="people-birthdays-head">
            <Cake size={14} />
            <span className="eyebrow">Upcoming birthdays</span>
          </div>
          <div className="people-birthdays-list">
            {upcomingBirthdays.map(({ item, days }) => (
              <button
                key={item.id}
                className="people-birthday-chip"
                onClick={() => navigate(`/item/${item.id}`)}
                title={`${item.title} — ${days === 0 ? "today" : `in ${days} days`}`}
              >
                <PersonAvatar
                  photo={item.details?.photoUrl}
                  name={item.title}
                  size={32}
                  tone="pink"
                />
                <div>
                  <strong>{item.title}</strong>
                  <small>
                    {days === 0
                      ? "🎉 Today!"
                      : days === 1
                        ? "Tomorrow"
                        : `in ${days}d`}
                  </small>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Reach-out nudges ─── */}
      {reachOutEnabled && reachOutList.length > 0 && (
        <div className="people-reachout-strip">
          <div className="people-reachout-head">
            <MessageCircle size={14} />
            <span className="eyebrow">Time to reach out</span>
          </div>
          <div className="people-reachout-list">
            {reachOutList.map(({ item, daysSince }) => (
              <button
                key={item.id}
                className="people-reachout-chip"
                onClick={() => setLogFor(item)}
                title="Log an interaction"
              >
                <PersonAvatar
                  photo={item.details?.photoUrl}
                  name={item.title}
                  size={28}
                  tone="pink"
                />
                <div>
                  <strong>{item.title}</strong>
                  <small>
                    {daysSince === null
                      ? "never logged"
                      : `${daysSince}d silent`}
                  </small>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Category tabs ─── */}
      <div className="people-category-tabs">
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
              className={`people-category-tab ${categoryFilter === tab.key ? "is-active" : ""}`}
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
      <div className="people-toolbar">
        <div className="people-search-bar">
          <Search size={13} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search names, relationships, location…"
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear">
              <X size={12} />
            </button>
          )}
        </div>

        <div className="people-toolbar-controls">
          <div style={{ minWidth: 180 }}>
            <Dropdown
              options={SORT_OPTIONS}
              value={sort}
              onChange={setSort}
              size="sm"
            />
          </div>
          <div className="people-view-toggle">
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
          title={search ? "No matches." : "The people who matter, remembered."}
          copy={
            search
              ? "Try different search terms."
              : "Add someone important — family, friends, mentors."
          }
          section="people"
          onAdd={() => onAdd("person")}
        />
      ) : grouped ? (
        <div className="people-sections">
          {/* Birthdays this month */}
          {grouped.birthdayThisMonth.length > 0 && (
            <PeopleSection
              label="🎂 Birthday soon"
              count={grouped.birthdayThisMonth.length}
              items={grouped.birthdayThisMonth}
              viewMode={viewMode}
              onEdit={onEdit}
              onLog={setLogFor}
              navigate={navigate}
              tone="birthday"
              defaultStaleThreshold={defaultStaleThreshold}
            />
          )}

          {/* Stale */}
          {grouped.staleList.length > 0 && (
            <PeopleSection
              label="⚠️ Haven't reached out"
              count={grouped.staleList.length}
              items={grouped.staleList}
              viewMode={viewMode}
              onEdit={onEdit}
              onLog={setLogFor}
              navigate={navigate}
              tone="warn"
              defaultStaleThreshold={defaultStaleThreshold}
            />
          )}

          {/* Grouped by category */}
          {Array.from(grouped.byCategory.entries())
            .sort((a, b) => {
              const order = ["family", "close-friend", "friend", "mentor", "work", "acquaintance", "other", "uncategorized"];
              return order.indexOf(a[0]) - order.indexOf(b[0]);
            })
            .map(([cat, list]) => {
              const meta = CATEGORY_META[cat] ?? CATEGORY_META.uncategorized;
              const Icon = meta.icon;
              return (
                <PeopleSection
                  key={cat}
                  label={
                    <span className="people-section-cat-label">
                      <Icon size={13} /> {meta.label}
                    </span>
                  }
                  count={list.length}
                  items={list}
                  viewMode={viewMode}
                  onEdit={onEdit}
                  onLog={setLogFor}
                  navigate={navigate}
                  defaultStaleThreshold={defaultStaleThreshold}
                />
              );
            })}
        </div>
      ) : (
        <div className="people-sections">
          <PeopleSection
            label={`${sorted.length} results`}
            count={sorted.length}
            items={sorted}
            viewMode={viewMode}
            onEdit={onEdit}
            onLog={setLogFor}
            navigate={navigate}
            defaultStaleThreshold={defaultStaleThreshold}
          />
        </div>
      )}

      {/* ─── Log interaction mini modal ─── */}
      {logFor && (
        <LogInteractionModal
          person={logFor}
          onClose={() => setLogFor(null)}
          onSave={async (entry) => {
            const d = logFor.details ?? {};
            const existingLog = d.interactionLog ?? [];
            const newLog = [...existingLog, entry];
            const nextDetails = {
              ...d,
              interactionLog: newLog,
              // Auto-update lastContact if this new entry is newest
              lastContact: entry.date > (d.lastContact ?? "") ? entry.date : d.lastContact,
            };
            await onPatch(logFor.id, { details: nextDetails });
            setLogFor(null);
          }}
        />
      )}
    </>
  );
}

// ─── PeopleSection ─────────────────────────

function PeopleSection({ label, count, items, viewMode, onEdit, onLog, navigate, tone, defaultStaleThreshold }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={`people-section ${tone ? `people-section-${tone}` : ""}`}>
      <button
        className="people-section-head"
        onClick={() => setCollapsed(!collapsed)}
      >
        <span>{label}</span>
        <em>{count}</em>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>
          {collapsed ? "▸" : "▾"}
        </span>
      </button>

      {!collapsed && (
        <div className={`people-grid ${viewMode === "list" ? "people-list-mode" : ""}`}>
          {items.map((item) => (
            <PersonCard
              key={item.id}
              item={item}
              viewMode={viewMode}
              onEdit={onEdit}
              onLog={onLog}
              navigate={navigate}
              defaultStaleThreshold={defaultStaleThreshold}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── PersonCard ─────────────────────────

function PersonCard({ item, viewMode, onEdit, onLog, navigate, defaultStaleThreshold }) {
  const d = item.details ?? {};
  const category = getCategory(item);
  const meta = CATEGORY_META[category] ?? CATEGORY_META.uncategorized;
  const bDays = daysToNextBirthday(d.birthday);
  const lcDays = daysSinceContact(d.lastContact);
  const stale = isStale(item, defaultStaleThreshold ?? STALE_THRESHOLD_DAYS);
  const interactions = getInteractionCount(item);
  const favFood = d.favorites?.food;
  const favDrink = d.favorites?.drink;

  function handleLog(e) {
    e.stopPropagation();
    e.preventDefault();
    onLog(item);
  }

  function handleEdit(e) {
    e.stopPropagation();
    onEdit(item);
  }

  if (viewMode === "list") {
    return (
      <div
        className={`people-list-row ${stale ? "is-stale" : ""}`}
        onClick={() => navigate(`/item/${item.id}`)}
      >
        <PersonAvatar
          photo={d.photoUrl}
          name={item.title}
          size={40}
          tone={meta.color}
        />
        <div className="people-list-body">
          <div className="people-list-title-row">
            <strong>{item.title}</strong>
            {d.relationship && <em className="people-list-rel">{d.relationship}</em>}
            {category !== "uncategorized" && (
              <em className={`people-chip tone-${meta.color}-soft`}>{meta.label}</em>
            )}
          </div>
          <div className="people-list-meta">
            {bDays !== null && bDays <= 30 && (
              <span className="people-list-bday">
                <Cake size={10} />{" "}
                {bDays === 0 ? "🎉 today" : bDays === 1 ? "tomorrow" : `${bDays}d`}
              </span>
            )}
            {d.location && (
              <span>
                <MapPin size={10} /> {d.location}
              </span>
            )}
            {lcDays !== null && (
              <span className={stale ? "people-list-stale" : ""}>
                <MessageCircle size={10} /> {lcDays === 0 ? "today" : `${lcDays}d ago`}
              </span>
            )}
            {interactions > 0 && (
              <span>
                {interactions} interaction{interactions === 1 ? "" : "s"}
              </span>
            )}
          </div>
        </div>
        <button
          className="people-log-btn"
          onClick={handleLog}
          title="Log interaction"
        >
          <Plus size={11} /> Log
        </button>
        <button className="people-card-edit" onClick={handleEdit} title="Edit">
          <Edit3 size={12} />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`people-card ${stale ? "is-stale" : ""}`}
      onClick={() => navigate(`/item/${item.id}`)}
    >
      <div className="people-card-top">
        <PersonAvatar
          photo={d.photoUrl}
          name={item.title}
          size={56}
          tone={meta.color}
        />
        <button
          className="people-card-edit"
          onClick={handleEdit}
          title="Edit"
        >
          <Edit3 size={12} />
        </button>
      </div>

      <div className="people-card-name">
        <h4>{item.title}</h4>
        {d.relationship && <small>{d.relationship}</small>}
      </div>

      <div className="people-card-chips">
        {category !== "uncategorized" && (
          <em className={`people-chip tone-${meta.color}-soft`}>{meta.label}</em>
        )}
        {d.location && (
          <em className="people-chip">
            <MapPin size={9} /> {d.location}
          </em>
        )}
        {(() => {
          if (!d.birthday) return null;
          const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.birthday);
          if (!m) return null;
          const birthYear = Number(m[1]);
          const now = new Date();
          const bdayThisYear = new Date(now.getFullYear(), Number(m[2]) - 1, Number(m[3]));
          let age = now.getFullYear() - birthYear;
          if (bdayThisYear > now) age -= 1;
          if (age <= 0) return null;
          return <em className="people-chip">{age}y</em>;
        })()}
      </div>

      {/* Birthday countdown badge */}
      {bDays !== null && bDays <= 30 && (
        <div className="people-card-bday-badge">
          <Cake size={11} />
          <span>
            {bDays === 0 ? "🎉 Today!" : bDays === 1 ? "Tomorrow" : `Birthday in ${bDays} days`}
          </span>
        </div>
      )}

      {/* Favorites preview */}
      {(favFood || favDrink) && (
        <div className="people-card-favs">
          {favFood && (
            <em>
              <Coffee size={9} /> {favFood}
            </em>
          )}
          {favDrink && !favFood && (
            <em>
              <Coffee size={9} /> {favDrink}
            </em>
          )}
        </div>
      )}

      {/* Next action */}
      {d.nextAction && (
        <div className="people-card-next">
          <small>→ {d.nextAction}</small>
        </div>
      )}

      <div className="people-card-foot">
        {lcDays !== null && (
          <span className={stale ? "people-card-stale" : ""}>
            <MessageCircle size={9} /> {lcDays === 0 ? "today" : `${lcDays}d`}
          </span>
        )}
        {lcDays === null && interactions === 0 && (
          <span className="people-card-never">never logged</span>
        )}
        {interactions > 0 && (
          <span>
            {interactions} log{interactions === 1 ? "" : "s"}
          </span>
        )}
        {d.frequencyGoal && (
          <span className="people-card-freq">goal: {d.frequencyGoal}</span>
        )}
      </div>

      <button className="people-card-log-btn" onClick={handleLog}>
        <Plus size={11} /> Log interaction
      </button>
    </div>
  );
}

// ─── LogInteractionModal (mini modal for quick logging from cards) ─────

function LogInteractionModal({ person, onClose, onSave }) {
  const [note, setNote] = useState("");
  const [type, setType] = useState("meet");
  const [date, setDate] = useState(todayISO());
  const [mood, setMood] = useState("");
  const [saving, setSaving] = useState(false);

  async function handle(e) {
    e.preventDefault();
    if (!note.trim()) return;
    setSaving(true);
    const entry = { date, type, note: note.trim() };
    if (mood.trim()) entry.mood = mood.trim();
    await onSave(entry);
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="entry-modal modal-sm modal-tone-pink">
        <header className="modal-head modal-head-pink">
          <div className="modal-tone-accent tone-pink-bg" />
          <div>
            <span className="eyebrow">Log interaction</span>
            <h2>{person.title}</h2>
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
                <span>Type</span>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="log-modal-select"
                >
                  <option value="call">Call</option>
                  <option value="text">Text</option>
                  <option value="meet">In person</option>
                  <option value="video">Video</option>
                  <option value="hangout">Hangout</option>
                  <option value="other">Other</option>
                </select>
              </label>
            </div>

            <label className="field full">
              <span>What happened?</span>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What did you talk about? How was it?"
                autoFocus
              />
            </label>

            <label className="field full">
              <span>Vibe (optional)</span>
              <input
                type="text"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                placeholder="warm, energizing, awkward…"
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
            tone="pink"
            onClick={handle}
            disabled={saving || !note.trim()}
          >
            {saving ? "Saving…" : "Log interaction"}
          </Button>
        </footer>
      </div>
    </div>
  );
}