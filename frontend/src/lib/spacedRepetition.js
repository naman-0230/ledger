// ─── SM-2 spaced repetition algorithm ────────────────────────────
// A simplified variant of the SuperMemo 2 algorithm used by Anki.
// Each card carries: { interval, ease, reps, lapses, nextDueDate, lastReviewedDate }
//
// Rating 1 (Again) — forgot completely → reset
// Rating 2 (Hard)  — barely remembered → smaller interval bump, ease drops
// Rating 3 (Good)  — recalled OK       → interval × ease, ease unchanged
// Rating 4 (Easy)  — instant recall    → interval × ease × 1.3, ease grows

import { todayISO, isoAddDays } from "./utils";

// Default review state for a brand-new card
export function defaultReview() {
  return {
    interval: 0,            // days until next review (0 = new, review today)
    ease: 2.5,              // multiplier — starts at 2.5, floor 1.3, ceiling ~3.0
    reps: 0,                // successful review count (resets on lapse)
    lapses: 0,              // total times "Again" was pressed
    nextDueDate: null,      // null = never scheduled → treat as due today
    lastReviewedDate: null, // ISO YYYY-MM-DD or null
  };
}

// Get review state from an item's details (with defaults if missing)
export function getReview(item) {
  const r = item?.details?.review ?? {};
  return {
    interval: Number.isFinite(r.interval) ? r.interval : 0,
    ease: Number.isFinite(r.ease) ? r.ease : 2.5,
    reps: Number.isFinite(r.reps) ? r.reps : 0,
    lapses: Number.isFinite(r.lapses) ? r.lapses : 0,
    nextDueDate: r.nextDueDate ?? null,
    lastReviewedDate: r.lastReviewedDate ?? null,
  };
}

// Is this card due for review today (or overdue)?
// Rules:
// - Mastered items are NEVER due (user opts out).
// - No nextDueDate → treat as new card, due today.
// - nextDueDate <= today → due.
export function isDue(item, todayIso = todayISO()) {
  if (item.status === "mastered") return false;
  const r = getReview(item);
  if (!r.nextDueDate) return true;
  return r.nextDueDate <= todayIso;
}

// Days overdue (positive = overdue, 0 = due today, negative = future)
export function daysOverdue(item, todayIso = todayISO()) {
  if (item.status === "mastered") return null;
  const r = getReview(item);
  if (!r.nextDueDate) return 0; // new = due today
  const due = new Date(`${r.nextDueDate}T00:00:00`).valueOf();
  const today = new Date(`${todayIso}T00:00:00`).valueOf();
  return Math.floor((today - due) / 86_400_000);
}

// Apply a rating and return the new review state.
// Does not mutate — returns a fresh object to save back to details.review.
export function applyRating(current, rating) {
  const r = { ...current };
  const today = todayISO();

  r.lastReviewedDate = today;

  switch (rating) {
    case 1: // Again — reset progress
      r.reps = 0;
      r.lapses = (r.lapses ?? 0) + 1;
      r.interval = 1;
      r.ease = Math.max(1.3, (r.ease ?? 2.5) - 0.2);
      break;

    case 2: // Hard
      r.reps = (r.reps ?? 0) + 1;
      r.ease = Math.max(1.3, (r.ease ?? 2.5) - 0.15);
      if (r.reps === 1) {
        r.interval = 1;
      } else if (r.reps === 2) {
        r.interval = 3;
      } else {
        r.interval = Math.round((r.interval ?? 1) * 1.2);
      }
      break;

    case 3: // Good
      r.reps = (r.reps ?? 0) + 1;
      // ease unchanged
      if (r.reps === 1) {
        r.interval = 1;
      } else if (r.reps === 2) {
        r.interval = 4;
      } else {
        r.interval = Math.round((r.interval ?? 1) * r.ease);
      }
      break;

    case 4: // Easy
      r.reps = (r.reps ?? 0) + 1;
      r.ease = Math.min(3.0, (r.ease ?? 2.5) + 0.15);
      if (r.reps === 1) {
        r.interval = 4;
      } else if (r.reps === 2) {
        r.interval = 7;
      } else {
        r.interval = Math.round((r.interval ?? 1) * r.ease * 1.3);
      }
      break;

    default:
      // Unknown rating — no change
      return current;
  }

  // Cap interval to something reasonable (365 days) to prevent runaway
  r.interval = Math.max(1, Math.min(365, r.interval));
  r.nextDueDate = isoAddDays(today, r.interval);

  return r;
}

