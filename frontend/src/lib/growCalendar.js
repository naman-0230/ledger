// ─── Grow → Calendar bridge ────────────────────────────
// Produces synthetic "events" from Grow items for display on the calendar.
// Kinds:
// 1. Card review due dates (from vocab/flashcards with details.review.nextDueDate)
// 2. Manual practice reminders (from skill/knowledge with details.reminderDate)
// 3. Hobby sessions (recurring or one-off reminders)
// 4. People dates (birthdays, anniversaries, important dates)

import { todayISO } from "./utils";

// Format a Date as YYYY-MM-DD using its LOCAL calendar date, not UTC.
// (Date.toISOString() always converts to UTC first, which shifts the date
// by one day for any timezone ahead of UTC — e.g. IST. This avoids that.)
function toLocalISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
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
      const iso = toLocalISODate(cursor);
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

// Expand a yearly-recurring date across the horizon.
// Returns ISO occurrence dates from today (inclusive) to horizon.
function expandYearlyRecurrence(startDate, todayIso, horizonDays) {
  const occurrences = [];
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
  if (!match) return occurrences;

  const month = Number(match[2]);
  const day = Number(match[3]);
  const today = new Date(`${todayIso}T00:00:00`);
  const horizon = new Date(today.getTime() + horizonDays * 86_400_000);

  // Start with this year's occurrence
  let year = today.getFullYear();
  const maxIterations = 10; // horizon can span at most ~1 year, so at most 2 occurrences
  let iter = 0;

  while (iter < maxIterations) {
    const candidate = new Date(year, month - 1, day);
    if (candidate > horizon) break;
    if (candidate >= today) {
      occurrences.push(toLocalISODate(candidate));
    }
    year++;
    iter++;
  }

  return occurrences;
}

// How many years between two dates (used for "Turns 30" or "5 years strong")
function computeAgeAt(birthDate, targetDate) {
  const birth = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  const target = /^(\d{4})-(\d{2})-(\d{2})$/.exec(targetDate);
  if (!birth || !target) return null;
  const years = Number(target[1]) - Number(birth[1]);
  return years >= 0 ? years : null;
}

/**
 * Convert grow/hobby/people items into calendar-friendly release objects.
 * Reuses the same shape as media releases (used by CalendarShell) so the
 * calendar can render them alongside media events.
 *
 * Returns array of:
 * {
 *   id, itemId, title, type: 'review' | 'reminder' | 'hobby-recurring' |
 *     'hobby-reminder' | 'person-birthday' | 'person-anniversary' | 'person-important',
 *   subtitle, date, source: 'grow' | 'hobbies' | 'people', url: null
 * }
 */
