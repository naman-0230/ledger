import { useState } from "react";
import { INSTRUMENTS } from "../../lib/constants";
import Button from "../shared/Button";
import Dropdown from "../shared/Dropdown";
import ModalShell from "./ModalShell";
import { useSaveItem } from "./useSaveItem";

const DIFFICULTY_OPTIONS = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

const STATUS_OPTIONS = [
  { value: "want to", label: "Want to learn" },
  { value: "learning", label: "Currently learning" },
  { value: "know it", label: "Can play it" },
];

export default function MusicPlayingModal({ open, onClose, onSaved, existing }) {
  const details = existing?.details ?? {};
  const [title, setTitle] = useState(existing?.title ?? "");
  const [artist, setArtist] = useState(details.artist ?? "");
  const [instrument, setInstrument] = useState(details.instrument ?? "guitar");
  const [difficulty, setDifficulty] = useState(details.difficulty ?? "medium");
  const [progress, setProgress] = useState(details.progress ?? 0);
  const [status, setStatus] = useState(existing?.status ?? "learning");
  const [chordsUrl, setChordsUrl] = useState(details.chordsUrl ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const { save, saving, error } = useSaveItem(existing ?? null, onSaved);

  async function handle(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await save({
      section: "music",
      type: "playing",
      title,
      status,
      note: note.trim() || null,
      details: {
        artist,
        instrument,
        difficulty,
        progress,
        chordsUrl: chordsUrl.trim() || undefined,
      },
      tags: [instrument, difficulty].filter(Boolean),
    });
    if (ok) onClose();
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Playing"
      title={existing ? "Update practice" : "Add a song to practice"}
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
            {saving ? "Saving…" : existing ? "Save" : "Add song"}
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
              placeholder="e.g. Wonderwall"
              autoFocus
            />
          </label>
          <label className="field">
            <span>Artist</span>
            <input
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="e.g. Oasis"
            />
          </label>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Instrument</span>
            <Dropdown
              options={INSTRUMENTS.map((i) => ({
                value: i,
                label: i.charAt(0).toUpperCase() + i.slice(1),
              }))}
              value={instrument}
              onChange={setInstrument}
              fullWidth
            />
          </label>
          <label className="field">
            <span>Difficulty</span>
            <Dropdown
              options={DIFFICULTY_OPTIONS}
              value={difficulty}
              onChange={setDifficulty}
              fullWidth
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
          <span>Progress ({progress}%)</span>
          <input
            type="range"
            min="0"
            max="100"
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
          />
        </label>

        <label className="field full">
          <span>Chords / tabs link</span>
          <input
            type="url"
            value={chordsUrl}
            onChange={(e) => setChordsUrl(e.target.value)}
            placeholder="https://ultimate-guitar.com/…"
          />
        </label>

        <label className="field full">
          <span>Practice notes</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Tricky parts, fingering, tempo…"
          />
        </label>

        {error && <p className="modal-error">{error}</p>}
      </form>
    </ModalShell>
  );
}