"use client";

import { Guitar, Headphones, Play } from "lucide-react";
import { useState } from "react";
import type { HubItem } from "@/lib/types";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import ProgressBar from "../shared/ProgressBar";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";

type MusicTab = "listening" | "playing";

type Props = {
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
};

export default function MusicView({ items, onAdd, onEdit }: Props) {
  const [tab, setTab] = useState<MusicTab>("listening");
  const listening = items.filter((i) => i.type === "listening");
  const playing = items.filter((i) => i.type === "playing");

  return (
    <>
      <SectionIntro
        eyebrow="Songs, on repeat and in progress"
        title="What's playing, and what you're learning."
        section="music"
        onAdd={() => onAdd(tab)}
        actionLabel={`Add ${tab === "listening" ? "track" : "practice song"}`}
      />

      {/* Tab switcher */}
      <div className="music-tabs">
        <button
          className={tab === "listening" ? "music-tab is-active" : "music-tab"}
          onClick={() => setTab("listening")}
        >
          <Headphones size={13} />
          <span>Listening</span>
          <em>{listening.length}</em>
        </button>
        <button
          className={tab === "playing" ? "music-tab is-active" : "music-tab"}
          onClick={() => setTab("playing")}
        >
          <Guitar size={13} />
          <span>Playing</span>
          <em>{playing.length}</em>
        </button>
      </div>

      {tab === "listening" ? (
        <ListeningTab items={listening} onAdd={onAdd} onEdit={onEdit} />
      ) : (
        <PlayingTab items={playing} onAdd={onAdd} onEdit={onEdit} />
      )}
    </>
  );
}

// ─── LISTENING TAB ─────────────────────────────────────

