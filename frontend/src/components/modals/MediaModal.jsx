import { useState, useEffect } from "react";
import { DEFAULT_CURRENCY } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import HalfStarRating from "../shared/HalfStarRating";
import MediaSearchInput from "../shared/MediaSearchInput";
import DeleteForeverPopover from "../shared/DeleteForeverPopover";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";
import ItemLinksPicker from "../shared/ItemLinksPicker";

const API_URL = import.meta.env.VITE_API_URL;

const MEDIA_TYPES = [
    { value: "movie", label: "Movie" },
    { value: "series", label: "Series" },
    { value: "anime", label: "Anime" },
    { value: "manga", label: "Manga" },
    { value: "manhwa", label: "Manhwa" },
    { value: "novel", label: "Novel" },
    { value: "lightnovel", label: "Light Novel" },
    { value: "webnovel", label: "Web Novel" },
    { value: "book", label: "Book" },
    { value: "game", label: "Game" },
];

const STATUS_OPTIONS = [
    { value: "want to", label: "Want to watch/read" },
    { value: "in progress", label: "Currently consuming" },
    { value: "on hold", label: "On hold" },
    { value: "finished", label: "Finished" },
    { value: "dropped", label: "Dropped" },
    { value: "rewatching", label: "Rewatching / Rereading" },
];

const PLATFORM_OPTIONS = [
    { value: "", label: "— Not set —" },
    { value: "netflix", label: "Netflix" },
    { value: "prime", label: "Prime Video" },
    { value: "disney", label: "Disney+" },
    { value: "crunchyroll", label: "Crunchyroll" },
    { value: "hbo", label: "HBO Max" },
    { value: "apple", label: "Apple TV+" },
    { value: "youtube", label: "YouTube" },
    { value: "kindle", label: "Kindle" },
    { value: "audible", label: "Audible" },
    { value: "physical", label: "Physical copy" },
    { value: "pirated", label: "Other source" },
    { value: "theater", label: "Theater" },
    { value: "other", label: "Other" },
];

