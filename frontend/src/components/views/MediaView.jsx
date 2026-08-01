import {
    BookOpen,
    Film,
    Gamepad2,
    Grid3X3,
    List,
    Pencil,
    Search,
    Star,
    Tv,
    X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useMemo, useState } from "react";
import { displayDate, formatMoney } from "../../lib/utils";
import AddMenuButton from "../shared/AddMenuButton";
import Dropdown from "../shared/Dropdown";
import EmptyState from "../shared/EmptyState";
import HalfStarRating from "../shared/HalfStarRating";
import ProgressBar from "../shared/ProgressBar";
import SectionIntro from "../shared/SectionIntro";
import MediaYearReview from "../media/MediaYearReview";
import UpcomingReleases from "../media/UpcomingReleases";

const TYPE_TABS = [
    { key: "all", label: "All" },
    { key: "movie", label: "Movies", icon: Film },
    { key: "series", label: "Series", icon: Tv },
    { key: "anime", label: "Anime", icon: Tv },
    { key: "manga", label: "Manga", icon: BookOpen },
    { key: "manhwa", label: "Manhwa", icon: BookOpen },
    { key: "book", label: "Books", icon: BookOpen },
    { key: "novel", label: "Novels", icon: BookOpen },
    { key: "lightnovel", label: "Light Novels", icon: BookOpen },
    { key: "webnovel", label: "Web Novels", icon: BookOpen },
    { key: "game", label: "Games", icon: Gamepad2 },
];

const STATUS_ORDER = [
    { key: "in progress", label: "Currently consuming", emoji: "▶️" },
    { key: "rewatching", label: "Rewatching / Rereading", emoji: "🔄" },
    { key: "finished", label: "Finished", emoji: "✅" },
    { key: "on hold", label: "On hold", emoji: "⏸️" },
    { key: "want to", label: "Want to watch / read", emoji: "📋" },
    { key: "dropped", label: "Dropped", emoji: "❌" },
];

const STATUS_OPTIONS = STATUS_ORDER.map((s) => ({
    value: s.key,
    label: s.label,
}));

const SORT_OPTIONS = [
    { value: "recent", label: "Recently updated" },
    { value: "rating", label: "Your rating (high → low)" },
    { value: "title", label: "Title A → Z" },
    { value: "year", label: "Year (newest)" },
    { value: "added", label: "Recently added" },
];