// Return the study queue: due cards ordered by "most overdue first",
// then by interval ascending (harder cards more frequent).
// Optionally filter by section/type and deck.
export function buildQueue(items, options = {}) {
  const { type = null, deck = null, cardIds = null, todayIso = todayISO(), limit = null } = options;

  let candidates;

  if (cardIds && cardIds.length > 0) {
    // Explicit card list — use these exact cards regardless of due status
    // (used by calendar event clicks — the calendar already computed what's due for that date)
    const idSet = new Set(cardIds);
    candidates = items.filter(
      (i) =>
        !i.isArchived &&
        idSet.has(i.id) &&
        ["vocabulary", "flashcard"].includes(i.type),
    );
  } else {
    // Default: filter by due-today with optional type/deck constraints
    candidates = items.filter((i) => {
      if (i.isArchived) return false;
      if (i.section !== "grow") return false;
      if (type && i.type !== type) return false;
      if (deck) {
        const cardDeck = i.details?.deck?.trim();
        if (cardDeck !== deck) return false;
      }
      if (!["vocabulary", "flashcard"].includes(i.type)) return false;
      return isDue(i, todayIso);
    });
  }

  candidates.sort((a, b) => {
    const ao = daysOverdue(a, todayIso) ?? 0;
    const bo = daysOverdue(b, todayIso) ?? 0;
    if (bo !== ao) return bo - ao;
    const ai = getReview(a).interval;
    const bi = getReview(b).interval;
    return ai - bi;
  });

  if (limit) candidates = candidates.slice(0, limit);
  return candidates;
}

// Split due-count by type for the home tile summary.
export function countDue(items, todayIso = todayISO()) {
  let vocab = 0;
  let flash = 0;
  for (const item of items) {
    if (item.isArchived) continue;
    if (item.section !== "grow") continue;
    if (!isDue(item, todayIso)) continue;
    if (item.type === "vocabulary") vocab++;
    else if (item.type === "flashcard") flash++;
  }
  return { vocab, flash, total: vocab + flash };
}

// Human-readable next-due description (used in cards)
export function nextDueLabel(item, todayIso = todayISO()) {
  const r = getReview(item);
  if (!r.nextDueDate) return "New";
  const overdue = daysOverdue(item, todayIso);
  if (overdue === 0) return "Due today";
  if (overdue > 0) return `Overdue ${overdue}d`;
  return `In ${Math.abs(overdue)}d`;
}

// ─── Review streak helpers ────────────────────────────
// A "review streak" = consecutive days ending today where you reviewed at least one card.
// Uses localStorage since we don't have a review_sessions table.

const REVIEW_HISTORY_KEY = "daybook-review-history";

// Add today to the local review history (called after any card review)
export function markReviewedToday() {
  try {
    const raw = localStorage.getItem(REVIEW_HISTORY_KEY);
    const dates = raw ? JSON.parse(raw) : [];
    const today = todayISO();
    if (!dates.includes(today)) {
      dates.push(today);
      // Keep only last 400 days to stay small
      const trimmed = dates.slice(-400);
      localStorage.setItem(REVIEW_HISTORY_KEY, JSON.stringify(trimmed));
    }
  } catch {
    // Silent
  }
}

// Return current review streak (consecutive days including today or yesterday)
export function reviewStreak() {
  try {
    const raw = localStorage.getItem(REVIEW_HISTORY_KEY);
    if (!raw) return 0;
    const dates = new Set(JSON.parse(raw));
    let cursor = todayISO();
    // Grace: if today isn't marked, start from yesterday
    if (!dates.has(cursor)) cursor = isoAddDays(cursor, -1);
    let count = 0;
    let safety = 0;
    while (dates.has(cursor) && safety < 500) {
      count++;
      cursor = isoAddDays(cursor, -1);
      safety++;
    }
    return count;
  } catch {
    return 0;
  }
}

// Total number of days reviewed in the last N days (for weekly digest etc.)
export function reviewsInLastDays(nDays = 7) {
  try {
    const raw = localStorage.getItem(REVIEW_HISTORY_KEY);
    if (!raw) return 0;
    const dates = new Set(JSON.parse(raw));
    let count = 0;
    for (let i = 0; i < nDays; i++) {
      if (dates.has(isoAddDays(todayISO(), -i))) count++;
    }
    return count;
  } catch {
    return 0;
  }
}