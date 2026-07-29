import { useState } from "react";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const STATUS_OPTIONS = [
  { value: "on repeat", label: "On repeat", hint: "Right now" },
  { value: "favorite", label: "All-time favorite" },
  { value: "discovering", label: "Just discovering" },
];

export default function MusicListeningModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [artist, setArtist] = useState(details.artist ?? "");
  const [genre, setGenre] = useState(details.genre ?? "");
  const [mood, setMood] = useState(details.mood ?? "");
  const [status, setStatus] = useState(existing?.status ?? "on repeat");
  const [spotifyUrl, setSpotifyUrl] = useState(details.spotifyUrl ?? "");
  const [youtubeUrl, setYoutubeUrl] = useState(details.youtubeUrl ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "music",
      type: "listening",
      title,
      status,
      note: null,
      details: {
        artist,
        genre,
        mood,
        spotifyUrl: spotifyUrl.trim() || undefined,
        youtubeUrl: youtubeUrl.trim() || undefined,
      },
      tags: [genre, mood].filter(Boolean),
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Listening"
      title={existing ? "Update track" : "Save a track"}
      tone="acid"
      footer={
        <>
          <Button variant="soft" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tone="acid"
            onClick={handle}
            disabled={saving || !title.trim()}
          >
            {saving ? "Saving…" : existing ? "Save" : "Save track"}
          </Button>
        </>
      }
    >
      <form onSubmit={handle} className="modal-form">
        <div className="form-grid">
          <label className="field">
            <span>Song title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Nights"
              autoFocus
            />
          </label>
          <label className="field">
            <span>Artist</span>
            <input
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="e.g. Frank Ocean"
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Genre</span>
            <input
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              placeholder="e.g. R&B, indie, jazz"
            />
          </label>
          <label className="field">
            <span>Mood</span>
            <input
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              placeholder="e.g. late night, focus, hype"
            />
          </label>
        </div>

        <label className="field full">
          <span>Status</span>
          <Dropdown
            options={STATUS_OPTIONS}
            value={status}
            onChange={setStatus}
            fullWidth
          />
        </label>

        <label className="field full">
          <span>Spotify link</span>
          <input
            type="url"
            value={spotifyUrl}
            onChange={(e) => setSpotifyUrl(e.target.value)}
            placeholder="https://open.spotify.com/…"
          />
        </label>

        <label className="field full">
          <span>YouTube link</span>
          <input
            type="url"
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
            placeholder="https://youtube.com/…"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}