export default function MediaView({ items, onAdd, onEdit, onPatch }) {
    const navigate = useNavigate();
    const [typeFilter, setTypeFilter] = useState("all");
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState("recent");
    const [viewMode, setViewMode] = useState("grid"); // "grid" | "list"
    const [statusFilter, setStatusFilter] = useState("all");
    const [showStats, setShowStats] = useState(false);

    const allMedia = items.filter((i) => !i.isArchived);

    // Filter by type
    const typeFiltered = useMemo(() => {
        if (typeFilter === "all") return allMedia;
        return allMedia.filter(
            (i) => i.type === typeFilter || i.details?.mediaType === typeFilter,
        );
    }, [allMedia, typeFilter]);

    // Filter by status
    const statusFiltered = useMemo(() => {
        if (statusFilter === "all") return typeFiltered;
        return typeFiltered.filter((i) => i.status === statusFilter);
    }, [typeFiltered, statusFilter]);

    // Search (case-insensitive)
    const searched = useMemo(() => {
        if (!search.trim()) return statusFiltered;
        const q = search.trim().toLowerCase();
        return statusFiltered.filter(
            (i) =>
                i.title.toLowerCase().includes(q) ||
                (i.note ?? "").toLowerCase().includes(q) ||
                (i.details?.author ?? "").toLowerCase().includes(q) ||
                (i.details?.genres ?? []).some((g) => g.toLowerCase().includes(q)),
        );
    }, [statusFiltered, search]);

    // Sort
    const sorted = useMemo(() => {
        const copy = [...searched];
        switch (sort) {
            case "rating":
                copy.sort((a, b) => (b.details?.rating ?? 0) - (a.details?.rating ?? 0));
                break;
            case "title":
                copy.sort((a, b) => a.title.localeCompare(b.title));
                break;
            case "year":
                copy.sort((a, b) => (b.details?.year ?? "0").localeCompare(a.details?.year ?? "0"));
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

    // Group by status (only when no status filter is applied)
    const grouped = useMemo(() => {
        if (statusFilter !== "all") return null;
        const map = new Map();
        for (const s of STATUS_ORDER) map.set(s.key, []);
        for (const item of sorted) {
            const list = map.get(item.status);
            if (list) list.push(item);
            else {
                // Unknown status → put in "want to"
                map.get("want to")?.push(item);
            }
        }
        return map;
    }, [sorted, statusFilter]);

    // Stats
    const stats = useMemo(() => {
        const now = new Date();
        const thisYear = String(now.getFullYear());
        const finishedThisYear = allMedia.filter(
            (i) =>
                i.status === "finished" &&
                (i.details?.finishedAt ?? i.updatedAt ?? "").slice(0, 4) === thisYear,
        ).length;

        const typeCounts = new Map();
        for (const item of allMedia) {
            const t = item.details?.mediaType ?? item.type;
            typeCounts.set(t, (typeCounts.get(t) ?? 0) + 1);
        }

        const avgRating =
            allMedia.filter((i) => i.details?.rating > 0).length > 0
                ? (
                    allMedia
                        .filter((i) => i.details?.rating > 0)
                        .reduce((s, i) => s + Number(i.details.rating), 0) /
                    allMedia.filter((i) => i.details?.rating > 0).length
                ).toFixed(1)
                : null;

        return {
            total: allMedia.length,
            finishedThisYear,
            inProgress: allMedia.filter((i) => i.status === "in progress" || i.status === "rewatching").length,
            typeCounts,
            avgRating,
        };
    }, [allMedia]);

    // Add menu
    const addOptions = [
        { value: "movie", label: "Movie" },
        { value: "series", label: "Series" },
        { value: "anime", label: "Anime" },
        { value: "manga", label: "Manga" },
        { value: "book", label: "Book" },
        { value: "game", label: "Game" },
    ];

    async function quickStatusChange(itemId, newStatus) {
        await onPatch(itemId, { status: newStatus });
    }

    return (
        <>
            <SectionIntro
                eyebrow="The stories you love"
                title="Your media log."
                section="media"
                right={
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <button
                            className={`btn btn-outline btn-sm ${showStats ? "btn-primary" : ""}`}
                            onClick={() => setShowStats(!showStats)}
                        >
                            {showStats ? "Hide stats" : "Year review"}
                        </button>
                        <AddMenuButton
                            section="media"
                            primary="movie"
                            options={addOptions}
                            onSelect={(type) => onAdd(type)}
                        />
                    </div>
                }
            />

            {/* Stats bar */}
            <div className="media-stats">
                <div className="media-stat">
                    <b>{stats.total}</b>
                    <small>total</small>
                </div>
                <div className="media-stat">
                    <b>{stats.inProgress}</b>
                    <small>in progress</small>
                </div>
                <div className="media-stat">
                    <b>{stats.finishedThisYear}</b>
                    <small>finished this year</small>
                </div>
                {stats.avgRating && (
                    <div className="media-stat">
                        <b>★ {stats.avgRating}</b>
                        <small>avg rating</small>
                    </div>
                )}
                {Array.from(stats.typeCounts.entries())
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 4)
                    .map(([type, count]) => (
                        <div key={type} className="media-stat media-stat-type">
                            <b>{count}</b>
                            <small>{type}s</small>
                        </div>
                    ))}
            </div>


            {/* Upcoming releases (auto-fetched + manual reminders) */}
            <UpcomingReleases items={allMedia} />

            {showStats && <MediaYearReview items={allMedia} />}

            {/* Type filter tabs */}
            <div className="media-type-tabs">
                {TYPE_TABS.map((tab) => {
                    const count =
                        tab.key === "all"
                            ? allMedia.length
                            : allMedia.filter(
                                (i) =>
                                    i.type === tab.key || i.details?.mediaType === tab.key,
                            ).length;
                    if (tab.key !== "all" && count === 0) return null;
                    return (
                        <button
                            key={tab.key}
                            className={`media-type-tab ${typeFilter === tab.key ? "is-active" : ""}`}
                            onClick={() => setTypeFilter(tab.key)}
                        >
                            {tab.label}
                            {count > 0 && <em>{count}</em>}
                        </button>
                    );
                })}
            </div>

            {/* Toolbar: search + filters + view toggle */}
            <div className="media-toolbar">
                <div className="media-search-bar">
                    <Search size={13} />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search titles, genres, authors…"
                    />
                    {search && (
                        <button onClick={() => setSearch("")} aria-label="Clear">
                            <X size={12} />
                        </button>
                    )}
                </div>

                <div className="media-toolbar-controls">
                    <div style={{ minWidth: 150 }}>
                        <Dropdown
                            options={[
                                { value: "all", label: "All statuses" },
                                ...STATUS_OPTIONS,
                            ]}
                            value={statusFilter}
                            onChange={setStatusFilter}
                            size="sm"
                        />
                    </div>
                    <div style={{ minWidth: 150 }}>
                        <Dropdown
                            options={SORT_OPTIONS}
                            value={sort}
                            onChange={setSort}
                            size="sm"
                        />
                    </div>
                    <div className="media-view-toggle">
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

            {/* Content */}
            {sorted.length === 0 ? (
                <EmptyState
                    title={search ? "No matches." : "Your media log is empty."}
                    copy={
                        search
                            ? "Try different search terms."
                            : "Add movies, series, anime, books, and more."
                    }
                    section="media"
                    onAdd={() => onAdd("movie")}
                />
            ) : grouped ? (
                // Grouped by status
                <div className="media-sections">
                    {STATUS_ORDER.map((statusDef) => {
                        const list = grouped.get(statusDef.key) ?? [];
                        if (list.length === 0) return null;
                        return (
                            <MediaSection
                                key={statusDef.key}
                                label={`${statusDef.emoji} ${statusDef.label}`}
                                count={list.length}
                                items={list}
                                viewMode={viewMode}
                                navigate={navigate}
                                onStatusChange={quickStatusChange}
                            />
                        );
                    })}
                </div>
            ) : (
                // Flat list (status filter applied)
                <div className="media-sections">
                    <MediaSection
                        label={`${sorted.length} results`}
                        count={sorted.length}
                        items={sorted}
                        viewMode={viewMode}
                        navigate={navigate}
                        onStatusChange={quickStatusChange}
                    />
                </div>
            )}
        </>
    );
}

// ─── MediaSection ──────────────────────────

function MediaSection({ label, count, items, viewMode, navigate, onStatusChange }) {
    const [collapsed, setCollapsed] = useState(false);

    return (
        <div className="media-section">
            <button
                className="media-section-head"
                onClick={() => setCollapsed(!collapsed)}
            >
                <span>{label}</span>
                <em>{count}</em>
                <span style={{ fontSize: 12, color: "var(--muted)" }}>
                    {collapsed ? "▸" : "▾"}
                </span>
            </button>

            {!collapsed && (
                <div className={`media-grid ${viewMode === "list" ? "media-list-mode" : ""}`}>
                    {items.map((item) => (
                        <MediaCard
                            key={item.id}
                            item={item}
                            viewMode={viewMode}
                            navigate={navigate}
                            onStatusChange={onStatusChange}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

// ─── MediaCard ──────────────────────────

function MediaCard({ item, viewMode, navigate, onStatusChange }) {
    const d = item.details ?? {};
    const poster = d.poster ?? d.posterLarge ?? null;
    const rating = d.rating ?? 0;
    const officialRating = d.officialRating ?? null;
    const mediaType = d.mediaType ?? item.type;
    const genres = d.genres ?? [];
    const progress = d.progress ?? null;
    const year = d.year ?? null;
    const author = d.author ?? null;
    const isInProgress = item.status === "in progress" || item.status === "rewatching";
    const progressPct =
        progress && progress.total > 0
            ? Math.round((progress.current / progress.total) * 100)
            : null;

    const progressLabel =
        ["manga", "manhwa", "book", "novel", "lightnovel", "webnovel"].includes(mediaType)
            ? "ch"
            : "ep";

    function handleClick() {
        navigate(`/item/${item.id}`);
    }

    function handleEdit(e) {
        e.stopPropagation();
        navigate(`/?edit=${item.id}`);
    }

    if (viewMode === "list") {
        return (
            <div className="media-list-row" onClick={handleClick}>
                {poster ? (
                    <img src={poster} alt="" className="media-list-poster" loading="lazy" />
                ) : (
                    <div className="media-list-poster-empty">
                        <Film size={14} />
                    </div>
                )}

                <div className="media-list-body">
                    <div className="media-list-title-row">
                        <strong>{item.title}</strong>
                        <span className="media-type-chip">{mediaType}</span>
                        {year && <em className="media-year-chip">{year}</em>}
                    </div>
                    <div className="media-list-meta">
                        {author && <span>{author}</span>}
                        {genres.length > 0 && <span>{genres.slice(0, 3).join(", ")}</span>}
                        {officialRating && <span>★ {officialRating}</span>}
                    </div>
                    {isInProgress && progress && (
                        <div className="media-list-progress">
                            <ProgressBar
                                value={progressPct ?? 0}
                                tone="acid"
                                size="thin"
                            />
                            <small>
                                {progress.current}/{progress.total} {progressLabel}
                            </small>
                        </div>
                    )}
                </div>

                {rating > 0 && (
                    <div className="media-list-rating">
                        <HalfStarRating value={rating} size={14} readonly />
                    </div>
                )}

                <button className="tx-action-btn" onClick={handleEdit} title="Edit">
                    <Pencil size={12} />
                </button>
            </div>
        );
    }

    // Grid card
    return (
        <div className="media-card" onClick={handleClick}>
            <div className="media-card-poster">
                {poster ? (
                    <img src={poster} alt={item.title} loading="lazy" />
                ) : (
                    <div className="media-card-poster-empty">
                        <Film size={24} />
                    </div>
                )}

                {/* Rating badge */}
                {rating > 0 && (
                    <span className="media-card-rating">★ {rating.toFixed(1)}</span>
                )}

                {/* Status quick-change on hover */}
                <div className="media-card-overlay">
                    <button
                        className="media-card-edit"
                        onClick={handleEdit}
                        title="Edit"
                    >
                        <Pencil size={13} />
                    </button>
                </div>

                {/* Progress bar overlay */}
                {isInProgress && progressPct !== null && (
                    <div className="media-card-progress">
                        <div
                            className="media-card-progress-fill"
                            style={{ width: `${progressPct}%` }}
                        />
                    </div>
                )}
            </div>

            <div className="media-card-info">
                <strong title={item.title}>{item.title}</strong>
                <div className="media-card-meta">
                    <span className="media-type-chip">{mediaType}</span>
                    {year && <em>{year}</em>}
                </div>
                {isInProgress && progress && (
                    <small className="media-card-ep">
                        {progress.current}/{progress.total} {progressLabel}
                    </small>
                )}
                {author && <small className="media-card-author">{author}</small>}
            </div>
        </div>
    );
}