import { CheckCircle2, Eye, Flame, Loader2, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { applyRating, buildQueue, markReviewedToday, reviewStreak } from "../../lib/spacedRepetition";
import { useSetting } from "../../hooks/useSettings";
import Button from "../shared/Button";

const API_URL = import.meta.env.VITE_API_URL;

// Key for resuming a session that was escaped mid-way.
// Cleared on session complete or when filter differs.
const SESSION_KEY = "daybook-review-session";

// Normalize a filter for stable comparison (sort arrays like cardIds)
function normalizeFilter(filter) {
  if (!filter) return {};
  const normalized = { ...filter };
  if (Array.isArray(normalized.cardIds)) {
    normalized.cardIds = [...normalized.cardIds].sort((a, b) => a - b);
  }
  return normalized;
}

function loadSession(filter) {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const filterMatch =
      JSON.stringify(normalizeFilter(parsed.filter)) ===
      JSON.stringify(normalizeFilter(filter));
    if (!filterMatch) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveSession(state) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
  } catch {}
}

function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}

export default function ReviewSession({ items, filter = {}, onExit, onCardUpdated }) {
  // Read the user's setting for max cards per review session.
  // NOTE: This hook runs at render time. Because the initial queue is
  // built inside a useState initializer (runs only once), the very first
  // session build may use whatever value is available on first render
  // (usually the default 50 while the setting loads). This is fine —
  // the session persists via sessionStorage, and subsequent sessions
  // will use the loaded setting value.
  const maxCards = useSetting("review_max_cards", 50);

  // Try to resume a saved session with the same filter.
  // Otherwise build a fresh queue from items.
  const [state, setState] = useState(() => {
    const saved = loadSession(filter);
    if (saved) {
      // Reconcile queue against current items (some may have been deleted)
      const currentIdsSet = new Set(items.map((i) => i.id));
      const validQueue = saved.queueIds.filter((id) => currentIdsSet.has(id));
      // Adjust index if past end
      const index = Math.min(saved.index, validQueue.length);
      return {
        queueIds: validQueue,
        index,
        reviewedCount: saved.reviewedCount ?? 0,
        ratingCounts: saved.ratingCounts ?? { 1: 0, 2: 0, 3: 0, 4: 0 },
        filter: normalizeFilter(filter),
      };
    }
    // Fresh queue: build from due cards (or use explicit cardIds if provided).
    // We reference maxCards here — it may be the default (50) on very first
    // render if the setting hasn't loaded yet, which is acceptable.
    const queue = buildQueue(items, { ...filter, limit: maxCards ?? 50 });
    return {
      queueIds: queue.map((c) => c.id),
      index: 0,
      reviewedCount: 0,
      ratingCounts: { 1: 0, 2: 0, 3: 0, 4: 0 },
      filter: normalizeFilter(filter),
    };
  });

  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState(null);
  const [hintLoading, setHintLoading] = useState(false);

  // Resolve current card from id (defensive against stale items array)
  const itemsMap = useMemo(() => {
    const map = new Map();
    for (const i of items) map.set(i.id, i);
    return map;
  }, [items]);

  const currentCard = state.queueIds[state.index]
    ? itemsMap.get(state.queueIds[state.index])
    : null;

  const totalInSession = state.queueIds.length;
  const isDone = state.index >= totalInSession;

  // Persist state whenever it changes (mid-session)
  useEffect(() => {
    if (isDone) {
      clearSession();
    } else {
      saveSession(state);
    }
  }, [state, isDone]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e) {
      if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
      if (isDone || saving) return;

      if (e.key === " " || e.key === "Enter") {
        if (!revealed) {
          e.preventDefault();
          setRevealed(true);
        }
      } else if (["1", "2", "3", "4"].includes(e.key) && revealed) {
        e.preventDefault();
        handleRating(Number(e.key));
      } else if (e.key === "Escape") {
        onExit?.();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed, isDone, saving, state.index]);

  async function handleRating(rating) {
    if (!currentCard || saving) return;
    setSaving(true);

    const currentReview = currentCard.details?.review ?? {};
    const newReview = applyRating(currentReview, rating);

    try {
      const res = await fetch(`${API_URL}/items/${currentCard.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          details: {
            ...(currentCard.details ?? {}),
            review: newReview,
          },
        }),
      });
      if (!res.ok) throw new Error();

      markReviewedToday();
      onCardUpdated?.();

      // Advance
      setState((prev) => ({
        ...prev,
        index: prev.index + 1,
        reviewedCount: prev.reviewedCount + 1,
        ratingCounts: {
          ...prev.ratingCounts,
          [rating]: prev.ratingCounts[rating] + 1,
        },
      }));
      setRevealed(false);
      setHint(null);
    } catch {
      // Silent — could show a toast here
    } finally {
      setSaving(false);
    }
  }

  async function fetchHint() {
    if (!currentCard || hintLoading) return;
    setHintLoading(true);
    try {
      const d = currentCard.details ?? {};
      const word = currentCard.title;
      const meaning =
        currentCard.type === "flashcard"
          ? (d.back ?? currentCard.note)
          : (d.meaning ?? currentCard.note);

      const res = await fetch(`${API_URL}/ai/daybook/review-hint`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word, meaning }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setHint(data.hint);
    } catch {
      setHint("Could not generate hint. Try again.");
    } finally {
      setHintLoading(false);
    }
  }

  function handleFinish() {
    clearSession();
    onExit?.();
  }

  // ─── Session complete screen ───
  if (isDone) {
    const streak = reviewStreak();
    return (
      <div className="review-session review-done">
        <div className="review-done-icon">
          <CheckCircle2 size={48} />
        </div>
        <h2>Session complete!</h2>
        <p className="review-done-count">
          You reviewed <b>{state.reviewedCount}</b> card
          {state.reviewedCount === 1 ? "" : "s"}.
        </p>

        {streak > 1 && (
          <div className="review-streak-badge">
            <Flame size={16} />
            <span>
              <b>{streak}-day</b> review streak
            </span>
          </div>
        )}

        {state.reviewedCount > 0 && (
          <div className="review-done-breakdown">
            {[
              { key: 1, label: "Again", color: "rgb(239, 68, 68)" },
              { key: 2, label: "Hard", color: "rgb(234, 179, 8)" },
              { key: 3, label: "Good", color: "rgb(59, 130, 246)" },
              { key: 4, label: "Easy", color: "rgb(34, 197, 94)" },
            ]
              .filter((r) => state.ratingCounts[r.key] > 0)
              .map((r) => (
                <div key={r.key} className="review-done-stat">
                  <b style={{ color: r.color }}>{state.ratingCounts[r.key]}</b>
                  <small>{r.label}</small>
                </div>
              ))}
          </div>
        )}

        <div className="review-done-actions">
          <Button variant="primary" onClick={handleFinish}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  // Guard: current card missing (deleted mid-session, etc.) — skip
  if (!currentCard) {
    return (
      <div className="review-session review-done">
        <p className="detail-muted">This card is no longer available.</p>
        <Button variant="primary" onClick={handleFinish}>
          Exit
        </Button>
      </div>
    );
  }

  // ─── Active review screen ───
  const d = currentCard.details ?? {};
  const isFlashcard = currentCard.type === "flashcard";
  const isVocab = currentCard.type === "vocabulary";
  const back = isFlashcard ? d.back ?? currentCard.note : d.meaning ?? currentCard.note;

  return (
    <div className="review-session">
      {/* Header: progress + exit */}
      <div className="review-header">
        <div className="review-progress">
          <div className="review-progress-bar">
            <div
              className="review-progress-fill"
              style={{ width: `${(state.index / totalInSession) * 100}%` }}
            />
          </div>
          <small>
            Card {state.index + 1} of {totalInSession}
            {state.reviewedCount > 0 && state.reviewedCount !== state.index && (
              <em style={{ marginLeft: 8, fontStyle: "normal" }}>
                (resumed)
              </em>
            )}
          </small>
        </div>
        <button
          className="review-exit"
          onClick={onExit}
          aria-label="Exit session"
          title="Exit (Esc) — resumes later"
        >
          <X size={14} />
        </button>
      </div>

      {/* Card meta */}
      <div className="review-card-meta">
        {isFlashcard && d.deck && <em className="review-chip">📚 {d.deck}</em>}
        {isVocab && d.language && d.language !== "english" && (
          <em className="review-chip">{d.language}</em>
        )}
        {isVocab && d.wordType && <em className="review-chip">{d.wordType}</em>}
        <em className="review-chip review-chip-type">
          {currentCard.type === "flashcard" ? "flashcard" : "vocabulary"}
        </em>
      </div>

      {/* Card face */}
      <div className="review-card">
        <div className="review-card-front">
          <small className="review-face-label">
            {isFlashcard ? "Front" : "Word"}
          </small>
          <p className={isVocab ? "review-word" : ""}>{currentCard.title}</p>
          {isVocab && d.pronunciation && (
            <em className="review-pronunciation">/{d.pronunciation}/</em>
          )}
        </div>

        {revealed ? (
          <div className="review-card-back">
            <small className="review-face-label">
              {isFlashcard ? "Back" : "Meaning"}
            </small>
            <p>{back}</p>
            {isVocab && d.example && (
              <blockquote className="review-example">"{d.example}"</blockquote>
            )}
          </div>
        ) : (
          <button
            type="button"
            className="review-reveal-btn"
            onClick={() => setRevealed(true)}
          >
            <Eye size={14} /> Reveal
            <span className="review-shortcut">Space</span>
          </button>
        )}
      </div>

      {/* Rating buttons */}
      {revealed && (
        <div className="review-ratings">
          <button
            className="review-rating-btn rate-again"
            onClick={() => handleRating(1)}
            disabled={saving}
            title="Forgot completely — reset (1)"
          >
            <span>Again</span>
            <em>&lt; 1 min</em>
            <span className="review-shortcut">1</span>
          </button>
          <button
            className="review-rating-btn rate-hard"
            onClick={() => handleRating(2)}
            disabled={saving}
            title="Barely remembered (2)"
          >
            <span>Hard</span>
            <em>{nextIntervalPreview(currentCard, 2)}</em>
            <span className="review-shortcut">2</span>
          </button>
          <button
            className="review-rating-btn rate-good"
            onClick={() => handleRating(3)}
            disabled={saving}
            title="Recalled OK (3)"
          >
            <span>Good</span>
            <em>{nextIntervalPreview(currentCard, 3)}</em>
            <span className="review-shortcut">3</span>
          </button>
          <button
            className="review-rating-btn rate-easy"
            onClick={() => handleRating(4)}
            disabled={saving}
            title="Instant recall (4)"
          >
            <span>Easy</span>
            <em>{nextIntervalPreview(currentCard, 4)}</em>
            <span className="review-shortcut">4</span>
          </button>
        </div>
      )}

      {/* AI hint for failed recall */}
      {revealed && !hint && !hintLoading && (
        <div className="review-hint-section">
          <button className="review-explain-btn" onClick={fetchHint}>
            <Sparkles size={12} /> Explain differently (AI)
          </button>
          <p className="review-hint-text">
            Rate your recall · shortcuts 1 · 2 · 3 · 4
          </p>
        </div>
      )}

      {hintLoading && (
        <div className="review-hint-section">
          <Loader2 size={13} className="spin" />
          <span className="review-hint-text">Getting a memory trick…</span>
        </div>
      )}

      {hint && (
        <div className="review-ai-hint">
          <Sparkles size={12} />
          <p>{hint}</p>
        </div>
      )}

      {!revealed && (
        <p className="review-hint-text">
          Try to recall the answer, then reveal · Space or Enter
        </p>
      )}
    </div>
  );
}

function nextIntervalPreview(card, rating) {
  const current = card.details?.review ?? {};
  const preview = applyRating(current, rating);
  const days = preview.interval;
  if (days === 1) return "1 day";
  if (days < 30) return `${days} days`;
  if (days < 365) return `${Math.round(days / 30)} mo`;
  return `${(days / 365).toFixed(1)} yr`;
}