function ListeningTab({
  items,
  onAdd,
  onEdit,
}: {
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
}) {
  const onRepeat = items.filter((i) => i.status === "on repeat");
  const favorites = items.filter((i) => i.status === "favorite");
  const discovering = items.filter((i) => i.status === "discovering");

  if (!items.length) {
    return (
      <section className="section-card">
        <EmptyState
          title="No tracks saved yet."
          copy="Save songs you love, with links and mood tags."
          section="music"
          onAdd={() => onAdd("listening")}
        />
      </section>
    );
  }

  return (
    <div className="music-listening-layout">
      {/* On repeat — big cards */}
      <section className="section-card music-repeat">
        <div className="section-card-head">
          <div>
            <h3>On repeat now</h3>
            <small>{onRepeat.length} tracks</small>
          </div>
          <AddButton section="music" onClick={() => onAdd("listening")} compact />
        </div>
        {onRepeat.length ? (
          <div className="track-grid">
            {onRepeat.map((track) => (
              <TrackCard key={track.id} track={track} featured onEdit={onEdit} />
            ))}
          </div>
        ) : (
          <p className="muted-inline">Nothing on repeat right now.</p>
        )}
      </section>

      {/* Favorites */}
      <section className="section-card">
        <div className="section-card-head">
          <div>
            <h3>All-time favorites</h3>
            <small>{favorites.length} tracks</small>
          </div>
        </div>
        {favorites.length ? (
          <div className="track-list">
            {favorites.map((track) => (
              <TrackRow key={track.id} track={track} onEdit={onEdit} />
            ))}
          </div>
        ) : (
          <p className="muted-inline">Star tracks to add them here.</p>
        )}
      </section>

      {/* Discovering */}
      {discovering.length > 0 && (
        <section className="section-card">
          <div className="section-card-head">
            <h3>Just discovering</h3>
            <small>{discovering.length} tracks</small>
          </div>
          <div className="track-list">
            {discovering.map((track) => (
              <TrackRow key={track.id} track={track} onEdit={onEdit} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function TrackCard({
  track,
  featured,
  onEdit,
}: {
  track: HubItem;
  featured?: boolean;
  onEdit: (item: HubItem) => void;
}) {
  const d = track.details as {
    artist?: string;
    genre?: string;
    mood?: string;
    spotifyUrl?: string;
    youtubeUrl?: string;
  };

  return (
    <article className={`track-card ${featured ? "featured" : ""}`} onClick={() => onEdit(track)}>
      <div className="track-cover">
        <Play size={20} fill="currentColor" />
      </div>
      <div className="track-info">
        <strong>{track.title}</strong>
        <small>{d.artist || "Unknown artist"}</small>
        {(d.genre || d.mood) && (
          <div className="track-tags">
            {d.genre && <em>{d.genre}</em>}
            {d.mood && <em>{d.mood}</em>}
          </div>
        )}
      </div>
      <div className="track-links">
        {d.spotifyUrl && (
          <a
            href={d.spotifyUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="track-link spotify"
            title="Open in Spotify"
          >
            Spotify
          </a>
        )}
        {d.youtubeUrl && (
          <a
            href={d.youtubeUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="track-link youtube"
            title="Open in YouTube"
          >
            YouTube
          </a>
        )}
      </div>
    </article>
  );
}

function TrackRow({ track, onEdit }: { track: HubItem; onEdit: (item: HubItem) => void }) {
  const d = track.details as { artist?: string; spotifyUrl?: string; youtubeUrl?: string };
  return (
    <article className="track-row" onClick={() => onEdit(track)}>
      <span className="track-play">
        <Play size={11} fill="currentColor" />
      </span>
      <div>
        <strong>{track.title}</strong>
        <small>{d.artist || "Unknown artist"}</small>
      </div>
      <div className="track-links">
        {d.spotifyUrl && (
          <a
            href={d.spotifyUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="track-link-mini spotify"
          >
            Spotify
          </a>
        )}
        {d.youtubeUrl && (
          <a
            href={d.youtubeUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="track-link-mini youtube"
          >
            YT
          </a>
        )}
      </div>
    </article>
  );
}

// ─── PLAYING TAB ─────────────────────────────────────

function PlayingTab({
  items,
  onAdd,
  onEdit,
}: {
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
}) {
  const learning = items.filter((i) => i.status === "learning");
  const wantTo = items.filter((i) => i.status === "want to");
  const canPlay = items.filter((i) => i.status === "know it");

  if (!items.length) {
    return (
      <section className="section-card">
        <EmptyState
          title="Nothing to practice yet."
          copy="Add songs you're learning, with chords and progress."
          section="music"
          onAdd={() => onAdd("playing")}
        />
      </section>
    );
  }

  return (
    <div className="music-playing-layout">
      {/* Currently learning */}
      <section className="section-card music-learning">
        <div className="section-card-head">
          <div>
            <h3>Currently learning</h3>
            <small>{learning.length} songs</small>
          </div>
          <AddButton section="music" onClick={() => onAdd("playing")} compact />
        </div>
        {learning.length ? (
          <div className="practice-grid">
            {learning.map((song) => (
              <PracticeCard key={song.id} song={song} onEdit={onEdit} />
            ))}
          </div>
        ) : (
          <p className="muted-inline">Add songs you're actively practicing.</p>
        )}
      </section>

      {/* Want to learn */}
      <section className="section-card">
        <div className="section-card-head">
          <div>
            <h3>Want to learn</h3>
            <small>{wantTo.length} songs</small>
          </div>
        </div>
        {wantTo.length ? (
          <div className="practice-list">
            {wantTo.map((song) => (
              <PracticeRow key={song.id} song={song} onEdit={onEdit} />
            ))}
          </div>
        ) : (
          <p className="muted-inline">A wishlist of songs to learn later.</p>
        )}
      </section>

      {/* Can play */}
      {canPlay.length > 0 && (
        <section className="section-card">
          <div className="section-card-head">
            <div>
              <h3>Can play</h3>
              <small>{canPlay.length} songs</small>
            </div>
          </div>
          <div className="practice-list">
            {canPlay.map((song) => (
              <PracticeRow key={song.id} song={song} onEdit={onEdit} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PracticeCard({ song, onEdit }: { song: HubItem; onEdit: (item: HubItem) => void }) {
  const d = song.details as {
    artist?: string;
    instrument?: string;
    difficulty?: string;
    progress?: number;
    chordsUrl?: string;
  };
  const progress = Number(d.progress ?? 0);

  return (
    <article className="practice-card" onClick={() => onEdit(song)}>
      <div className="practice-head">
        <div>
          <strong>{song.title}</strong>
          <small>{d.artist}</small>
        </div>
        <StatusPill tone={d.difficulty === "hard" ? "warm" : d.difficulty === "easy" ? "success" : "neutral"}>
          {d.difficulty ?? "medium"}
        </StatusPill>
      </div>

      <div className="practice-instrument">
        <Guitar size={11} /> {d.instrument ?? "guitar"}
      </div>

      <div className="practice-progress">
        <ProgressBar value={progress} showLabel size="thin" />
      </div>

      {song.note && <p className="practice-notes">{song.note}</p>}

      {d.chordsUrl && (
        <a
          href={d.chordsUrl}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="practice-chords-link"
        >
          Open chords →
        </a>
      )}
    </article>
  );
}

function PracticeRow({ song, onEdit }: { song: HubItem; onEdit: (item: HubItem) => void }) {
  const d = song.details as { artist?: string; instrument?: string; difficulty?: string };
  return (
    <article className="practice-row" onClick={() => onEdit(song)}>
      <span className="practice-glyph">
        <Guitar size={12} />
      </span>
      <div>
        <strong>{song.title}</strong>
        <small>
          {d.artist}
          {d.instrument && ` · ${d.instrument}`}
        </small>
      </div>
      {d.difficulty && <em className="difficulty-chip">{d.difficulty}</em>}
    </article>
  );
}