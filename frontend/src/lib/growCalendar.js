// ─── Grow → Calendar bridge ────────────────────────────
// Produces synthetic "events" from Grow items for display on the calendar.
// Two kinds:
// 1. Card review due dates (from vocab/flashcards with details.review.nextDueDate)
// 2. Manual practice reminders (from skill/knowledge with details.reminderDate)

import { todayISO } from "./utils";

/**
 * Convert grow items into calendar-friendly release objects.
 * Reuses the same shape as media releases (used by CalendarShell) so the
 * calendar can render them alongside media events.
 *
 * Returns array of:
 * {
 *   id, itemId, title, type: 'review' | 'reminder',
 *   subtitle, date, source: 'grow', url: null
 * }
 */
export function getGrowCalendarEvents(items, options = {}) {
  const { todayIso = todayISO(), horizonDays = 90 } = options;
  const results = [];

  const horizonMs = new Date(`${todayIso}T00:00:00`).valueOf() + horizonDays * 86_400_000;

  // Aggregate cards due by date (many cards can be due on the same day)
  const dueByDate = new Map();

  for (const item of items) {
    if (item.isArchived) continue;
    if (item.section !== "grow") continue;

    // ─── Cards (vocab + flashcards) with review schedule ───
    if (["vocabulary", "flashcard"].includes(item.type)) {
      if (item.status === "mastered") continue;
      const nextDue = item.details?.review?.nextDueDate;
      if (!nextDue) continue; // never scheduled — will show as due-today via SR flow anyway

      const dueMs = new Date(`${nextDue}T00:00:00`).valueOf();
      const todayMs = new Date(`${todayIso}T00:00:00`).valueOf();

      // Only include due dates within horizon (past-due dates all bucket into today)
      const effectiveDate = dueMs < todayMs ? todayIso : nextDue;
      if (new Date(`${effectiveDate}T00:00:00`).valueOf() > horizonMs) continue;

      if (!dueByDate.has(effectiveDate)) {
        dueByDate.set(effectiveDate, { vocab: 0, flash: 0, ids: [] });
      }
      const bucket = dueByDate.get(effectiveDate);
      if (item.type === "vocabulary") bucket.vocab++;
      else bucket.flash++;
      bucket.ids.push(item.id);
    }

    // ─── Manual practice reminders on skills/knowledge ───
    if (["skill", "knowledge"].includes(item.type)) {
      const rd = item.details?.reminderDate;
      if (!rd) continue;
      const rdMs = new Date(`${rd}T00:00:00`).valueOf();
      const todayMs = new Date(`${todayIso}T00:00:00`).valueOf();
      if (rdMs < todayMs) continue; // skip past reminders
      if (rdMs > horizonMs) continue;

      results.push({
        id: `grow-reminder-${item.id}`,
        itemId: item.id,
        title: `🎯 ${item.title}`,
        type: "reminder",
        subtitle: item.details?.reminderNote ?? "Practice reminder",
        date: rd,
        source: "grow",
        url: null,
      });
    }
  }

  // Convert aggregated review buckets into single events per day
  for (const [date, bucket] of dueByDate.entries()) {
    const total = bucket.vocab + bucket.flash;
    let subtitle;
    if (bucket.vocab > 0 && bucket.flash > 0) {
      subtitle = `${bucket.vocab} vocab · ${bucket.flash} flashcards due`;
    } else if (bucket.vocab > 0) {
      subtitle = `${bucket.vocab} vocab card${bucket.vocab === 1 ? "" : "s"} due`;
    } else {
      subtitle = `${bucket.flash} flashcard${bucket.flash === 1 ? "" : "s"} due`;
    }

    results.push({
      id: `grow-review-${date}`,
      itemId: null, // no single item — clicking should open a review session
      title: `📖 Review · ${total} card${total === 1 ? "" : "s"}`,
      type: "review",
      subtitle,
      date,
      source: "grow",
      url: null,
      // Special: cardIds so we can start a session with these exact cards
      cardIds: bucket.ids,
    });
  }

  results.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  return results;
}