function todayISO() {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60_000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export default function MediaModal({ open, onClose, onSaved, existing, presetType }) {
    const details = existing?.details ?? {};

    const [mediaType, setMediaType] = useState(
        details.mediaType ?? existing?.type ?? presetType ?? "movie",
    );
    const [title, setTitle] = useState(existing?.title ?? "");
    const [status, setStatus] = useState(existing?.status ?? "want to");
    const [rating, setRating] = useState(details.rating ?? 0);
    const [note, setNote] = useState(existing?.note ?? "");

    // API-fetched fields
    const [poster, setPoster] = useState(details.poster ?? "");
    const [synopsis, setSynopsis] = useState(details.synopsis ?? "");
    const [officialRating, setOfficialRating] = useState(details.officialRating ?? null);
    const [genres, setGenres] = useState(details.genres ?? []);
    const [year, setYear] = useState(details.year ?? "");
    const [externalUrl, setExternalUrl] = useState(details.externalUrl ?? details.link ?? "");
    const [externalId, setExternalId] = useState(details.externalId ?? "");
    const [externalSource, setExternalSource] = useState(details.externalSource ?? "");
    const [reminderDate, setReminderDate] = useState(details.reminderDate ?? "");
    const [reminderNote, setReminderNote] = useState(details.reminderNote ?? "");

    // Progress
    const [progressCurrent, setProgressCurrent] = useState(
        details.progress?.current?.toString() ?? "",
    );
    const [progressTotal, setProgressTotal] = useState(
        details.progress?.total?.toString() ?? "",
    );

    // Dates
    const [startedAt, setStartedAt] = useState(details.startedAt ?? "");
    const [finishedAt, setFinishedAt] = useState(details.finishedAt ?? "");

    // Extra
    const [platform, setPlatform] = useState(details.platform ?? "");
    const [author, setAuthor] = useState(details.author ?? "");
    const [review, setReview] = useState(details.review ?? "");

    const [deleteOpen, setDeleteOpen] = useState(false);
    const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

    const isFinished = status === "finished";
    const isInProgress = status === "in progress" || status === "rewatching";
    const needsProgress =
        isInProgress &&
        ["series", "anime", "manga", "manhwa", "book", "novel", "lightnovel", "webnovel"].includes(mediaType);
    const progressPct =
        progressCurrent && progressTotal && Number(progressTotal) > 0
            ? Math.round((Number(progressCurrent) / Number(progressTotal)) * 100)
            : null;

    const progressLabel =
        ["manga", "manhwa", "book", "novel", "lightnovel", "webnovel"].includes(mediaType)
            ? "chapters"
            : "episodes";

    // When user selects a search result
    function handleSearchSelect(result) {
        setTitle(result.title);
        if (result.poster) setPoster(result.poster);
        if (result.synopsis) setSynopsis(result.synopsis);
        if (result.officialRating) setOfficialRating(result.officialRating);
        if (result.genres?.length) setGenres(result.genres);
        if (result.year) setYear(result.year);
        if (result.externalUrl) setExternalUrl(result.externalUrl);
        if (result.externalId) setExternalId(result.externalId);
        if (result.source) setExternalSource(result.source);
        if (result.author) setAuthor(result.author);
        if (result.episodes) setProgressTotal(String(result.episodes));
        if (result.chapters) setProgressTotal(String(result.chapters));
        if (result.pages) setProgressTotal(String(result.pages));
    }

    // Auto-set dates based on status changes
    useEffect(() => {
        if (status === "in progress" && !startedAt) {
            setStartedAt(todayISO());
        }
        if (status === "finished" && !finishedAt) {
            setFinishedAt(todayISO());
        }
    }, [status]);

    async function handle(e) {
        e?.preventDefault();
        if (!title.trim()) return;

        const ok = await save({
            section: "media",
            type: mediaType,
            title,
            status,
            note: note.trim() || null,
            tags: genres.slice(0, 12),
            reminderDate: reminderDate || undefined,
            reminderNote: reminderNote.trim() || undefined,
            details: {
                mediaType,
                rating: rating > 0 ? rating : undefined,
                poster: poster || undefined,
                synopsis: synopsis || undefined,
                officialRating: officialRating ?? undefined,
                genres,
                year: year || undefined,
                externalUrl: externalUrl || undefined,
                externalId: externalId || undefined,
                externalSource: externalSource || undefined,
                platform: platform || undefined,
                author: author || undefined,
                review: review.trim() || undefined,
                startedAt: startedAt || undefined,
                finishedAt: finishedAt || undefined,
                progress:
                    progressCurrent || progressTotal
                        ? {
                            current: Number(progressCurrent || 0),
                            total: Number(progressTotal || 0),
                        }
                        : undefined,
            },
        });
        if (ok) onClose();
    }

    async function handleHardDelete() {
        if (!existing) return;
        try {
            const res = await fetch(`${API_URL}/items/${existing.id}/hard`, {
                method: "DELETE",
            });
            if (!res.ok) throw new Error();
            setDeleteOpen(false);
            await onSaved();
            onClose();
        } catch {
            alert("Could not delete.");
        }
    }

    return (
        <>
            <ModalShell
                open={open}
                onClose={onClose}
                eyebrow={existing ? "Edit media" : "Add to your log"}
                title={existing ? "Update" : "What are you watching or reading?"}
                tone="red"
                size="lg"
                footer={
                    <>
                        {existing && (
                            <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ marginRight: "auto", color: "var(--warn)" }}
                                onClick={() => setDeleteOpen(true)}
                            >
                                Delete forever
                            </button>
                        )}
                        <Button variant="soft" type="button" onClick={onClose}>
                            Cancel
                        </Button>
                        <Button
                            variant="primary"
                            tone="red"
                            onClick={handle}
                            disabled={saving || !title.trim()}
                        >
                            {saving ? "Saving…" : existing ? "Save" : "Add to log"}
                        </Button>
                    </>
                }
            >
                <form onSubmit={handle} className="modal-form">
                    {/* Media type */}
                    <label className="field full">
                        <span>Type</span>
                        <Dropdown
                            options={MEDIA_TYPES}
                            value={mediaType}
                            onChange={setMediaType}
                            fullWidth
                        />
                    </label>

                    {/* Title — search-as-you-type */}
                    <label className="field full">
                        <span>Title — search to auto-fill details</span>
                        <MediaSearchInput
                            value={title}
                            onChange={setTitle}
                            onSelect={handleSearchSelect}
                            mediaType={mediaType}
                            placeholder={`Search ${mediaType}s…`}
                        />
                    </label>

                    {/* Auto-filled poster preview */}
                    {poster && (
                        <div className="media-modal-poster-preview">
                            <img src={poster} alt={title} />
                            <div>
                                {year && <span className="media-modal-year">{year}</span>}
                                {officialRating && (
                                    <span className="media-modal-official">
                                        ★ {officialRating}/10
                                    </span>
                                )}
                                {genres.length > 0 && (
                                    <span className="media-modal-genres">
                                        {genres.slice(0, 4).join(", ")}
                                    </span>
                                )}
                                {synopsis && (
                                    <p className="media-modal-synopsis">
                                        {synopsis.slice(0, 200)}
                                        {synopsis.length > 200 && "…"}
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Status */}
                    <label className="field full">
                        <span>Status</span>
                        <Dropdown
                            options={STATUS_OPTIONS}
                            value={status}
                            onChange={setStatus}
                            fullWidth
                        />
                    </label>

                    {/* Your rating (half-star) */}
                    {(isFinished || status === "dropped" || status === "rewatching") && (
                        <div className="field full">
                            <span>Your rating</span>
                            <HalfStarRating value={rating} onChange={setRating} size={24} />
                        </div>
                    )}

                    {/* Progress */}
                    {needsProgress && (
                        <div className="form-grid">
                            <label className="field">
                                <span>
                                    Current {progressLabel}
                                    {progressPct !== null && ` (${progressPct}%)`}
                                </span>
                                <input
                                    type="number"
                                    min="0"
                                    value={progressCurrent}
                                    onChange={(e) => setProgressCurrent(e.target.value)}
                                    placeholder="0"
                                />
                            </label>
                            <label className="field">
                                <span>Total {progressLabel}</span>
                                <input
                                    type="number"
                                    min="0"
                                    value={progressTotal}
                                    onChange={(e) => setProgressTotal(e.target.value)}
                                    placeholder="?"
                                />
                            </label>
                        </div>
                    )}

                    {/* Dates */}
                    <div className="form-grid">
                        <label className="field">
                            <span>Started</span>
                            <input
                                type="date"
                                value={startedAt}
                                onChange={(e) => setStartedAt(e.target.value)}
                            />
                        </label>
                        <label className="field">
                            <span>Finished</span>
                            <input
                                type="date"
                                value={finishedAt}
                                onChange={(e) => setFinishedAt(e.target.value)}
                            />
                        </label>
                    </div>

                    {/* Reminder */}
                    <div className="form-grid">
                        <label className="field">
                            <span>Reminder date (optional)</span>
                            <input
                                type="date"
                                value={reminderDate}
                                onChange={(e) => setReminderDate(e.target.value)}
                            />
                            <small className="field-hint">
                                New season dropping? Book release? Set a reminder.
                            </small>
                        </label>
                        <label className="field">
                            <span>Reminder note</span>
                            <input
                                value={reminderNote}
                                onChange={(e) => setReminderNote(e.target.value)}
                                placeholder="e.g. Season 2 releases"
                                disabled={!reminderDate}
                            />
                        </label>
                    </div>

                    {/* Platform */}
                    <div className="form-grid">
                        <label className="field">
                            <span>Platform</span>
                            <Dropdown
                                options={PLATFORM_OPTIONS}
                                value={platform}
                                onChange={setPlatform}
                                fullWidth
                            />
                        </label>
                        <label className="field">
                            <span>Author / Director</span>
                            <input
                                value={author}
                                onChange={(e) => setAuthor(e.target.value)}
                                placeholder="Auto-filled or manual"
                            />
                        </label>
                    </div>

                    {/* External link */}
                    <label className="field full">
                        <span>Link (IMDb, MAL, Goodreads, etc.)</span>
                        <input
                            type="url"
                            value={externalUrl}
                            onChange={(e) => setExternalUrl(e.target.value)}
                            placeholder="Auto-filled or paste manually"
                        />
                    </label>

                    {/* Cover URL (usually auto-filled) */}
                    <label className="field full">
                        <span>Cover image URL</span>
                        <input
                            type="url"
                            value={poster}
                            onChange={(e) => setPoster(e.target.value)}
                            placeholder="Auto-filled from search"
                        />
                    </label>
                                        {/* Related grow items — link this media to knowledge/skills */}
                    <ItemLinksPicker
                        currentItemId={existing?.id}
                        linkType="related"
                        label="Related knowledge & skills"
                        filterSections={["grow"]}
                        filterTypes={["knowledge", "skill"]}
                        hint="Link to topics or skills this feeds into (e.g. a Stoicism book → Stoicism knowledge topic)."
                    />

                                        {/* Recommended by — link to person who recommended this */}
                    <ItemLinksPicker
                        currentItemId={existing?.id}
                        linkType="reference"
                        label="Recommended by"
                        filterSections={["people"]}
                        hint="Who told you about this? (Optional)"
                    />

                    {/* Review */}
                    <label className="field full">
                        <span>Your thoughts / review</span>
                        <textarea
                            rows={3}
                            value={review}
                            onChange={(e) => setReview(e.target.value)}
                            placeholder="What did you think? (Spoiler-free recommended)"
                        />
                    </label>

                    {/* Quick note */}
                    <label className="field full">
                        <span>Note (private, not a review)</span>
                        <textarea
                            rows={2}
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Who recommended it, where you left off, etc."
                        />
                    </label>

                    {error && <p className="modal-error">{error}</p>}
                </form>
            </ModalShell>

            {deleteOpen && (
                <DeleteForeverPopover
                    title={`Delete "${title}" forever?`}
                    onConfirm={handleHardDelete}
                    onCancel={() => setDeleteOpen(false)}
                />
            )}
        </>
    );
}