import {
  BookOpen,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  Flame,
  Grid3X3,
  Languages,
  Layers,
  Library,
  List,
  Search,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  daysSinceLastPractice,
  getLastPracticedDate,
  getStaleness,
  getTotalPracticeMinutes,
  practiceStreak,
} from "../../lib/utils";
import { useSetting } from "../../hooks/useSettings";
import AddMenuButton from "../shared/AddMenuButton";
import AiImportPreview from "../shared/AiImportPreview";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";
import ProgressBar from "../shared/ProgressBar";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";
import { buildQueue, countDue } from "../../lib/spacedRepetition";
import ReviewSessionModal from "../grow/ReviewSessionModal";
import WordOfDayCard from "../grow/WordOfDayCard";

// ─── Configuration ─────────────────────────

const TYPE_TABS = [
  { key: "all", label: "All" },
  { key: "skill", label: "Skills", icon: Sparkles },
  { key: "cooking", label: "Recipes", icon: ChefHat },
  { key: "vocabulary", label: "Vocabulary", icon: Languages },
  { key: "flashcard", label: "Flashcards", icon: Layers },
  { key: "knowledge", label: "Knowledge", icon: Library },
];

// Meta for each type — used for sub-headers and compression logic
const TYPE_META = {
  skill:       { label: "Skills",     icon: Sparkles, plural: "skills",   compress: false },
  cooking:     { label: "Recipes",    icon: ChefHat,  plural: "recipes",  compress: false },
  knowledge:   { label: "Knowledge",  icon: Library,  plural: "topics",   compress: false },
  vocabulary:  { label: "Vocabulary", icon: Languages,plural: "words",    compress: true  },
  flashcard:   { label: "Flashcards", icon: Layers,   plural: "cards",    compress: true  },
};

// Threshold above which vocab/flashcards get compressed into chip previews.
// Below or equal → render as normal cards.
const COMPRESSION_THRESHOLD = 12;

// Ordering of type sub-headers within a status section
const TYPE_RENDER_ORDER = ["skill", "cooking", "knowledge", "vocabulary", "flashcard"];

const STATUS_ORDER = [
  { key: "learning", label: "Currently learning", emoji: "🌱" },
  { key: "want to", label: "Want to learn", emoji: "📋" },
  { key: "know it", label: "Mastered", emoji: "✅" },
  { key: "mastered", label: "Mastered", emoji: "✅" },
  { key: "on hold", label: "On hold", emoji: "⏸️" },
  { key: "dropped", label: "Dropped", emoji: "❌" },
];

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "learning", label: "Currently learning" },
  { value: "want to", label: "Want to learn" },
  { value: "know it", label: "Know it well" },
  { value: "mastered", label: "Mastered" },
  { value: "on hold", label: "On hold" },
  { value: "dropped", label: "Dropped" },
];

const SORT_OPTIONS = [
  { value: "recent", label: "Recently updated" },
  { value: "practiced", label: "Recently practiced" },
  { value: "stale", label: "Most stale first" },
  { value: "progress", label: "Progress (high → low)" },
  { value: "title", label: "Title A → Z" },
  { value: "added", label: "Recently added" },
];

const ADD_OPTIONS = [
  { value: "skill", label: "Skill" },
  { value: "cooking", label: "Recipe" },
  { value: "vocabulary", label: "Vocabulary word" },
  { value: "flashcard", label: "Flashcard" },
  { value: "knowledge", label: "Knowledge topic" },
];

// Default fallback if setting is unavailable
const STALE_THRESHOLD_DAYS = 30;

// ─── Component ─────────────────────────

