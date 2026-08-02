// ─── Grow → Calendar bridge ────────────────────────────
// Produces synthetic "events" from Grow items for display on the calendar.
// Two kinds:
// 1. Card review due dates (from vocab/flashcards with details.review.nextDueDate)
// 2. Manual practice reminders (from skill/knowledge with details.reminderDate)

import { todayISO } from "./utils";


// Expand a recurring item into a list of occurrence ISO dates within a horizon.
// Only supports daily / weekly / monthly / yearly with an interval.
function expandRecurrence(startDate, recurrence, interval, todayIso, horizonDays) {
  const occurrences = [];
  const start = new Date(`${startDate}T00:00:00`);
  const today = new Date(`${todayIso}T00:00:00`);
  const horizon = new Date(today.getTime() + horizonDays * 86_400_000);

  const cursor = new Date(start);
  const maxIterations = 500; // safety
  let iter = 0;

  while (cursor <= horizon && iter < maxIterations) {
    // Only include if cursor >= today (skip past occurrences)
    if (cursor >= today) {
      const iso = cursor.toISOString().slice(0, 10);
      occurrences.push(iso);
    }

    // Advance cursor by interval
    switch (recurrence) {
      case "daily":
        cursor.setDate(cursor.getDate() + interval);
        break;
      case "weekly":
        cursor.setDate(cursor.getDate() + 7 * interval);
        break;
      case "monthly":
        cursor.setMonth(cursor.getMonth() + interval);
        break;
      case "yearly":
        cursor.setFullYear(cursor.getFullYear() + interval);
        break;
      default:
        return occurrences; // unknown pattern, bail
    }
    iter++;
  }

  return occurrences;
}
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

  // Aggregate review cards due by date
  const dueByDate = new Map();

  for (const item of items) {
    if (item.isArchived) continue;

    // ─── GROW SECTION ─────────────
    if (item.section === "grow") {
      // Vocab + flashcards with review schedule
      if (["vocabulary", "flashcard"].includes(item.type)) {
        if (item.status === "mastered") continue;
        const nextDue = item.details?.review?.nextDueDate;
        if (!nextDue) continue;

        const dueMs = new Date(`${nextDue}T00:00:00`).valueOf();
        const todayMs = new Date(`${todayIso}T00:00:00`).valueOf();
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

      // Manual practice reminders on skills/knowledge
      if (["skill", "knowledge"].includes(item.type)) {
        const rd = item.details?.reminderDate;
        if (!rd) continue;
        const rdMs = new Date(`${rd}T00:00:00`).valueOf();
        const todayMs = new Date(`${todayIso}T00:00:00`).valueOf();
        if (rdMs < todayMs) continue;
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

    // ─── HOBBIES SECTION ─────────────
    if (item.section === "hobbies" && item.type === "hobby") {
      // Recurring hobby session — expand into multiple events across the horizon
      if (item.recurrence && item.dueDate) {
        const occurrences = expandRecurrence(
          item.dueDate,
          item.recurrence,
          item.recurrenceInterval ?? 1,
          todayIso,
          horizonDays,
        );
        for (const occurrenceDate of occurrences) {
          results.push({
            id: `hobby-recur-${item.id}-${occurrenceDate}`,
            itemId: item.id,
            title: `🎨 ${item.title}`,
            type: "hobby-recurring",
            subtitle: item.details?.reminderNote ?? "Recurring hobby session",
            date: occurrenceDate,
            source: "hobbies",
            url: null,
          });
        }
        continue;
      }

      // One-off reminder via details.reminderDate
      const rd = item.details?.reminderDate;
      if (!rd) continue;
      const rdMs = new Date(`${rd}T00:00:00`).valueOf();
      const todayMs = new Date(`${todayIso}T00:00:00`).valueOf();
      if (rdMs < todayMs) continue;
      if (rdMs > horizonMs) continue;

      results.push({
        id: `hobby-reminder-${item.id}`,
        itemId: item.id,
        title: `🎨 ${item.title}`,
        type: "hobby-reminder",
        subtitle: item.details?.reminderNote ?? "Hobby reminder",
        date: rd,
        source: "hobbies",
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
      itemId: null,
      title: `📖 Review · ${total} card${total === 1 ? "" : "s"}`,
      type: "review",
      subtitle,
      date,
      source: "grow",
      url: null,
      cardIds: bucket.ids,
    });
  }

  results.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  return results;
}