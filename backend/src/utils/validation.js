// ─── Input validation / cleaning helpers ─────────────────
// Used across all routes to sanitize user input safely.

export function cleanTags(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((tag) => typeof tag === "string")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 12);
}

export function cleanDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : null;
}

export function cleanAmount(value) {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(2) : null;
}

export function cleanDetails(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};
}

export function cleanRecurrence(value) {
  if (
    typeof value === "string" &&
    ["daily", "weekly", "monthly", "yearly"].includes(value)
  ) {
    return value;
  }
  return null;
}

export function cleanInterval(value) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 && n < 100 ? n : 1;
}

export function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}