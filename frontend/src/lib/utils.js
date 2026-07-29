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

export function formatMoney(value, currency = "USD") {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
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

export function habitStreak(habitId, checkins) {
  const values = new Set(
    checkins.filter((c) => c.habitId === habitId).map((c) => c.checkedDate),
  );
  const cursor = new Date(`${todayISO()}T00:00:00`);
  if (!values.has(todayISO())) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (values.has(cursor.toISOString().slice(0, 10))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

export function habitCheckedToday(habitId, checkins) {
  return checkins.some((c) => c.habitId === habitId && c.checkedDate === todayISO());
}

export function habitLastNDays(habitId, checkins, n = 30) {
  const values = new Set(
    checkins.filter((c) => c.habitId === habitId).map((c) => c.checkedDate),
  );
  const result = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = isoAddDays(todayISO(), -i);
    result.push({ date, checked: values.has(date) });
  }
  return result;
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