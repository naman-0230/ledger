// ─── Calendar date + positioning helpers ─────────────

// Add days to an ISO date (YYYY-MM-DD)
export function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

// Format a Date to YYYY-MM-DD (local timezone)
export function toIso(d) {
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

// Get Monday of the week containing given ISO date
export function mondayOf(iso) {
  const d = new Date(`${iso}T00:00:00`);
  const day = d.getDay();
  const daysBack = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - daysBack);
  return toIso(d);
}

// Return an array of 7 ISO dates for the week starting at Monday of `iso`
export function weekDays(iso) {
  const monday = mondayOf(iso);
  const days = [];
  for (let i = 0; i < 7; i++) days.push(addDays(monday, i));
  return days;
}

// Human-friendly weekday
export function weekdayLabel(iso, format = "short") {
  const d = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat(undefined, { weekday: format }).format(d);
}

// Human-friendly date, e.g. "Wed · Aug 6"
export function prettyDate(iso) {
  const d = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(d);
}

// Month + year label for the header
export function monthLabel(iso) {
  const d = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(d);
}

// Parse "HH:MM" → minutes since midnight
export function parseTime(str) {
  if (typeof str !== "string" || !/^\d{2}:\d{2}$/.test(str)) return null;
  const [h, m] = str.split(":").map(Number);
  return h * 60 + m;
}

// Format minutes since midnight → "HH:MM"
export function formatTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// Snap minutes to the nearest 15-min slot
export function snapMinutes(minutes, snap = 15) {
  return Math.round(minutes / snap) * snap;
}

// Get today's ISO (local)
export function todayIso() {
  return toIso(new Date());
}

// Given a Y coordinate within the calendar grid (0 = top),
// convert to minutes-since-midnight based on grid pixel height.
export function yToMinutes(y, hourHeightPx) {
  const mins = (y / hourHeightPx) * 60;
  return Math.max(0, Math.min(24 * 60 - 15, snapMinutes(mins)));
}

// Convert minutes-since-midnight → Y offset in pixels
export function minutesToY(minutes, hourHeightPx) {
  return (minutes / 60) * hourHeightPx;
}

// Is this iso date "today"?
export function isToday(iso) {
  return iso === todayIso();
}

// Given a recurring item + a target date, does it "occur" on that day?
export function itemOccursOn(item, iso) {
  if (!item.dueDate) return false;
  const base = item.dueDate;

  // Non-recurring: exact match only
  if (!item.recurrence) {
    return base === iso;
  }

  // Recurring: check if the target date matches the recurrence pattern
  const baseDate = new Date(`${base}T00:00:00`);
  const targetDate = new Date(`${iso}T00:00:00`);
  const interval = item.recurrenceInterval ?? 1;

  // Can't occur before the start date
  if (targetDate < baseDate) return false;

  const diffDays = Math.round(
    (targetDate.valueOf() - baseDate.valueOf()) / 86_400_000,
  );

  switch (item.recurrence) {
    case "daily":
      return diffDays % interval === 0;
    case "weekly":
      return diffDays % (7 * interval) === 0;
    case "monthly": {
      const monthDiff =
        (targetDate.getFullYear() - baseDate.getFullYear()) * 12 +
        (targetDate.getMonth() - baseDate.getMonth());
      return (
        monthDiff % interval === 0 &&
        targetDate.getDate() === baseDate.getDate()
      );
    }
    case "yearly": {
      const yearDiff = targetDate.getFullYear() - baseDate.getFullYear();
      return (
        yearDiff % interval === 0 &&
        targetDate.getMonth() === baseDate.getMonth() &&
        targetDate.getDate() === baseDate.getDate()
      );
    }
    default:
      return false;
  }
}

// Filter items that occur on a specific date (accounts for recurrence)
export function itemsOnDate(items, iso) {
  return items.filter((i) => {
    if (i.isArchived) return false;
    return itemOccursOn(i, iso);
  });
}