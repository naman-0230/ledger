import { Star } from "lucide-react";
import { useState } from "react";
import { ENTERTAINMENT_TYPES } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const MEDIA_LABELS = {
  movie: "Movie",
  series: "Series",
  book: "Book",
  manga: "Manga",
  manhwa: "Manhwa",
  lightnovel: "Light novel",
  game: "Game",
};

const STATUS_OPTIONS = [
  { value: "want to", label: "Want to" },
  { value: "in progress", label: "In progress" },
  { value: "finished", label: "Finished" },
];

export default function EntertainmentModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [mediaType, setMediaType] = useState(details.mediaType ?? "movie");
  const [status, setStatus] = useState(existing?.status ?? "want to");
  const [rating, setRating] = useState(details.rating ?? 0);
  const [link, setLink] = useState(details.link ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  const isFinished = status === "finished";

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "wishlist",
      type: "entertainment",
      title,
      status,
      note: note.trim() || null,
      details: {
        mediaType,
        rating: isFinished ? rating : undefined,
        link: link.trim() || undefined,
      },
    });
    if (ok) onClose();
  }

  const mediaOptions = ENTERTAINMENT_TYPES.map((t) => ({
    value: t,
    label: MEDIA_LABELS[t] ?? t,
  }));

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow={MEDIA_LABELS[mediaType]}
      title={existing ? "Update" : "Save something to watch, read, play"}
      tone="orange"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="orange"
            onClick={handle}
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Add to wishlist"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <label className="field full">
          <span>Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Dune, Attack on Titan…"
            autoFocus
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Media type</span>
            <Dropdown
              options={mediaOptions}
              value={mediaType}
              onChange={setMediaType}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Status</span>
            <Dropdown
              options={STATUS_OPTIONS}
              value={status}
              onChange={setStatus}
              fullWidth
            />
          </label>
        </div>

        {isFinished && (
          <div className="field full">
            <span>Your rating</span>
            <div className="star-row">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`star-btn ${n <= rating ? "star-on" : ""}`}
                  onClick={() => setRating(n === rating ? 0 : n)}
                  aria-label={`${n} star${n > 1 ? "s" : ""}`}
                >
                  <Star size={20} fill={n <= rating ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="field full">
          <span>Link (IMDb, Goodreads, etc.)</span>
          <input
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://…"
          />
        </label>

        <label className="field full">
          <span>Notes</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why does this interest you? Or thoughts after finishing…"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}