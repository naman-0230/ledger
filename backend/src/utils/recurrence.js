// Date math helpers for recurring items

function isoAddDays(base, days) {
  const d = new Date(`${base}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function nextOccurrence(fromDate, unit, interval = 1) {
  const base = new Date(`${fromDate}T00:00:00`);
  const n = Math.max(1, interval);

  switch (unit) {
    case "daily":
      return isoAddDays(fromDate, n);
    case "weekly":
      return isoAddDays(fromDate, n * 7);
    case "monthly": {
      const d = new Date(base);
      d.setMonth(d.getMonth() + n);
      return d.toISOString().slice(0, 10);
    }
    case "yearly": {
      const d = new Date(base);
      d.setFullYear(d.getFullYear() + n);
      return d.toISOString().slice(0, 10);
    }
    default:
      return fromDate;
  }
}

// Roll forward until date is today or later
export function rollForwardToFuture(fromDate, unit, interval = 1) {
  let cursor = fromDate;
  const today = new Date().toISOString().slice(0, 10);
  let safety = 0;
  while (cursor < today && safety < 500) {
    cursor = nextOccurrence(cursor, unit, interval);
    safety += 1;
  }
  return cursor;
}