export default function GrowView({ items, onAdd, onEdit, onPatch, onArchive }) {
  const navigate = useNavigate();
  const staleThresholdDays = useSetting("grow_stale_days", 30);
  const showWordOfDay = useSetting("notif_wod_enabled", true);
  const wodLanguage = useSetting("ai_wod_language", "english");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recent");
  const [viewMode, setViewMode] = useState("grid");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState({});
  
  
  const queryClient = useQueryClient();

  const activeItems = items.filter((i) => !i.isArchived);

  // ─── Type filter ─────────────────────────
  const typeFiltered = useMemo(() => {
    if (typeFilter === "all") return activeItems;
    return activeItems.filter((i) => i.type === typeFilter);
  }, [activeItems, typeFilter]);

  // ─── Status filter ─────────────────────────
  const statusFiltered = useMemo(() => {
    if (statusFilter === "all") return typeFiltered;
    return typeFiltered.filter((i) => i.status === statusFilter);
  }, [typeFiltered, statusFilter]);

  // ─── Search ─────────────────────────
  const searched = useMemo(() => {
    if (!search.trim()) return statusFiltered;
    const q = search.trim().toLowerCase();
    return statusFiltered.filter((i) => {
      if (i.title.toLowerCase().includes(q)) return true;
      if ((i.note ?? "").toLowerCase().includes(q)) return true;
      if ((i.tags ?? []).some((t) => t.toLowerCase().includes(q))) return true;
      const d = i.details ?? {};
      if ((d.meaning ?? "").toLowerCase().includes(q)) return true;
      if ((d.back ?? "").toLowerCase().includes(q)) return true;
      if ((d.deck ?? "").toLowerCase().includes(q)) return true;
      if ((d.cuisine ?? "").toLowerCase().includes(q)) return true;
      if ((d.category ?? "").toLowerCase().includes(q)) return true;
      return false;
    });
  }, [statusFiltered, search]);

  // ─── Sort ─────────────────────────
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
      case "stale":
        copy.sort((a, b) => {
          const as = getStaleness(a, staleThresholdDays).daysSince ?? -1;
          const bs = getStaleness(b, staleThresholdDays).daysSince ?? -1;
          return bs - as;
        });
        break;
      case "progress":
        copy.sort(
          (a, b) => (b.details?.progress ?? 0) - (a.details?.progress ?? 0),
        );
        break;
      case "title":
        copy.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "added":
        copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      case "recent":
      default:
        copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return copy;
  }, [searched, sort, staleThresholdDays]);

  // ─── Grouping ─────────────────────────
  const grouped = useMemo(() => {
    if (statusFilter !== "all") return null;

    // Special: Flashcards tab → group by deck
    if (typeFilter === "flashcard") {
      const deckMap = new Map();
      const noDeck = [];
      for (const item of sorted) {
        const deck = item.details?.deck?.trim();
        if (deck) {
          if (!deckMap.has(deck)) deckMap.set(deck, []);
          deckMap.get(deck).push(item);
        } else {
          noDeck.push(item);
        }
      }
      return { mode: "deck", byDeck: deckMap, noDeck };
    }

    // Default: group by status. Stale first.
    const statusMap = new Map();
    for (const s of STATUS_ORDER) {
      if (!statusMap.has(s.key)) statusMap.set(s.key, []);
    }
    const stale = [];
    const other = [];

    for (const item of sorted) {
      const staleness = getStaleness(item, staleThresholdDays);
      const isStale =
        staleness.stale &&
        item.status !== "know it" &&
        item.status !== "mastered" &&
        item.status !== "dropped";

      if (isStale) {
        stale.push(item);
        continue;
      }

      const bucket = statusMap.get(item.status);
      if (bucket) bucket.push(item);
      else other.push(item);
    }

    return { mode: "status", map: statusMap, stale, other };
  }, [sorted, statusFilter, typeFilter, staleThresholdDays]);

  // ─── Stats ─────────────────────────
  const stats = useMemo(() => {
    const typeCounts = new Map();
    for (const item of activeItems) {
      typeCounts.set(item.type, (typeCounts.get(item.type) ?? 0) + 1);
    }
    const learning = activeItems.filter((i) => i.status === "learning").length;
    const mastered = activeItems.filter(
      (i) => i.status === "know it" || i.status === "mastered",
    ).length;
    const staleCount = activeItems.filter(
      (i) =>
        getStaleness(i, staleThresholdDays).stale &&
        i.status !== "know it" &&
        i.status !== "mastered" &&
        i.status !== "dropped",
    ).length;

    return {
      total: activeItems.length,
      typeCounts,
      learning,
      mastered,
      stale: staleCount,
    };
  }, [activeItems, staleThresholdDays]);

  // ─── Practice streaks (top 3) ─────────────────────────
  const topStreaks = useMemo(() => {
    return activeItems
      .filter((i) =>
        ["skill", "cooking"].includes(i.type) &&
        (i.details?.practiceLog?.length ?? 0) > 0,
      )
      .map((i) => ({ item: i, streak: practiceStreak(i) }))
      .filter((s) => s.streak > 0)
      .sort((a, b) => b.streak - a.streak)
      .slice(0, 3);
  }, [activeItems]);

  // ─── Callbacks ─────────────────────────
  function jumpToType(type) {
    setTypeFilter(type);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <SectionIntro
        eyebrow="Grow in your own way"
        title="Stay curious. Keep the receipts."
        section="grow"
        right={
          <AddMenuButton
            section="grow"
            primary="skill"
            options={ADD_OPTIONS}
            onSelect={(type) => onAdd(type)}
          />
        }
      />

      {/* ─── Word of the day (only on Vocab tab or All tab) ─── */}
      {showWordOfDay && (typeFilter === "all" || typeFilter === "vocabulary") && (
        <WordOfDayCard
          language={wodLanguage}
          onAddWord={async (wordData) => {
            try {
              const res = await fetch(
                `${import.meta.env.VITE_API_URL}/items`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    section: "grow",
                    type: "vocabulary",
                    title: wordData.title,
                    note: wordData.meaning,
                    status: "learning",
                    details: {
                      meaning: wordData.meaning,
                      pronunciation: wordData.pronunciation,
                      example: wordData.example,
                      etymology: wordData.etymology,
                      wordType: wordData.wordType,
                      language: wordData.language,
                      review: {
                        interval: 0,
                        ease: 2.5,
                        reps: 0,
                        lapses: 0,
                        nextDueDate: null,
                        lastReviewedDate: null,
                      },
                    },
                  }),
                },
              );
              if (!res.ok) throw new Error();
            } catch {
              alert("Could not add word");
            }
          }}
        />
      )}

      {/* ─── Stats bar ─── */}
      <div className="grow-stats">
        <div className="grow-stat">
          <b>{stats.total}</b>
          <small>total</small>
        </div>
        <div className="grow-stat">
          <b>{stats.learning}</b>
          <small>learning now</small>
        </div>
        <div className="grow-stat">
          <b>{stats.mastered}</b>
          <small>mastered</small>
        </div>
        {stats.stale > 0 && (
          <div className="grow-stat grow-stat-warn">
            <b>{stats.stale}</b>
            <small>stale ({staleThresholdDays}d+)</small>
          </div>
        )}
        {Array.from(stats.typeCounts.entries()).map(([type, count]) => (
          <div key={type} className="grow-stat grow-stat-type">
            <b>{count}</b>
            <small>{TYPE_META[type]?.plural ?? `${type}s`}</small>
          </div>
        ))}
      </div>

      {/* ─── Review due banner ─── */}
      {(() => {
        const due = countDue(activeItems);
        if (due.total === 0) return null;
        return (
          <div className="grow-review-banner">
            <div className="grow-review-banner-left">
              <span className="grow-review-icon">📖</span>
              <div>
                <strong>{due.total} card{due.total === 1 ? "" : "s"} due for review</strong>
                <small>
                  {due.vocab > 0 && `${due.vocab} vocab`}
                  {due.vocab > 0 && due.flash > 0 && " · "}
                  {due.flash > 0 && `${due.flash} flashcards`}
                </small>
              </div>
            </div>
            <button
              className="grow-review-start-btn"
              onClick={() => {
                setReviewFilter({});
                setReviewOpen(true);
              }}
            >
              Start review →
            </button>
          </div>
        );
      })()}

      {/* ─── Practice streaks strip ─── */}
      {topStreaks.length > 0 && (
        <div className="grow-streaks">
          <div className="grow-streaks-head">
            <Flame size={14} />
            <span className="eyebrow">Practice streaks</span>
          </div>
          <div className="grow-streaks-list">
            {topStreaks.map(({ item, streak }) => (
              <button
                key={item.id}
                className="grow-streak-chip"
                onClick={() => navigate(`/item/${item.id}`)}
                title={`${streak} days practicing ${item.title}`}
              >
                <span className="grow-streak-days">{streak}d</span>
                <span>{item.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Type tabs ─── */}
      <div className="grow-type-tabs">
        {TYPE_TABS.map((tab) => {
          const count =
            tab.key === "all"
              ? activeItems.length
              : stats.typeCounts.get(tab.key) ?? 0;
          if (tab.key !== "all" && count === 0) return null;
          return (
            <button
              key={tab.key}
              className={`grow-type-tab ${typeFilter === tab.key ? "is-active" : ""}`}
              onClick={() => setTypeFilter(tab.key)}
            >
              {tab.label}
              {count > 0 && <em>{count}</em>}
            </button>
          );
        })}
      </div>

      {/* ─── Toolbar ─── */}
      <div className="grow-toolbar">
        <div className="grow-search-bar">
          <Search size={13} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search titles, tags, decks, cuisines…"
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear">
              <X size={12} />
            </button>
          )}
        </div>

        <div className="grow-toolbar-controls">
          <div style={{ minWidth: 160 }}>
            <Dropdown
              options={STATUS_FILTER_OPTIONS}
              value={statusFilter}
              onChange={setStatusFilter}
              size="sm"
            />
          </div>
          <div style={{ minWidth: 160 }}>
            <Dropdown
              options={SORT_OPTIONS}
              value={sort}
              onChange={setSort}
              size="sm"
            />
          </div>
          <div className="grow-view-toggle">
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
          title={search ? "No matches." : "Your atlas begins here."}
          copy={
            search
              ? "Try different search terms."
              : "Add skills, recipes, words, cards, or curiosity threads."
          }
          section="grow"
          onAdd={() => onAdd("skill")}
        />
      ) : grouped?.mode === "deck" ? (
        // ─── Flashcards tab: deck grouping ───
        <div className="grow-sections">
          {/* ─── Generate flashcards button (Flashcards tab only) ─── */}
          {typeFilter === "flashcard" && (
            <GenerateFlashcardsButton onRefresh={() => queryClient.invalidateQueries({ queryKey: ["items"] })} />
          )}

          {Array.from(grouped.byDeck.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([deck, list]) => {
              const deckQueue = buildQueue(activeItems, { type: "flashcard", deck });
              return (
                <div key={`deck-wrap-${deck}`} className="grow-deck-wrap">
                  {deckQueue.length > 0 && (
                    <button
                      className="grow-deck-study-btn"
                      onClick={() => {
                        setReviewFilter({ type: "flashcard", deck });
                        setReviewOpen(true);
                      }}
                    >
                      📖 Study "{deck}" · {deckQueue.length} due
                    </button>
                  )}
                  <StatusSection
                    label={`📚 ${deck}`}
                    count={list.length}
                    items={list}
                    viewMode={viewMode}
                    onEdit={onEdit}
                    onPatch={onPatch}
                    navigate={navigate}
                    typeFilter={typeFilter}
                    onJumpToType={jumpToType}
                    staleThresholdDays={staleThresholdDays}
                  />
                </div>
              );
            })}
          {grouped.noDeck.length > 0 && (
            <StatusSection
              label="🗂 No deck"
              count={grouped.noDeck.length}
              items={grouped.noDeck}
              viewMode={viewMode}
              onEdit={onEdit}
              onPatch={onPatch}
              navigate={navigate}
              typeFilter={typeFilter}
              onJumpToType={jumpToType}
              staleThresholdDays={staleThresholdDays}
            />
          )}
        </div>
      ) : grouped?.mode === "status" ? (
        // ─── Status grouping ───
        <div className="grow-sections">
          {grouped.stale.length > 0 && (
            <StatusSection
              label={`⏰ Not touched in ${staleThresholdDays}+ days`}
              count={grouped.stale.length}
              items={grouped.stale}
              viewMode={viewMode}
              onEdit={onEdit}
              onPatch={onPatch}
              navigate={navigate}
              typeFilter={typeFilter}
              onJumpToType={jumpToType}
              tone="warn"
              staleThresholdDays={staleThresholdDays}
            />
          )}

          {STATUS_ORDER.map((statusDef) => {
            const list = grouped.map.get(statusDef.key) ?? [];
            if (list.length === 0) return null;
            if (
              statusDef.key === "mastered" &&
              (grouped.map.get("know it") ?? []).length > 0
            ) {
              return null;
            }
            return (
              <StatusSection
                key={statusDef.key}
                label={`${statusDef.emoji} ${statusDef.label}`}
                count={list.length}
                items={list}
                viewMode={viewMode}
                onEdit={onEdit}
                onPatch={onPatch}
                navigate={navigate}
                typeFilter={typeFilter}
                onJumpToType={jumpToType}
                staleThresholdDays={staleThresholdDays}
              />
            );
          })}

          {grouped.other.length > 0 && (
            <StatusSection
              label="Other"
              count={grouped.other.length}
              items={grouped.other}
              viewMode={viewMode}
              onEdit={onEdit}
              onPatch={onPatch}
              navigate={navigate}
              typeFilter={typeFilter}
              onJumpToType={jumpToType}
              staleThresholdDays={staleThresholdDays}
            />
          )}
        </div>
      ) : (
        // ─── Flat list (status filter applied) ───
        <div className="grow-sections">
          {/* ─── Generate flashcards button (Flashcards tab only) ─── */}
          {typeFilter === "flashcard" && (
            <GenerateFlashcardsButton onRefresh={() => queryClient.invalidateQueries({ queryKey: ["items"] })} />
          )}
          <StatusSection
            label={`${sorted.length} results`}
            count={sorted.length}
            items={sorted}
            viewMode={viewMode}
            onEdit={onEdit}
            onPatch={onPatch}
            navigate={navigate}
            typeFilter={typeFilter}
            onJumpToType={jumpToType}
            staleThresholdDays={staleThresholdDays}
          />
        </div>
      )}

      <ReviewSessionModal
        open={reviewOpen}
        items={activeItems}
        filter={reviewFilter}
        onClose={() => setReviewOpen(false)}
      />
    </>
  );
}

