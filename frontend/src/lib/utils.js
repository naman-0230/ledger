// ─── DATE UTILS ──────────────────────────────────────────

export function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function isoAddDays(base, days) {
  const d = new Date(`${base}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function displayDate(value, options = { month: "short", day: "numeric" }) {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.valueOf()) ? null : new Intl.DateTimeFormat(undefined, options).format(date);
}

export function dateDistance(value) {
  if (!value) return null;
  const from = new Date(`${todayISO()}T00:00:00`).valueOf();
  const to = new Date(`${value}T00:00:00`).valueOf();
  return Math.round((to - from) / 86_400_000);
}

export function daysBetween(a, b) {
  return Math.abs(
    Math.round(
      (new Date(`${a}T00:00:00`).valueOf() - new Date(`${b}T00:00:00`).valueOf()) / 86_400_000,
    ),
  );
}

export function relativeDay(value) {
  const d = dateDistance(value);
  if (d === null) return "";
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  if (d === -1) return "Yesterday";
  if (d > 0 && d <= 7) return `In ${d} days`;
  if (d < 0 && d >= -7) return `${Math.abs(d)} days ago`;
  return displayDate(value) ?? "";
}

// ─── TEXT UTILS ──────────────────────────────────────────

export function titleCase(value) {
  return value.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function truncate(text, n) {
  return text.length > n ? `${text.slice(0, n).trim()}…` : text;
}

export function highlightMatch(text, term) {
  if (!term) return [{ text, match: false }];
  const lower = text.toLowerCase();
  const t = term.toLowerCase();
  const parts = [];
  let i = 0;
  while (i < text.length) {
    const idx = lower.indexOf(t, i);
    if (idx === -1) {
      parts.push({ text: text.slice(i), match: false });
      break;
    }
    if (idx > i) parts.push({ text: text.slice(i, idx), match: false });
    parts.push({ text: text.slice(idx, idx + t.length), match: true });
    i = idx + t.length;
  }
  return parts;
}

// ─── MONEY UTILS ─────────────────────────────────────────

// ─── MONEY UTILS ─────────────────────────────────────────

export function formatMoney(value, currency = "INR") {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;

  try {
    // INR displays as "₹1,23,456.78" (Indian numbering system)
    // Others use Intl default
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString(undefined, {
      minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

// Compact money (₹12k, ₹1.2L, $1.5M) for tight spaces
export function formatMoneyCompact(value, currency = "INR") {
  if (value === null || value === undefined || value === "") return null;
  const amount = Math.abs(Number(value));
  if (!Number.isFinite(amount)) return null;

  const sign = Number(value) < 0 ? "-" : "";
  const symbol = getCurrencySymbol(currency);

  if (currency === "INR") {
    if (amount >= 10000000) return `${sign}${symbol}${(amount / 10000000).toFixed(1)}Cr`;
    if (amount >= 100000) return `${sign}${symbol}${(amount / 100000).toFixed(1)}L`;
    if (amount >= 1000) return `${sign}${symbol}${(amount / 1000).toFixed(1)}k`;
    return `${sign}${symbol}${amount.toFixed(0)}`;
  }

  if (amount >= 1000000) return `${sign}${symbol}${(amount / 1000000).toFixed(1)}M`;
  if (amount >= 1000) return `${sign}${symbol}${(amount / 1000).toFixed(1)}k`;
  return `${sign}${symbol}${amount.toFixed(0)}`;
}

function getCurrencySymbol(currency) {
  const map = { INR: "₹", USD: "$", EUR: "€", GBP: "£", JPY: "¥", CAD: "C$", AUD: "A$" };
  return map[currency] ?? `${currency} `;
}

export function sumAmounts(items) {
  return items.reduce((sum, item) => sum + Number(item.amount ?? 0), 0);
}

// ─── STATUS UTILS ────────────────────────────────────────

const COMPLETE_STATUSES = new Set([
  "done",
  "complete",
  "completed",
  "finished",
  "settled",
  "received",
  "mastered",
]);

export function isComplete(item) {
  return COMPLETE_STATUSES.has(item.status.toLowerCase());
}

// ─── HABIT UTILS ─────────────────────────────────────────

// Weekday index of a YYYY-MM-DD date, 0=Sun..6=Sat
function weekdayOf(iso) {
  return new Date(`${iso}T00:00:00`).getDay();
}

// Is this date an "expected" day for the given habit?
// Handles all 6 frequency modes.
export function habitExpectedOnDate(habit, iso) {
  const details = habit?.details ?? {};
  const mode = details.frequencyMode ?? details.frequency ?? "daily";
  const day = weekdayOf(iso);

  switch (mode) {
    case "daily":
      return true;
    case "weekdays":
      return day >= 1 && day <= 5;
    case "weekends":
      return day === 0 || day === 6;
    case "specific-days":
      return Array.isArray(details.frequencyDays)
        ? details.frequencyDays.includes(day)
        : false;
    // For X-per-week and X-per-month, every day is "possible" — the streak
    // logic evaluates the week/month totals instead.
    case "x-per-week":
    case "x-per-month":
      return true;
    default:
      return true;
  }
}

// Get all check-in dates for a habit as a Set (for O(1) lookup)
function checkinsSet(habitId, checkins) {
  return new Set(
    checkins
      .filter((c) => c.habitId === habitId)
      .map((c) => c.checkedDate),
  );
}

// Return the Monday of the ISO week containing a given date
function mondayOf(iso) {
  const d = new Date(`${iso}T00:00:00`);
  const day = d.getDay();
  const daysBack = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - daysBack);
  return d.toISOString().slice(0, 10);
}

// Return YYYY-MM (first day) of the month containing a given date
function monthOf(iso) {
  return iso.slice(0, 7) + "-01";
}

// Add N days to an ISO date
function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

// Count check-ins for a habit within a date window (inclusive)
function countCheckinsIn(habitId, checkins, fromIso, toIso) {
  return checkins.filter(
    (c) =>
      c.habitId === habitId &&
      c.checkedDate >= fromIso &&
      c.checkedDate <= toIso,
  ).length;
}

// Advance backward one "unit" for streak counting.
// For daily-ish modes, one unit = one day.
// For x-per-week, one unit = one week (evaluated Sun-Sat).
// For x-per-month, one unit = one month.
function prevUnit(iso, mode) {
  if (mode === "x-per-week") {
    // Go back to Monday of previous week
    return addDays(mondayOf(iso), -7);
  }
  if (mode === "x-per-month") {
    const d = new Date(`${iso}T00:00:00`);
    d.setMonth(d.getMonth() - 1);
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  }
  return addDays(iso, -1);
}

// Was the habit "satisfied" for the unit at this cursor date?
// - Daily-ish: check-in exists for this exact date
// - x-per-week: at least N check-ins in the ISO week
// - x-per-month: at least N check-ins in the month
function unitSatisfied(habit, cursor, checkinsList) {
  const details = habit?.details ?? {};
  const mode = details.frequencyMode ?? details.frequency ?? "daily";

  if (mode === "x-per-week") {
    const monday = mondayOf(cursor);
    const sunday = addDays(monday, 6);
    const target = Number(details.frequencyCount ?? 1);
    return countCheckinsIn(habit.id, checkinsList, monday, sunday) >= target;
  }
  if (mode === "x-per-month") {
    const first = monthOf(cursor);
    const nextFirst = (() => {
      const d = new Date(`${first}T00:00:00`);
      d.setMonth(d.getMonth() + 1);
      return d.toISOString().slice(0, 10);
    })();
    const lastDay = addDays(nextFirst, -1);
    const target = Number(details.frequencyCount ?? 1);
    return countCheckinsIn(habit.id, checkinsList, first, lastDay) >= target;
  }

  // Daily-ish modes → check for check-in on this exact date
  const set = checkinsSet(habit.id, checkinsList);
  return set.has(cursor);
}

// Advance the "cursor" to the previous expected day (used for streak counting
// in daily-ish modes with skipAllowance).
function prevExpected(habit, cursor) {
  let c = addDays(cursor, -1);
  let safety = 0;
  while (!habitExpectedOnDate(habit, c) && safety < 30) {
    c = addDays(c, -1);
    safety += 1;
  }
  return c;
}

// STREAK — frequency-aware + skip-allowance-aware.
// Returns the current streak count.
export function habitStreak(habitOrId, checkins, habits) {
  // Backward compatibility: allow (habitId, checkins) OR (habit, checkins, habits)
  let habit = null;
  if (typeof habitOrId === "object" && habitOrId !== null) {
    habit = habitOrId;
  } else if (Array.isArray(habits)) {
    habit = habits.find((h) => h.id === habitOrId) ?? null;
  }
  const habitId = habit ? habit.id : habitOrId;

  // If no habit metadata available, fall back to simple daily counting
  if (!habit) {
    const set = new Set(
      checkins.filter((c) => c.habitId === habitId).map((c) => c.checkedDate),
    );
    const today = todayISO();
    let cursor = today;
    if (!set.has(cursor)) cursor = addDays(cursor, -1);
    let count = 0;
    while (set.has(cursor)) {
      count += 1;
      cursor = addDays(cursor, -1);
    }
    return count;
  }

  const details = habit.details ?? {};
  const mode = details.frequencyMode ?? details.frequency ?? "daily";
  const skipAllowance = Number(details.skipAllowance ?? 0);
  const today = todayISO();

  // ─── x-per-week / x-per-month ───
  // Count backward by unit (week or month). Streak = consecutive units that hit target.
  if (mode === "x-per-week" || mode === "x-per-month") {
    let cursor = today;
    // If current unit isn't satisfied yet, start counting from previous unit.
    // But grace period: allow the current unit to still be in progress.
    if (!unitSatisfied(habit, cursor, checkins)) {
      cursor = prevUnit(cursor, mode);
    }
    let count = 0;
    let safety = 0;
    while (unitSatisfied(habit, cursor, checkins) && safety < 500) {
      count += 1;
      cursor = prevUnit(cursor, mode);
      safety += 1;
    }
    return count;
  }

  // ─── Daily / weekdays / weekends / specific-days ───
  // Walk backward through EXPECTED days. Count check-ins. Skip allowance = permitted misses
  // per rolling 7-day window.
  const set = checkinsSet(habitId, checkins);
  let cursor = today;

  // Skip to a valid expected day
  if (!habitExpectedOnDate(habit, cursor)) {
    cursor = prevExpected(habit, cursor);
  }

  // Grace: if today is expected but not yet checked, start from previous expected
  if (habitExpectedOnDate(habit, cursor) && !set.has(cursor)) {
    cursor = prevExpected(habit, cursor);
  }

  let count = 0;
  let missesInLast7 = 0;
  let safety = 0;
  const missWindow = []; // rolling window of expected-day results

  while (safety < 400) {
    if (set.has(cursor)) {
      count += 1;
      missWindow.unshift(true);
    } else {
      // Missed an expected day
      missWindow.unshift(false);
      missesInLast7 = missWindow.slice(0, 7).filter((v) => !v).length;
      if (missesInLast7 > skipAllowance) {
        // Broken streak
        break;
      }
      // Otherwise: still counted as "streak alive," add 1 for the miss? No — a miss
      // shouldn't count toward count, but skipAllowance means we don't break.
      // count stays same, streak continues.
    }
    // Trim window to 7 entries
    if (missWindow.length > 7) missWindow.length = 7;

    cursor = prevExpected(habit, cursor);
    safety += 1;
  }

  return count;
}

export function habitCheckedToday(habitId, checkins) {
  return checkins.some(
    (c) => c.habitId === habitId && c.checkedDate === todayISO(),
  );
}

// Last N days for the heatmap, marked with "expected" and "checked" flags.
// The habit object is optional — if provided, we can gray out non-target days.
export function habitLastNDays(habitId, checkins, n = 30, habit = null) {
  const values = new Set(
    checkins.filter((c) => c.habitId === habitId).map((c) => c.checkedDate),
  );
  const result = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = isoAddDays(todayISO(), -i);
    const checked = values.has(date);
    const expected = habit ? habitExpectedOnDate(habit, date) : true;
    result.push({ date, checked, expected });
  }
  return result;
}

// Compare this week vs last week — for the "vs last week" indicator on cards
export function habitWeekComparison(habitId, checkins) {
  const today = todayISO();
  const thisMonday = mondayOf(today);
  const lastMonday = addDays(thisMonday, -7);
  const lastSunday = addDays(thisMonday, -1);

  const thisWeekCount = countCheckinsIn(habitId, checkins, thisMonday, today);
  const lastWeekCount = countCheckinsIn(
    habitId,
    checkins,
    lastMonday,
    lastSunday,
  );

  return {
    thisWeek: thisWeekCount,
    lastWeek: lastWeekCount,
    delta: thisWeekCount - lastWeekCount,
  };
}

// Get the details for a specific day's check-in (note / unitCount / etc)
export function getCheckinDetails(habitId, iso, checkins) {
  const match = checkins.find(
    (c) => c.habitId === habitId && c.checkedDate === iso,
  );
  return match?.details ?? null;
}

// ─── FINANCE UTILS ───────────────────────────────────────

export function monthlyBucket(items, months = 5) {
  const buckets = new Map();
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    buckets.set(key, { income: 0, expense: 0 });
  }
  for (const item of items) {
    if (item.type !== "income" && item.type !== "expense") continue;
    const dateStr = item.dueDate ?? item.createdAt.slice(0, 10);
    const key = dateStr.slice(0, 7);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    const amount = Number(item.amount ?? 0);
    if (item.type === "income") bucket.income += amount;
    else bucket.expense += amount;
  }
  return Array.from(buckets.entries()).map(([key, val]) => {
    const [y, m] = key.split("-");
    const label = new Intl.DateTimeFormat(undefined, { month: "short" }).format(
      new Date(Number(y), Number(m) - 1, 1),
    );
    return { label, income: val.income, expense: val.expense };
  });
}

export function tripSpent(tripId, items) {
  return items
    .filter((i) => i.type === "expense" && i.details?.tripId === tripId)
    .reduce((sum, i) => sum + Number(i.amount ?? 0), 0);
}

// ─── ARRAY UTILS ─────────────────────────────────────────

export function groupBy(items, keyFn) {
  return items.reduce((acc, item) => {
    const key = keyFn(item);
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
}

// ─── LOCAL STORAGE HELPERS ───────────────────────────────

export function lsGet(key) {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function lsSet(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // silently ignore quota errors
  }
}

// ─── DAYS SINCE ──────────────────────────────────────────

export function daysSinceDate(dateStr) {
  if (!dateStr) return null;
  const d = dateDistance(dateStr);
  return d === null ? null : -d;
}


// ─── GROW / PRACTICE-LOG UTILS (Round 1) ────────────────

/**
 * Get the practice log array from an item's details.
 * Returns [] if missing.
 */
export function getPracticeLog(item) {
  return Array.isArray(item?.details?.practiceLog)
    ? item.details.practiceLog
    : [];
}

/**
 * Get the ISO date of the most recent practice entry, or null.
 */
export function getLastPracticedDate(item) {
  const log = getPracticeLog(item);
  if (log.length === 0) return null;
  const sorted = log
    .map((e) => e.date)
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a));
  return sorted[0] ?? null;
}

/**
 * Total time invested in a Grow item, in minutes, computed from practice log.
 * Falls back to `details.timeInvested` (in hours, converted to minutes) if
 * practice log is empty (used by legacy Hobby items).
 */
export function getTotalPracticeMinutes(item) {
  const log = getPracticeLog(item);
  const fromLog = log.reduce(
    (s, e) => s + (Number(e.durationMinutes) || 0),
    0,
  );
  if (fromLog > 0) return fromLog;
  const legacyHours = Number(item?.details?.timeInvested);
  return Number.isFinite(legacyHours) ? legacyHours * 60 : 0;
}

/**
 * Practice streak: consecutive days ending today (or yesterday) that have
 * at least one practice entry.
 */
export function practiceStreak(item) {
  const log = getPracticeLog(item);
  if (log.length === 0) return 0;

  const dateSet = new Set(log.map((e) => e.date).filter(Boolean));
  const today = todayISO();
  let cursor = today;

  // Grace: if today has no entry, start from yesterday
  if (!dateSet.has(cursor)) {
    cursor = isoAddDays(cursor, -1);
  }

  let count = 0;
  let safety = 0;
  while (dateSet.has(cursor) && safety < 500) {
    count += 1;
    cursor = isoAddDays(cursor, -1);
    safety += 1;
  }
  return count;
}

/**
 * Days since last practice. Returns null if never practiced.
 */
export function daysSinceLastPractice(item) {
  const last = getLastPracticedDate(item);
  if (!last) return null;
  return daysSinceDate(last);
}

/**
 * Staleness: is this item "stale" (not touched in `thresholdDays` days)?
 * Uses lastPracticedDate first, falls back to item.updatedAt.
 * Returns { stale: bool, daysSince: number|null }.
 */
export function getStaleness(item, thresholdDays = 30) {
  const lastPractice = getLastPracticedDate(item);
  let daysSince = null;

  if (lastPractice) {
    daysSince = daysSinceDate(lastPractice);
  } else if (item?.updatedAt) {
    const iso = item.updatedAt.slice(0, 10);
    daysSince = daysSinceDate(iso);
  }

  return {
    stale: daysSince !== null && daysSince >= thresholdDays,
    daysSince,
  };
}

/**
 * Average practice quality (1-5) across all logged entries.
 * Returns null if no entries have quality.
 */
export function averagePracticeQuality(item) {
  const log = getPracticeLog(item);
  const rated = log.filter((e) => Number(e.quality) > 0);
  if (rated.length === 0) return null;
  const sum = rated.reduce((s, e) => s + Number(e.quality), 0);
  return sum / rated.length;
}

// ─── Cost helpers (Round 5) ────────────────────

/**
 * Total cost = manual `details.totalCost` (opening balance/lump-sum) + sum of `entry.cost` in practice log.
 */
export function getTotalCost(item) {
  const manual = Number(item?.details?.totalCost ?? 0);
  const log = getPracticeLog(item);
  const fromLog = log.reduce((s, e) => s + (Number(e.cost) || 0), 0);
  return manual + fromLog;
}

/**
 * Cost breakdown split.
 */
export function getCostBreakdown(item) {
  const manual = Number(item?.details?.totalCost ?? 0);
  const log = getPracticeLog(item);
  const fromLog = log.reduce((s, e) => s + (Number(e.cost) || 0), 0);
  return {
    manual,
    fromLog,
    total: manual + fromLog,
    sessionsWithCost: log.filter((e) => Number(e.cost) > 0).length,
  };
}

// ─── Consistency indicator (Round 5) ────────────────────

/**
 * Compare hobby's frequency goal to actual sessions this rolling window.
 * Returns { targetPerMonth, actualPerMonth, ratio, status }
 * status: 'on-track' | 'below' | 'above' | 'no-goal'
 */
export function getHobbyConsistency(item, options = {}) {
  const goal = item?.details?.frequencyGoal;
  if (!goal || goal === "when-inspired") {
    return { status: "no-goal", targetPerMonth: null, actualPerMonth: 0, ratio: null };
  }

  // Target sessions per month for each frequency
  const targetMap = {
    daily: 30,
    weekly: 4.3,
    biweekly: 2.15,
    monthly: 1,
  };
  const targetPerMonth = targetMap[goal] ?? null;
  if (targetPerMonth === null) {
    return { status: "no-goal", targetPerMonth: null, actualPerMonth: 0, ratio: null };
  }

  // Count sessions in the last 30 days
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const log = getPracticeLog(item);
  const recent = log.filter((e) => e.date >= thirtyDaysAgo);
  const actualPerMonth = recent.length;

  const ratio = actualPerMonth / targetPerMonth;

  let status;
  if (ratio >= 1.2) status = "above";
  else if (ratio >= 0.7) status = "on-track";
  else status = "below";

  return { status, targetPerMonth, actualPerMonth, ratio };
}

// ─── Monthly time-invested breakdown (Round 5) ────────────────────

/**
 * Returns [{ monthLabel, monthKey, minutes, hours, sessions }]
 * for the last N months (default 6), ordered oldest → newest.
 */
export function getMonthlyTimeInvested(item, monthsBack = 6) {
  const log = getPracticeLog(item);
  const now = new Date();
  const buckets = [];

  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const monthLabel = new Intl.DateTimeFormat(undefined, { month: "short" }).format(d);
    buckets.push({ monthKey, monthLabel, minutes: 0, sessions: 0 });
  }

  for (const entry of log) {
    if (!entry.date) continue;
    const entryKey = entry.date.slice(0, 7);
    const bucket = buckets.find((b) => b.monthKey === entryKey);
    if (bucket) {
      bucket.sessions++;
      bucket.minutes += Number(entry.durationMinutes) || 0;
    }
  }

  return buckets.map((b) => ({
    ...b,
    hours: b.minutes > 0 ? +(b.minutes / 60).toFixed(1) : 0,
  }));
}