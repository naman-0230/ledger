import type { RecurrenceUnit } from "./types";
import { isoAddDays } from "./utils";

export function nextOccurrence(
  fromDate: string,
  unit: RecurrenceUnit,
  interval = 1,
): string {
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
  }
}

// Given a due date, roll it forward until it's in the future
// (handles missed renewals — e.g., subscription due 3 months ago rolls forward to next future date)
export function rollForwardToFuture(
  fromDate: string,
  unit: RecurrenceUnit,
  interval = 1,
): string {
  let cursor = fromDate;
  const today = new Date().toISOString().slice(0, 10);
  let safety = 0;
  while (cursor < today && safety < 500) {
    cursor = nextOccurrence(cursor, unit, interval);
    safety += 1;
  }
  return cursor;
}