// ─── StatusSection ─────────────────────────

function StatusSection({
  label,
  count,
  items,
  viewMode,
  onEdit,
  onPatch,
  navigate,
  typeFilter,
  onJumpToType,
  tone,
  staleThresholdDays,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const byType = useMemo(() => {
    if (typeFilter !== "all") return null;
    const map = new Map();
    for (const item of items) {
      if (!map.has(item.type)) map.set(item.type, []);
      map.get(item.type).push(item);
    }
    return map;
  }, [items, typeFilter]);

  return (
    <div className={`grow-section ${tone ? `grow-section-${tone}` : ""}`}>
      <button
        className="grow-section-head"
        onClick={() => setCollapsed(!collapsed)}
      >
        {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        <span>{label}</span>
        <em>{count}</em>
      </button>

      {!collapsed && (
        <>
          {byType ? (
            // ─── Sub-grouped by type ───
            <div className="grow-type-groups">
              {TYPE_RENDER_ORDER.filter((type) => byType.has(type)).map((type) => {
                const list = byType.get(type);
                const meta = TYPE_META[type];
                const shouldCompress =
                  meta?.compress && list.length > COMPRESSION_THRESHOLD;

                return (
                  <TypeSubGroup
                    key={type}
                    type={type}
                    items={list}
                    meta={meta}
                    viewMode={viewMode}
                    onEdit={onEdit}
                    onPatch={onPatch}
                    navigate={navigate}
                    compress={shouldCompress}
                    onJumpToType={onJumpToType}
                    staleThresholdDays={staleThresholdDays}
                  />
                );
              })}
              {/* Any unknown types (defensive) */}
              {Array.from(byType.keys())
                .filter((t) => !TYPE_RENDER_ORDER.includes(t))
                .map((type) => (
                  <TypeSubGroup
                    key={type}
                    type={type}
                    items={byType.get(type)}
                    meta={{ label: type, plural: `${type}s`, compress: false }}
                    viewMode={viewMode}
                    onEdit={onEdit}
                    onPatch={onPatch}
                    navigate={navigate}
                    compress={false}
                    onJumpToType={onJumpToType}
                    staleThresholdDays={staleThresholdDays}
                  />
                ))}
            </div>
          ) : (
            // ─── Flat: render items directly ───
            <div className={`grow-grid ${viewMode === "list" ? "grow-list-mode" : ""}`}>
              {items.map((item) => (
                <GrowCard
                  key={item.id}
                  item={item}
                  viewMode={viewMode}
                  onEdit={onEdit}
                  onPatch={onPatch}
                  navigate={navigate}
                  staleThresholdDays={staleThresholdDays}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── TypeSubGroup ─────────────────────────

function TypeSubGroup({
  type,
  items,
  meta,
  viewMode,
  onEdit,
  onPatch,
  navigate,
  compress,
  onJumpToType,
  staleThresholdDays,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const Icon = meta?.icon;

  return (
    <div className="grow-type-subgroup">
      <button
        className="grow-type-subheader"
        onClick={() => setCollapsed(!collapsed)}
      >
        {collapsed ? <ChevronRight size={11} /> : <ChevronDown size={11} />}
        {Icon && <Icon size={12} className="grow-type-subheader-icon" />}
        <span>{meta?.label ?? type}</span>
        <em>{items.length}</em>
        {compress && (
          <span
            className="grow-subheader-showall"
            onClick={(e) => {
              e.stopPropagation();
              onJumpToType(type);
            }}
          >
            Show all →
          </span>
        )}
      </button>

      {!collapsed && (
        <>
          {compress ? (
            <CompressedPreview
              type={type}
              items={items}
              navigate={navigate}
              onJumpToType={onJumpToType}
            />
          ) : (
            <div className={`grow-grid ${viewMode === "list" ? "grow-list-mode" : ""}`}>
              {items.map((item) => (
                <GrowCard
                  key={item.id}
                  item={item}
                  viewMode={viewMode}
                  onEdit={onEdit}
                  onPatch={onPatch}
                  navigate={navigate}
                  staleThresholdDays={staleThresholdDays}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── CompressedPreview ─────────────────────────

const PREVIEW_LIMIT = 10;

function CompressedPreview({ type, items, navigate, onJumpToType }) {
  const preview = items.slice(0, PREVIEW_LIMIT);
  const remaining = items.length - preview.length;

  return (
    <div className="grow-compressed">
      {preview.map((item) => (
        <button
          key={item.id}
          className={`grow-compressed-chip grow-compressed-${type}`}
          onClick={() => navigate(`/item/${item.id}`)}
          title={getPreviewTitle(item)}
        >
          {getPreviewText(item)}
        </button>
      ))}
      {remaining > 0 && (
        <button
          className="grow-compressed-more"
          onClick={() => onJumpToType(type)}
        >
          + {remaining} more
        </button>
      )}
    </div>
  );
}

function getPreviewText(item) {
  if (item.type === "vocabulary") return item.title;
  if (item.type === "flashcard") {
    const front = item.title;
    return front.length > 40 ? front.slice(0, 40) + "…" : front;
  }
  return item.title;
}

function getPreviewTitle(item) {
  if (item.type === "vocabulary") {
    const d = item.details ?? {};
    return `${item.title} — ${d.meaning ?? item.note ?? ""}`;
  }
  if (item.type === "flashcard") {
    const d = item.details ?? {};
    return `Q: ${item.title}\nA: ${d.back ?? item.note ?? ""}`;
  }
  return item.title;
}

// ─── GrowCard router ─────────────────────────

function GrowCard(props) {
  switch (props.item.type) {
    case "skill":      return <SkillCard {...props} />;
    case "cooking":    return <RecipeCard {...props} />;
    case "vocabulary": return <VocabCard {...props} />;
    case "flashcard":  return <FlashcardCard {...props} />;
    case "knowledge":  return <KnowledgeCard {...props} />;
    default:           return <SkillCard {...props} />;
  }
}

function CardEditButton({ item, onEdit }) {
  return (
    <button
      className="grow-card-edit"
      onClick={(e) => {
        e.stopPropagation();
        onEdit(item);
      }}
      aria-label="Edit"
      title="Edit"
    >
      <Edit3 size={12} />
    </button>
  );
}

// ─── Skill card ─────────────────────────

function SkillCard({ item, viewMode, onEdit, navigate, staleThresholdDays }) {
  const d = item.details ?? {};
  const progress = Number(d.progress ?? 0);
  const confidence = Number(d.confidence ?? 0);
  const nextAction = d.nextAction;
  const level = d.level;
  const streak = practiceStreak(item);
  const daysSince = daysSinceLastPractice(item);
  const totalMinutes = getTotalPracticeMinutes(item);
  const totalHours = totalMinutes > 0 ? (totalMinutes / 60).toFixed(1) : null;
  const isStale = getStaleness(item, staleThresholdDays ?? STALE_THRESHOLD_DAYS).stale;

  if (viewMode === "list") {
    return (
      <div
        className={`grow-list-row ${isStale ? "is-stale" : ""}`}
        onClick={() => navigate(`/item/${item.id}`)}
      >
        <span className="grow-list-icon tone-violet-soft">
          <Sparkles size={13} />
        </span>
        <div className="grow-list-body">
          <div className="grow-list-title-row">
            <strong>{item.title}</strong>
            {level && <em className="grow-chip">{level}</em>}
            {d.category && <em className="grow-chip">{d.category}</em>}
          </div>
          <div className="grow-list-meta">
            <ProgressBar value={progress} tone="violet" size="thin" />
            <small>{progress}%</small>
            {confidence > 0 && (
              <span className="grow-list-confidence">
                <Star size={10} fill="currentColor" /> {confidence}/5
              </span>
            )}
            {streak > 0 && (
              <span className="grow-list-streak">
                <Flame size={10} /> {streak}d
              </span>
            )}
          </div>
          {nextAction && (
            <small className="grow-list-next">→ {nextAction}</small>
          )}
        </div>
        <CardEditButton item={item} onEdit={onEdit} />
      </div>
    );
  }

  return (
    <div
      className={`grow-card grow-card-skill ${isStale ? "is-stale" : ""}`}
      onClick={() => navigate(`/item/${item.id}`)}
    >
      <div className="grow-card-top">
        <StatusPill tone={item.status === "know it" ? "success" : "neutral"}>
          {item.status}
        </StatusPill>
        <CardEditButton item={item} onEdit={onEdit} />
      </div>

      <h4>{item.title}</h4>

      <div className="grow-card-chips">
        {level && <em className="grow-chip">{level}</em>}
        {d.category && <em className="grow-chip">{d.category}</em>}
      </div>

      <div className="grow-card-progress">
        <ProgressBar value={progress} tone="violet" size="thin" />
        <small>{progress}% explored</small>
      </div>

      {confidence > 0 && (
        <div className="grow-card-confidence">
          {[1, 2, 3, 4, 5].map((n) => (
            <Star
              key={n}
              size={11}
              fill={n <= confidence ? "currentColor" : "none"}
              className={n <= confidence ? "on" : "off"}
            />
          ))}
        </div>
      )}

      {nextAction && (
        <div className="grow-card-next">
          <small>→ {nextAction}</small>
        </div>
      )}

      <div className="grow-card-foot">
        {streak > 0 && (
          <span className="grow-card-streak">
            <Flame size={10} /> {streak}d streak
          </span>
        )}
        {totalHours && (
          <span className="grow-card-time">
            <Clock size={10} /> {totalHours}h
          </span>
        )}
        {daysSince !== null && daysSince > 0 && (
          <span className={`grow-card-lastp ${isStale ? "is-warn" : ""}`}>
            {daysSince}d ago
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Recipe card ─────────────────────────

function RecipeCard({ item, viewMode, onEdit, navigate }) {
  const d = item.details ?? {};
  const rating = Number(d.rating ?? 0);
  const cookCount = (d.cookHistory ?? []).length;
  const avgCookRating =
    cookCount > 0
      ? (
          (d.cookHistory ?? [])
            .filter((c) => c.quality > 0)
            .reduce((s, c) => s + c.quality, 0) /
          Math.max(1, (d.cookHistory ?? []).filter((c) => c.quality > 0).length)
        ).toFixed(1)
      : null;
  const totalTime = (Number(d.prepTime) || 0) + (Number(d.cookTime) || 0);
  const poster = d.photoUrl;

  if (viewMode === "list") {
    return (
      <div
        className="grow-list-row"
        onClick={() => navigate(`/item/${item.id}`)}
      >
        {poster ? (
          <img src={poster} alt="" className="grow-list-thumb" loading="lazy" />
        ) : (
          <span className="grow-list-icon tone-amber-soft">
            <ChefHat size={13} />
          </span>
        )}
        <div className="grow-list-body">
          <div className="grow-list-title-row">
            <strong>{item.title}</strong>
            {d.cuisine && <em className="grow-chip">{d.cuisine}</em>}
            {d.difficulty && <em className="grow-chip">{d.difficulty}</em>}
          </div>
          <div className="grow-list-meta">
            {rating > 0 && (
              <span>
                <Star size={10} fill="currentColor" /> {rating}
              </span>
            )}
            {totalTime > 0 && <span>{totalTime} min</span>}
            {cookCount > 0 && <span>Cooked {cookCount}×</span>}
          </div>
        </div>
        <CardEditButton item={item} onEdit={onEdit} />
      </div>
    );
  }

  return (
    <div
      className="grow-card grow-card-recipe"
      onClick={() => navigate(`/item/${item.id}`)}
    >
      {poster && (
        <div className="grow-card-poster">
          <img src={poster} alt={item.title} loading="lazy" />
          {rating > 0 && (
            <span className="grow-card-poster-rating">
              <Star size={10} fill="currentColor" /> {rating}
            </span>
          )}
        </div>
      )}

      <div className="grow-card-top">
        <StatusPill tone={item.status === "know it" ? "success" : "neutral"}>
          {item.status}
        </StatusPill>
        <CardEditButton item={item} onEdit={onEdit} />
      </div>

      <h4>{item.title}</h4>

      <div className="grow-card-chips">
        {d.cuisine && <em className="grow-chip">{d.cuisine}</em>}
        {d.difficulty && <em className="grow-chip">{d.difficulty}</em>}
        {d.servings && <em className="grow-chip">serves {d.servings}</em>}
      </div>

      {rating > 0 && !poster && (
        <div className="grow-card-confidence">
          {[1, 2, 3, 4, 5].map((n) => (
            <Star
              key={n}
              size={11}
              fill={n <= rating ? "currentColor" : "none"}
              className={n <= rating ? "on" : "off"}
            />
          ))}
        </div>
      )}

      <div className="grow-card-foot">
        {totalTime > 0 && (
          <span>
            <Clock size={10} /> {totalTime}m
          </span>
        )}
        {cookCount > 0 && (
          <span>
            Cooked {cookCount}×
            {avgCookRating && ` · avg ${avgCookRating}`}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Vocabulary card ─────────────────────────

function VocabCard({ item, viewMode, onEdit, onPatch, navigate }) {
  const d = item.details ?? {};
  const isMastered = item.status === "mastered";

  if (viewMode === "list") {
    return (
      <div
        className="grow-list-row"
        onClick={() => navigate(`/item/${item.id}`)}
      >
        <span className="grow-list-icon tone-violet-soft">
          <Languages size={13} />
        </span>
        <div className="grow-list-body">
          <div className="grow-list-title-row">
            <strong>{item.title}</strong>
            {d.pronunciation && <em className="pronunciation">{d.pronunciation}</em>}
            {d.language && d.language !== "english" && (
              <em className="grow-chip">{d.language}</em>
            )}
            {d.wordType && <em className="grow-chip">{d.wordType}</em>}
          </div>
          <div className="grow-list-meta">
            <small>{d.meaning || item.note}</small>
          </div>
        </div>
        <button
          className={isMastered ? "vocab-master-btn mastered" : "vocab-master-btn"}
          onClick={(e) => {
            e.stopPropagation();
            onPatch(item.id, {
              status: isMastered ? "learning" : "mastered",
            });
          }}
        >
          {isMastered ? "✓" : "Master"}
        </button>
        <CardEditButton item={item} onEdit={onEdit} />
      </div>
    );
  }

  return (
    <div
      className="grow-card grow-card-vocab"
      onClick={() => navigate(`/item/${item.id}`)}
    >
      <div className="grow-card-top">
        {d.language && d.language !== "english" ? (
          <em className="grow-chip">{d.language}</em>
        ) : (
          <span />
        )}
        <CardEditButton item={item} onEdit={onEdit} />
      </div>

      <h4 className="grow-card-word">{item.title}</h4>
      {d.pronunciation && (
        <em className="pronunciation">{d.pronunciation}</em>
      )}
      {d.wordType && <em className="grow-chip grow-chip-inline">{d.wordType}</em>}

      <p className="grow-card-meaning">{d.meaning || item.note}</p>

      {d.example && (
        <p className="grow-card-example">"{d.example}"</p>
      )}

      <div className="grow-card-foot">
        <button
          className={isMastered ? "vocab-master-btn mastered" : "vocab-master-btn"}
          onClick={(e) => {
            e.stopPropagation();
            onPatch(item.id, {
              status: isMastered ? "learning" : "mastered",
            });
          }}
        >
          {isMastered ? "✓ Mastered" : "Mark mastered"}
        </button>
      </div>
    </div>
  );
}

// ─── Flashcard card ─────────────────────────

function FlashcardCard({ item, viewMode, onEdit, navigate }) {
  const d = item.details ?? {};
  const back = d.back ?? item.note;
  const isMastered = item.status === "mastered";
  const reviewData = d.review ?? {};
  const dueDate = reviewData.nextDueDate;

  if (viewMode === "list") {
    return (
      <div
        className="grow-list-row"
        onClick={() => navigate(`/item/${item.id}`)}
      >
        <span className="grow-list-icon tone-violet-soft">
          <Layers size={13} />
        </span>
        <div className="grow-list-body">
          <div className="grow-list-title-row">
            <strong>{item.title}</strong>
            {d.deck && <em className="grow-chip">{d.deck}</em>}
            {d.category && <em className="grow-chip">{d.category}</em>}
          </div>
          <div className="grow-list-meta">
            <small>{back?.slice(0, 80)}{back?.length > 80 && "…"}</small>
          </div>
        </div>
        <CardEditButton item={item} onEdit={onEdit} />
      </div>
    );
  }

  return (
    <div
      className="grow-card grow-card-flashcard"
      onClick={() => navigate(`/item/${item.id}`)}
    >
      <div className="grow-card-top">
        {d.deck ? (
          <em className="grow-chip">{d.deck}</em>
        ) : (
          <em className="grow-chip">{d.category ?? "card"}</em>
        )}
        <CardEditButton item={item} onEdit={onEdit} />
      </div>

      <div className="grow-card-flash-front">
        <small className="grow-card-flash-label">Front</small>
        <p>{item.title}</p>
      </div>

      <div className="grow-card-flash-back">
        <small className="grow-card-flash-label">Back</small>
        <p>{back}</p>
      </div>

      <div className="grow-card-foot">
        {d.difficulty && (
          <em className="grow-chip">{d.difficulty}</em>
        )}
        {isMastered && <span>✓ Mastered</span>}
        {dueDate && !isMastered && (
          <span>Due: {dueDate}</span>
        )}
      </div>
    </div>
  );
}

// ─── Knowledge card ─────────────────────────

function KnowledgeCard({ item, viewMode, onEdit, navigate }) {
  const d = item.details ?? {};
  const links = Array.isArray(d.links) ? d.links : d.link ? [{ url: d.link }] : [];
  const threads = d.threads ?? [];
  const journalCount = (d.journalEntries ?? []).length;

  if (viewMode === "list") {
    return (
      <div
        className="grow-list-row"
        onClick={() => navigate(`/item/${item.id}`)}
      >
        <span className="grow-list-icon tone-violet-soft">
          <Library size={13} />
        </span>
        <div className="grow-list-body">
          <div className="grow-list-title-row">
            <strong>{item.title}</strong>
          </div>
          <div className="grow-list-meta">
            <small>{item.note?.slice(0, 100) || "No notes yet."}</small>
            {threads.length > 0 && <em>{threads.length} threads</em>}
            {journalCount > 0 && <em>{journalCount} entries</em>}
          </div>
        </div>
        <CardEditButton item={item} onEdit={onEdit} />
      </div>
    );
  }

  return (
    <div
      className="grow-card grow-card-knowledge"
      onClick={() => navigate(`/item/${item.id}`)}
    >
      <div className="grow-card-top">
        <span className="knowledge-glyph">✦</span>
        <CardEditButton item={item} onEdit={onEdit} />
      </div>

      <h4>{item.title}</h4>

      <p className="grow-card-knowledge-note">
        {item.note?.slice(0, 140) || "A thread to pull when you have time."}
        {item.note?.length > 140 && "…"}
      </p>

      {threads.length > 0 && (
        <div className="grow-card-threads">
          <small>Threads:</small>
          <div>
            {threads.slice(0, 3).map((t, i) => {
              const text = typeof t === "string" ? t : t.text;
              return (
                <span key={i} className="grow-thread-chip">
                  {text}
                </span>
              );
            })}
            {threads.length > 3 && (
              <span className="grow-thread-chip more">
                +{threads.length - 3}
              </span>
            )}
          </div>
        </div>
      )}

      {d.nextAction && (
        <div className="grow-card-next">
          <small>→ {d.nextAction}</small>
        </div>
      )}

      <div className="grow-card-foot">
        {links.length > 0 && <span>{links.length} link{links.length === 1 ? "" : "s"}</span>}
        {journalCount > 0 && <span>{journalCount} journal</span>}
      </div>
    </div>
  );
}

// ─── Generate Flashcards via AI ─────────────

function GenerateFlashcardsButton({ onRefresh }) {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("");
  const [deck, setDeck] = useState("");
  const [count, setCount] = useState("10");
  const [loading, setLoading] = useState(false);
  const [cards, setCards] = useState(null);
  const [error, setError] = useState(null);

  async function generate() {
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const API = import.meta.env.VITE_API_URL;
      const res = await fetch(`${API}/ai/daybook/flashcards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          count: Number(count) || 10,
          deck: deck.trim() || undefined,
        }),
      });
      if (!res.ok) throw new Error("Generation failed");
      const data = await res.json();
      setCards(data.cards ?? []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function importCards(selectedCards) {
    const API = import.meta.env.VITE_API_URL;
    for (const card of selectedCards) {
      await fetch(`${API}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "grow",
          type: "flashcard",
          title: card.data.front,
          note: card.data.back,
          status: "learning",
          details: {
            back: card.data.back,
            category: "concept",
            deck: deck.trim() || undefined,
            difficulty: "medium",
            review: {
              interval: 0,
              ease: 2.5,
              reps: 0,
              lapses: 0,
              nextDueDate: null,
              lastReviewedDate: null,
            },
          },
        }),
      });
    }
    onRefresh?.();
  }

  if (!open) {
    return (
      <button className="grow-generate-flashcards-btn" onClick={() => setOpen(true)}>
        <Sparkles size={13} /> Generate flashcards with AI
      </button>
    );
  }

  return (
    <>
      <div className="grow-generate-panel">
        <div className="grow-generate-panel-head">
          <Sparkles size={14} />
          <strong>Generate flashcards</strong>
          <button onClick={() => setOpen(false)} className="grow-generate-close">
            <X size={13} />
          </button>
        </div>

        <div className="grow-generate-form">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic (e.g. Newton's laws, React hooks, Spanish verbs)"
            className="grow-generate-input"
          />
          <div className="grow-generate-row">
            <input
              value={deck}
              onChange={(e) => setDeck(e.target.value)}
              placeholder="Deck name (optional)"
              className="grow-generate-input"
            />
            <input
              type="number"
              min="1"
              max="20"
              value={count}
              onChange={(e) => setCount(e.target.value)}
              placeholder="Count"
              className="grow-generate-count"
            />
            <button
              className="grow-generate-go"
              onClick={generate}
              disabled={loading || !topic.trim()}
            >
              {loading ? "Generating…" : "Generate"}
            </button>
          </div>
        </div>

        {error && <p className="ai-panel-error">{error}</p>}
      </div>

      {cards && cards.length > 0 && (
        <AiImportPreview
          title={`Import ${cards.length} flashcards`}
          items={cards.map((c) => ({
            label: c.front,
            sublabel: c.back,
            data: c,
          }))}
          onImport={importCards}
          onClose={() => setCards(null)}
          tone="violet"
        />
      )}
    </>
  );
}