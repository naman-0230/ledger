import {
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  Filter,
  Gift,
  Grid3X3,
  Image as ImageIcon,
  List,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AddMenuButton from "../shared/AddMenuButton";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";
import { useSetting } from "../../hooks/useSettings";
import { daysSinceDate, formatMoney, todayISO } from "../../lib/utils";
import ReceivedFinanceModal from "../shared/ReceivedFinanceModal";

// ─── Config ─────────────────────────

const TYPE_TABS = [
  { key: "all", label: "All", icon: ShoppingBag },
  { key: "wish", label: "General", icon: Sparkles },
  { key: "clothes", label: "Closet", icon: ShoppingBag },
  { key: "skincare", label: "Skincare", icon: Sparkles },
];

const PRIORITY_META = {
  must:    { label: "Must-have",     order: 0, color: "danger",  emoji: "🔥" },
  high:    { label: "High priority", order: 1, color: "warm",    emoji: "⭐" },
  medium:  { label: "Medium",        order: 2, color: "neutral", emoji: "" },
  someday: { label: "Someday",       order: 3, color: "muted",   emoji: "" },
};

const CLOTHES_CATEGORIES = ["upper", "lower", "shoes", "accessories"];
const CLOTHES_CAT_LABELS = {
  upper: "Upper wear",
  lower: "Lower wear",
  shoes: "Shoes",
  accessories: "Accessories",
};

const SORT_OPTIONS = [
  { value: "recent", label: "Recently added" },
  { value: "priority", label: "Priority (must first)" },
  { value: "price-low", label: "Price low → high" },
  { value: "price-high", label: "Price high → low" },
  { value: "name", label: "Name A → Z" },
  { value: "oldest", label: "Oldest saved" },
];

const PRIORITY_FILTER_OPTIONS = [
  { value: "all", label: "All priorities" },
  { value: "must", label: "Must-have only" },
  { value: "high", label: "High priority" },
  { value: "medium", label: "Medium" },
  { value: "someday", label: "Someday" },
];

const ADD_OPTIONS = [
  { value: "wish", label: "General item" },
  { value: "clothes", label: "Clothes" },
  { value: "skincare", label: "Skincare / cosmetics" },
];

// Default fallback if setting is unavailable
const IMPULSE_THRESHOLD_DAYS = 30;

// ─── Helpers ─────────────────────────

function getPriority(item) {
  const p = item.details?.priority;
  return PRIORITY_META[p] ? p : "someday";
}

function isRevisitDue(item) {
  const rd = item.details?.revisitDate;
  if (!rd) return false;
  return rd <= todayISO();
}

function isSittingLong(item, threshold = IMPULSE_THRESHOLD_DAYS) {
  if (item.status !== "want to") return false;
  const created = item.createdAt?.slice(0, 10);
  if (!created) return false;
  const days = daysSinceDate(created);
  return days !== null && days >= threshold;
}

function getPrimaryImage(item) {
  const d = item.details ?? {};
  if (Array.isArray(d.imageUrls) && d.imageUrls[0]) return d.imageUrls[0];
  if (d.imageUrl) return d.imageUrl;
  return null;
}

function getStatusSet(type) {
  if (type === "skincare") {
    return ["want to", "in progress", "finished", "dropped"];
  }
  return ["want to", "received", "dropped"];
}

// ─── Component ─────────────────────────

export default function WishlistView({ items, onAdd, onEdit, onPatch, onArchive }) {
  const navigate = useNavigate();
  const impulseThresholdDays = useSetting("wishlist_impulse_days", 30);
  const [typeFilter, setTypeFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recent");
  const [viewMode, setViewMode] = useState("grid");
    const [receiveFor, setReceiveFor] = useState(null);

  const activeItems = items.filter((i) => !i.isArchived);

  // Type filter
  const typeFiltered = useMemo(() => {
    if (typeFilter === "all") return activeItems;
    return activeItems.filter((i) => i.type === typeFilter);
  }, [activeItems, typeFilter]);

  // Priority filter
  const priorityFiltered = useMemo(() => {
    if (priorityFilter === "all") return typeFiltered;
    return typeFiltered.filter((i) => getPriority(i) === priorityFilter);
  }, [typeFiltered, priorityFilter]);

  // Status filter
  const statusFiltered = useMemo(() => {
    if (statusFilter === "all") return priorityFiltered;
    return priorityFiltered.filter((i) => i.status === statusFilter);
  }, [priorityFiltered, statusFilter]);

  // Search
  const searched = useMemo(() => {
    if (!search.trim()) return statusFiltered;
    const q = search.trim().toLowerCase();
    return statusFiltered.filter((i) => {
      if (i.title.toLowerCase().includes(q)) return true;
      if ((i.note ?? "").toLowerCase().includes(q)) return true;
      if ((i.tags ?? []).some((t) => t.toLowerCase().includes(q))) return true;
      const d = i.details ?? {};
      if ((d.brand ?? "").toLowerCase().includes(q)) return true;
      if ((d.category ?? "").toLowerCase().includes(q)) return true;
      if ((d.purpose ?? "").toLowerCase().includes(q)) return true;
      if ((d.color ?? "").toLowerCase().includes(q)) return true;
      if ((d.material ?? "").toLowerCase().includes(q)) return true;
      if ((d.seenAt ?? "").toLowerCase().includes(q)) return true;
      if ((d.keyIngredients ?? []).some((ing) => ing.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [statusFiltered, search]);

  // Sort
  const sorted = useMemo(() => {
    const copy = [...searched];
    switch (sort) {
      case "priority":
        copy.sort(
          (a, b) => PRIORITY_META[getPriority(a)].order - PRIORITY_META[getPriority(b)].order,
        );
        break;
      case "price-low":
        copy.sort((a, b) => Number(a.amount ?? Infinity) - Number(b.amount ?? Infinity));
        break;
      case "price-high":
        copy.sort((a, b) => Number(b.amount ?? 0) - Number(a.amount ?? 0));
        break;
      case "name":
        copy.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "oldest":
        copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        break;
      case "recent":
      default:
        copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return copy;
  }, [searched, sort]);

  // Impulse-control + revisit-due (always computed from full active set, ignores filters)
  const sittingLong = useMemo(
    () => activeItems.filter((i) => isSittingLong(i, impulseThresholdDays)),
    [activeItems, impulseThresholdDays],
  );
  const revisitDue = useMemo(
    () =>
      activeItems.filter(
        (i) => isRevisitDue(i) && i.status === "want to",
      ),
    [activeItems],
  );

  // Received this year (celebration section)
  const receivedThisYear = useMemo(() => {
    const yearStart = new Date(new Date().getFullYear(), 0, 1)
      .toISOString()
      .slice(0, 10);
    return activeItems.filter((i) => {
      const rd = i.details?.receivedDate;
      const isReceivedStatus = i.status === "received" || i.status === "in progress" || i.status === "finished";
      if (!isReceivedStatus) return false;
      const dateToCheck = rd ?? i.updatedAt?.slice(0, 10);
      return dateToCheck && dateToCheck >= yearStart;
    });
  }, [activeItems]);

  // Grouped display when no filters override
  const grouped = useMemo(() => {
    if (statusFilter !== "all" || priorityFilter !== "all") return null;

    // ── Clothes-specific grouping (by clothing category) ──
    if (typeFilter === "clothes") {
      const byCategory = new Map();
      for (const cat of CLOTHES_CATEGORIES) byCategory.set(cat, []);
      const other = [];
      for (const item of sorted) {
        const cat = item.details?.category;
        if (byCategory.has(cat)) byCategory.get(cat).push(item);
        else other.push(item);
      }
      return { mode: "clothes-category", byCategory, other };
    }

    // ── Skincare grouping (by status buckets) ──
    if (typeFilter === "skincare") {
      const map = new Map([
        ["in progress", []],
        ["want to", []],
        ["finished", []],
        ["dropped", []],
      ]);
      for (const item of sorted) {
        const bucket = map.get(item.status);
        if (bucket) bucket.push(item);
      }
      return { mode: "skincare-status", map };
    }

    // ── Default (all / general): group by status ──
    const statusMap = new Map();
    for (const s of getStatusSet("wish")) statusMap.set(s, []);
    const other = [];
    for (const item of sorted) {
      const bucket = statusMap.get(item.status);
      if (bucket) bucket.push(item);
      else other.push(item);
    }
    return { mode: "status", map: statusMap, other };
  }, [sorted, typeFilter, statusFilter, priorityFilter]);

  // Stats
  const stats = useMemo(() => {
    const wantTo = activeItems.filter((i) => i.status === "want to").length;
    const totalValue = activeItems
      .filter((i) => i.status === "want to")
      .reduce((s, i) => s + Number(i.amount ?? 0), 0);
    const gifts = activeItems.filter((i) => i.details?.isGift).length;

    return {
      total: activeItems.length,
      wantTo,
      totalValue,
      currency: activeItems[0]?.currency ?? "INR",
      receivedThisYear: receivedThisYear.length,
      gifts,
      sittingLong: sittingLong.length,
      revisitDue: revisitDue.length,
    };
  }, [activeItems, receivedThisYear, sittingLong, revisitDue]);

  const typeCounts = useMemo(() => {
    const map = new Map();
    for (const item of activeItems) {
      map.set(item.type, (map.get(item.type) ?? 0) + 1);
    }
    return map;
  }, [activeItems]);

  // Dynamic status filter options based on active type
  const statusFilterOptions = useMemo(() => {
    const set = new Set();
    if (typeFilter === "all") {
      set.add("want to");
      set.add("received");
      set.add("in progress");
      set.add("finished");
      set.add("dropped");
    } else {
      getStatusSet(typeFilter).forEach((s) => set.add(s));
    }
    return [
      { value: "all", label: "All statuses" },
      ...Array.from(set).map((s) => ({
        value: s,
        label: s.charAt(0).toUpperCase() + s.slice(1),
      })),
    ];
  }, [typeFilter]);

  return (
    <>
      <SectionIntro
        eyebrow="A considered list"
        title="Want it. Save it. Revisit it."
        section="wishlist"
        right={
          <AddMenuButton
            section="wishlist"
            primary="wish"
            options={ADD_OPTIONS}
            onSelect={(type) => onAdd(type)}
          />
        }
      />

      {/* ─── Stats bar ─── */}
      <div className="wish-stats">
        <div className="wish-stat">
          <b>{stats.total}</b>
          <small>total</small>
        </div>
        <div className="wish-stat">
          <b>{stats.wantTo}</b>
          <small>want to buy</small>
        </div>
        {stats.totalValue > 0 && (
          <div className="wish-stat wish-stat-value">
            <b>{formatMoney(stats.totalValue, stats.currency)}</b>
            <small>list value</small>
          </div>
        )}
        {stats.receivedThisYear > 0 && (
          <div className="wish-stat wish-stat-good">
            <b>{stats.receivedThisYear}</b>
            <small>received this year</small>
          </div>
        )}
        {stats.gifts > 0 && (
          <div className="wish-stat wish-stat-gift">
            <b>{stats.gifts}</b>
            <small>gifts tracked</small>
          </div>
        )}
        {stats.sittingLong > 0 && (
          <div className="wish-stat wish-stat-warn">
            <b>{stats.sittingLong}</b>
            <small>sitting {impulseThresholdDays}d+</small>
          </div>
        )}
        {stats.revisitDue > 0 && (
          <div className="wish-stat wish-stat-info">
            <b>{stats.revisitDue}</b>
            <small>ready to revisit</small>
          </div>
        )}
      </div>

      {/* ─── Type tabs ─── */}
      <div className="wish-type-tabs">
        {TYPE_TABS.map((tab) => {
          const count =
            tab.key === "all" ? activeItems.length : typeCounts.get(tab.key) ?? 0;
          if (tab.key !== "all" && count === 0) return null;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              className={`wish-type-tab ${typeFilter === tab.key ? "is-active" : ""}`}
              onClick={() => setTypeFilter(tab.key)}
            >
              <Icon size={12} />
              {tab.label}
              {count > 0 && <em>{count}</em>}
            </button>
          );
        })}
      </div>

      {/* ─── Toolbar ─── */}
      <div className="wish-toolbar">
        <div className="wish-search-bar">
          <Search size={13} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search titles, brands, categories, notes…"
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear">
              <X size={12} />
            </button>
          )}
        </div>

        <div className="wish-toolbar-controls">
          <div style={{ minWidth: 150 }}>
            <Dropdown
              options={PRIORITY_FILTER_OPTIONS}
              value={priorityFilter}
              onChange={setPriorityFilter}
              size="sm"
            />
          </div>
          <div style={{ minWidth: 160 }}>
            <Dropdown
              options={statusFilterOptions}
              value={statusFilter}
              onChange={setStatusFilter}
              size="sm"
            />
          </div>
          <div style={{ minWidth: 170 }}>
            <Dropdown
              options={SORT_OPTIONS}
              value={sort}
              onChange={setSort}
              size="sm"
            />
          </div>
          <div className="wish-view-toggle">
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

      {/* ─── Special surfaces (impulse control + revisit) ─── */}
      {revisitDue.length > 0 && typeFilter === "all" && (
        <WishSection
          label="🔔 Ready to revisit"
          count={revisitDue.length}
          items={revisitDue}
          viewMode={viewMode}
          onEdit={onEdit}
          onPatch={onPatch}
          onReceive={setReceiveFor}
          navigate={navigate}
          tone="info"
          impulseThresholdDays={impulseThresholdDays}
        />
      )}

      {sittingLong.length > 0 && typeFilter === "all" && priorityFilter === "all" && statusFilter === "all" && !search && (
        <WishSection
          label={`🕰️ Sitting on wishlist ${impulseThresholdDays}+ days`}
          count={sittingLong.length}
          items={sittingLong}
          viewMode={viewMode}
          onEdit={onEdit}
          onPatch={onPatch}
          onReceive={setReceiveFor}
          navigate={navigate}
          tone="warn"
          impulseThresholdDays={impulseThresholdDays}
        />
      )}

      {/* ─── Content ─── */}
      {sorted.length === 0 ? (
        <EmptyState
          title={search ? "No matches." : "A blank list. Full of possibility."}
          copy={
            search
              ? "Try different search terms."
              : "Save something you want. Revisit it with intention."
          }
          section="wishlist"
          onAdd={() => onAdd("wish")}
        />
      ) : grouped?.mode === "clothes-category" ? (
        <div className="wish-sections">
          {CLOTHES_CATEGORIES.map((cat) => {
            const list = grouped.byCategory.get(cat) ?? [];
            if (list.length === 0) return null;
            return (
              <WishSection
                key={cat}
                label={CLOTHES_CAT_LABELS[cat]}
                count={list.length}
                items={list}
                viewMode={viewMode}
                onEdit={onEdit}
                onPatch={onPatch}
                onReceive={setReceiveFor}
                navigate={navigate}
                impulseThresholdDays={impulseThresholdDays}
              />
            );
          })}
          {grouped.other.length > 0 && (
            <WishSection
              label="Uncategorized"
              count={grouped.other.length}
              items={grouped.other}
              viewMode={viewMode}
              onEdit={onEdit}
              onPatch={onPatch}
              onReceive={setReceiveFor}
              navigate={navigate}
              impulseThresholdDays={impulseThresholdDays}
            />
          )}
        </div>
      ) : grouped?.mode === "skincare-status" ? (
        <div className="wish-sections">
          {[
            { key: "in progress", label: "🧴 Currently using" },
            { key: "want to", label: "📋 Want to try" },
            { key: "finished", label: "✅ Finished" },
            { key: "dropped", label: "❌ Dropped" },
          ].map(({ key, label }) => {
            const list = grouped.map.get(key) ?? [];
            if (list.length === 0) return null;
            return (
              <WishSection
                key={key}
                label={label}
                count={list.length}
                items={list}
                viewMode={viewMode}
                onEdit={onEdit}
                onPatch={onPatch}
                onReceive={setReceiveFor}
                navigate={navigate}
                impulseThresholdDays={impulseThresholdDays}
              />
            );
          })}
        </div>
      ) : grouped?.mode === "status" ? (
        <div className="wish-sections">
          {[
            { key: "want to", label: "📋 Want to buy", emoji: "" },
            { key: "in progress", label: "🧴 Currently using", emoji: "" },
            { key: "received", label: "✅ Received", emoji: "" },
            { key: "finished", label: "🏁 Finished", emoji: "" },
            { key: "dropped", label: "❌ Dropped", emoji: "" },
          ].map(({ key, label }) => {
            const list = grouped.map.get(key) ?? [];
            if (list.length === 0) return null;
            return (
              <WishSection
                key={key}
                label={label}
                count={list.length}
                items={list}
                viewMode={viewMode}
                onEdit={onEdit}
                onPatch={onPatch}
                onReceive={setReceiveFor}
                navigate={navigate}
                impulseThresholdDays={impulseThresholdDays}
              />
            );
          })}
          {grouped.other?.length > 0 && (
            <WishSection
              label="Other"
              count={grouped.other.length}
              items={grouped.other}
              viewMode={viewMode}
              onEdit={onEdit}
              onPatch={onPatch}
              onReceive={setReceiveFor}
              navigate={navigate}
              impulseThresholdDays={impulseThresholdDays}
            />
          )}
        </div>
      ) : (
        <div className="wish-sections">
          <WishSection
            label={`${sorted.length} results`}
            count={sorted.length}
            items={sorted}
            viewMode={viewMode}
            onEdit={onEdit}
            onPatch={onPatch}
            onReceive={setReceiveFor}
            navigate={navigate}
            impulseThresholdDays={impulseThresholdDays}
          />
        </div>
      )}

      {receiveFor && (
        <ReceivedFinanceModal
          item={receiveFor}
          onClose={() => setReceiveFor(null)}
          onSkip={async () => {
            const nextStatus = receiveFor.type === "skincare" ? "in progress" : "received";
            await onPatch(receiveFor.id, {
              status: nextStatus,
              details: {
                ...(receiveFor.details ?? {}),
                receivedDate: receiveFor.details?.receivedDate || todayISO(),
              },
            });
            setReceiveFor(null);
          }}
          onCreated={async () => {
            const nextStatus = receiveFor.type === "skincare" ? "in progress" : "received";
            await onPatch(receiveFor.id, {
              status: nextStatus,
              details: {
                ...(receiveFor.details ?? {}),
                receivedDate: receiveFor.details?.receivedDate || todayISO(),
              },
            });
            setReceiveFor(null);
          }}
        />
      )}
    </>
  );
}

// ─── WishSection ─────────────────────────

function WishSection({ label, count, items, viewMode, onEdit, onPatch, onReceive, navigate, tone, impulseThresholdDays }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={`wish-section ${tone ? `wish-section-${tone}` : ""}`}>
      <button
        className="wish-section-head"
        onClick={() => setCollapsed(!collapsed)}
      >
        {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        <span>{label}</span>
        <em>{count}</em>
      </button>

      {!collapsed && (
        <div className={`wish-grid ${viewMode === "list" ? "wish-list-mode" : ""}`}>
          {items.map((item) => (
            <WishCard
              key={item.id}
              item={item}
              viewMode={viewMode}
              onEdit={onEdit}
              onPatch={onPatch}
              onReceive={onReceive}
              navigate={navigate}
              impulseThresholdDays={impulseThresholdDays}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── WishCard ─────────────────────────

function WishCard({ item, viewMode, onEdit, onPatch, onReceive, navigate, impulseThresholdDays }) {
  const d = item.details ?? {};
  const priority = getPriority(item);
  const priorityMeta = PRIORITY_META[priority];
  const image = getPrimaryImage(item);
  const hasDiscount =
    d.originalPrice && item.amount && Number(d.originalPrice) > Number(item.amount);
  const discountPct = hasDiscount
    ? Math.round(((Number(d.originalPrice) - Number(item.amount)) / Number(d.originalPrice)) * 100)
    : null;
  const daysSinceAdded = daysSinceDate(item.createdAt?.slice(0, 10));
  const revisitReady = isRevisitDue(item);
  const isReceived =
    item.status === "received" || item.status === "in progress" || item.status === "finished";
  const threshold = impulseThresholdDays ?? IMPULSE_THRESHOLD_DAYS;

  function handleToggleReceived(e) {
    e.stopPropagation();
    e.preventDefault();
    if (isReceived) {
      // Flipping back to want-to → just patch, no modal needed
      onPatch(item.id, {
        status: "want to",
        details: {
          ...d,
          receivedDate: undefined,
        },
      });
    } else {
      // Marking as received → open ReceivedFinanceModal
      onReceive?.(item);
    }
  }

  function handleEditClick(e) {
    e.stopPropagation();
    onEdit(item);
  }

  if (viewMode === "list") {
    return (
      <div
        className="wish-list-row"
        onClick={() => navigate(`/item/${item.id}`)}
      >
        <div className="wish-list-thumb">
          {image ? (
            <img src={image} alt="" loading="lazy" />
          ) : (
            <div className="wish-list-thumb-empty">
              <ImageIcon size={14} />
            </div>
          )}
        </div>
        <div className="wish-list-body">
          <div className="wish-list-title-row">
            <strong>{item.title}</strong>
            {priorityMeta.emoji && (
              <em className="wish-priority-emoji">{priorityMeta.emoji}</em>
            )}
            {d.brand && <em className="wish-chip">{d.brand}</em>}
            {d.category && <em className="wish-chip">{d.category}</em>}
            {d.isGift && (
              <em className="wish-chip wish-chip-gift">
                <Gift size={9} /> gift
              </em>
            )}
          </div>
          <div className="wish-list-meta">
            {item.amount > 0 && (
              <span className="wish-price">
                {formatMoney(item.amount, item.currency)}
                {hasDiscount && (
                  <em className="wish-discount"> · {discountPct}% off</em>
                )}
              </span>
            )}
            {revisitReady && (
              <span className="wish-list-revisit">🔔 Revisit ready</span>
            )}
            {daysSinceAdded !== null && daysSinceAdded >= threshold && item.status === "want to" && (
              <span className="wish-list-stale">
                <Clock size={9} /> {daysSinceAdded}d saved
              </span>
            )}
          </div>
        </div>
        <button
          className={`wish-received-btn ${isReceived ? "is-received" : ""}`}
          onClick={handleToggleReceived}
        >
          {isReceived ? "✓ Got it" : "Got it"}
        </button>
        <button className="wish-card-edit" onClick={handleEditClick} title="Edit">
          <Edit3 size={12} />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`wish-card wish-card-priority-${priority}`}
      onClick={() => navigate(`/item/${item.id}`)}
    >
      <div className="wish-card-image">
        {image ? (
          <img src={image} alt={item.title} loading="lazy" />
        ) : (
          <div className="wish-card-image-empty">
            <ShoppingBag size={28} />
          </div>
        )}
        {priorityMeta.emoji && (
          <span className={`wish-card-priority-badge tone-${priorityMeta.color}-soft`}>
            {priorityMeta.emoji} {priorityMeta.label}
          </span>
        )}
        {hasDiscount && (
          <span className="wish-card-discount-badge">
            -{discountPct}%
          </span>
        )}
        {d.isGift && (
          <span className="wish-card-gift-badge" title="Gift for someone">
            <Gift size={11} />
          </span>
        )}
      </div>

      <div className="wish-card-top">
        <StatusPill tone={isReceived ? "success" : "neutral"}>
          {item.status}
        </StatusPill>
        <button
          className="wish-card-edit"
          onClick={handleEditClick}
          title="Edit"
        >
          <Edit3 size={12} />
        </button>
      </div>

      <h4>{item.title}</h4>

      <div className="wish-card-chips">
        {d.brand && <em className="wish-chip">{d.brand}</em>}
        {d.category && <em className="wish-chip">{d.category}</em>}
        {d.size && <em className="wish-chip">Size {d.size}</em>}
        {d.color && <em className="wish-chip">{d.color}</em>}
      </div>

      {d.purpose && (
        <p className="wish-card-purpose">
          {d.purpose.slice(0, 80)}
          {d.purpose.length > 80 && "…"}
        </p>
      )}

      <div className="wish-card-price-row">
        {item.amount > 0 ? (
          <>
            <b>{formatMoney(item.amount, item.currency)}</b>
            {hasDiscount && (
              <em className="wish-card-original-price">
                {formatMoney(d.originalPrice, item.currency)}
              </em>
            )}
          </>
        ) : (
          <em className="wish-card-noprice">no price set</em>
        )}
      </div>

      {revisitReady && (
        <div className="wish-card-revisit-note">
          🔔 Ready to revisit this decision
        </div>
      )}

      {daysSinceAdded !== null && daysSinceAdded >= threshold && item.status === "want to" && !revisitReady && (
        <div className="wish-card-sitting">
          <Clock size={10} /> Saved {daysSinceAdded} days ago
        </div>
      )}

      <div className="wish-card-foot">
        <button
          className={`wish-received-btn ${isReceived ? "is-received" : ""}`}
          onClick={handleToggleReceived}
        >
          {isReceived ? "✓ Got it" : "Mark as got it"}
        </button>
      </div>
    </div>
  );
}