export function getGrowCalendarEvents(items, options = {}) {
  const { todayIso = todayISO(), horizonDays = 365 } = options; // extended horizon for birthdays
  const results = [];

  const horizonMs = new Date(`${todayIso}T00:00:00`).valueOf() + horizonDays * 86_400_000;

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
      // Recurring hobby session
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

      // One-off reminder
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

        // ─── WISHLIST SECTION ─────────────
    if (item.section === "wishlist") {
      const todayMs = new Date(`${todayIso}T00:00:00`).valueOf();

      // Skincare expiration dates
      if (item.type === "skincare") {
        const expDate = item.details?.expirationDate;
        if (expDate) {
          const expMs = new Date(`${expDate}T00:00:00`).valueOf();
          if (expMs >= todayMs && expMs <= horizonMs) {
            results.push({
              id: `wish-expire-${item.id}`,
              itemId: item.id,
              title: `⏰ ${item.title} expires`,
              type: "wish-expiration",
              subtitle: item.details?.brand
                ? `${item.details.brand} · expires`
                : "Product expiration",
              date: expDate,
              source: "wishlist",
              url: null,
            });
          }
        }
      }

      // Revisit dates (for items still in want-to)
      const revisitDate = item.details?.revisitDate;
      if (revisitDate && item.status === "want to") {
        const revMs = new Date(`${revisitDate}T00:00:00`).valueOf();
        if (revMs >= todayMs && revMs <= horizonMs) {
          results.push({
            id: `wish-revisit-${item.id}`,
            itemId: item.id,
            title: `🔔 Revisit: ${item.title}`,
            type: "wish-revisit",
            subtitle: "Time to reconsider this wish",
            date: revisitDate,
            source: "wishlist",
            url: null,
          });
        }
      }
    }
    // ─── TRAVEL SECTION ─────────────
    if (item.section === "travel") {
      const todayMs = new Date(`${todayIso}T00:00:00`).valueOf();

      if (item.type === "trip") {
        const startDate = item.details?.startDate ?? item.dueDate;
        const endDate = item.details?.endDate ?? startDate;
        if (!startDate) continue;

        const startMs = new Date(`${startDate}T00:00:00`).valueOf();
        const endMs = new Date(`${endDate}T00:00:00`).valueOf();

        if (endMs < todayMs) continue;
        if (startMs > horizonMs) continue;

        for (let ms = Math.max(startMs, todayMs); ms <= Math.min(endMs, horizonMs); ms += 86_400_000) {
          const dayIso = new Date(ms).toISOString().slice(0, 10);
          const isStart = dayIso === startDate;
          const isEnd = dayIso === endDate;
          const isSingleDay = startDate === endDate;

          let subtitle;
          if (isSingleDay) subtitle = "Trip";
          else if (isStart) subtitle = "Trip starts";
          else if (isEnd) subtitle = "Trip ends";
          else subtitle = "Trip day";

          results.push({
            id: `travel-trip-${item.id}-${dayIso}`,
            itemId: item.id,
            title: `✈️ ${item.title}`,
            type: "travel-trip",
            subtitle,
            date: dayIso,
            source: "travel",
            url: null,
          });
        }
        continue;
      }

      if (item.type === "document") {
        const expDate = item.details?.expirationDate;
        if (!expDate) continue;
        const expMs = new Date(`${expDate}T00:00:00`).valueOf();
        if (expMs < todayMs) continue;
        if (expMs > horizonMs) continue;

        results.push({
          id: `travel-doc-${item.id}`,
          itemId: item.id,
          title: `📄 ${item.title} expires`,
          type: "travel-doc-expiration",
          subtitle: item.details?.docType ?? "Travel document",
          date: expDate,
          source: "travel",
          url: null,
        });
        continue;
      }

      if (item.type === "itinerary") {
        const itinDate = item.details?.date;
        if (!itinDate) continue;
        const itinMs = new Date(`${itinDate}T00:00:00`).valueOf();
        if (itinMs < todayMs) continue;
        if (itinMs > horizonMs) continue;

        const time = item.details?.time;
        const subtitle = time
          ? `${time}${item.details?.location ? ` · ${item.details.location}` : ""}`
          : item.details?.location ?? "Itinerary item";

        results.push({
          id: `travel-itin-${item.id}`,
          itemId: item.id,
          title: `📍 ${item.title}`,
          type: "travel-itinerary",
          subtitle,
          date: itinDate,
          source: "travel",
          url: null,
        });
      }
    }

        // ─── VAULT SECTION ─────────────
    if (item.section === "vault" && item.type !== "external") {
      const todayMs = new Date(`${todayIso}T00:00:00`).valueOf();
      const d = item.details ?? {};

      // Document expiration dates
      const expDate = d.expirationDate ?? d.warrantyEndDate ?? d.renewalDate;
      if (expDate) {
        const expMs = new Date(`${expDate}T00:00:00`).valueOf();
        if (expMs >= todayMs && expMs <= horizonMs) {
          const iconMap = {
            document: "📄",
            warranty: "📦",
            insurance: "🛡️",
          };
          const icon = iconMap[item.type] ?? "🔐";
          const typeLabel = item.type === "insurance" ? "renews" : "expires";

          results.push({
            id: `vault-exp-${item.id}`,
            itemId: item.id,
            title: `${icon} ${item.title} ${typeLabel}`,
            type: "vault-expiration",
            subtitle: d.issuedBy ?? d.insurer ?? d.brand ?? item.type,
            date: expDate,
            source: "vault",
            url: null,
          });
        }
      }
    }

    // ─── PEOPLE SECTION ─────────────
    if (item.section === "people" && item.type === "person") {
      const d = item.details ?? {};

      // Birthday (yearly recurring)
      if (d.birthday) {
        const occurrences = expandYearlyRecurrence(d.birthday, todayIso, horizonDays);
        for (const occurrenceDate of occurrences) {
          const age = computeAgeAt(d.birthday, occurrenceDate);
          results.push({
            id: `person-birthday-${item.id}-${occurrenceDate}`,
            itemId: item.id,
            title: `🎂 ${item.title}`,
            type: "person-birthday",
            subtitle: age !== null ? `Turns ${age}` : "Birthday",
            date: occurrenceDate,
            source: "people",
            url: null,
          });
        }
      }

      // Anniversary (yearly recurring, if set)
      if (d.anniversary) {
        const occurrences = expandYearlyRecurrence(d.anniversary, todayIso, horizonDays);
        for (const occurrenceDate of occurrences) {
          const years = computeAgeAt(d.anniversary, occurrenceDate);
          const label = d.anniversaryLabel
            ? `${d.anniversaryLabel} anniversary`
            : "Anniversary";
          results.push({
            id: `person-anniversary-${item.id}-${occurrenceDate}`,
            itemId: item.id,
            title: `💝 ${item.title}`,
            type: "person-anniversary",
            subtitle: years !== null && years > 0 ? `${years} years · ${label}` : label,
            date: occurrenceDate,
            source: "people",
            url: null,
          });
        }
      }

      // Important dates with showOnCalendar: true (yearly recurring)
      const importantDates = d.importantDates ?? [];
      for (const impDate of importantDates) {
        if (!impDate.showOnCalendar || !impDate.date) continue;
        const occurrences = expandYearlyRecurrence(impDate.date, todayIso, horizonDays);
        for (const occurrenceDate of occurrences) {
          const years = computeAgeAt(impDate.date, occurrenceDate);
          results.push({
            id: `person-imp-${item.id}-${impDate.id}-${occurrenceDate}`,
            itemId: item.id,
            title: `⭐ ${item.title}`,
            type: "person-important",
            subtitle:
              years !== null && years > 0
                ? `${impDate.label} · ${years}y`
                : impDate.label,
            date: occurrenceDate,
            source: "people",
            url: null,
          });
        }
      }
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