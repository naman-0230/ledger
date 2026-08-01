// ─── Finance period helpers ─────────────

// Given a period key, return { start, end, label, previousStart, previousEnd, previousLabel }
// All dates as ISO YYYY-MM-DD strings.
export function periodRange(period, anchor = new Date()) {
  const now = new Date(anchor);

  switch (period) {
    case "week": {
      // Monday of current week
      const day = now.getDay();
      const daysBack = day === 0 ? 6 : day - 1;
      const start = new Date(now);
      start.setDate(now.getDate() - daysBack);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);

      const prevStart = new Date(start);
      prevStart.setDate(start.getDate() - 7);
      const prevEnd = new Date(prevStart);
      prevEnd.setDate(prevStart.getDate() + 6);

      return {
        start: toIso(start),
        end: toIso(end),
        label: `This week`,
        previousStart: toIso(prevStart),
        previousEnd: toIso(prevEnd),
        previousLabel: "Last week",
      };
    }

    case "month": {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0);

      return {
        start: toIso(start),
        end: toIso(end),
        label: new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(start),
        previousStart: toIso(prevStart),
        previousEnd: toIso(prevEnd),
        previousLabel: new Intl.DateTimeFormat(undefined, { month: "long" }).format(prevStart),
      };
    }

    case "quarter": {
      const q = Math.floor(now.getMonth() / 3);
      const start = new Date(now.getFullYear(), q * 3, 1);
      const end = new Date(now.getFullYear(), q * 3 + 3, 0);
      const prevStart = new Date(now.getFullYear(), (q - 1) * 3, 1);
      const prevEnd = new Date(now.getFullYear(), q * 3, 0);

      return {
        start: toIso(start),
        end: toIso(end),
        label: `Q${q + 1} ${start.getFullYear()}`,
        previousStart: toIso(prevStart),
        previousEnd: toIso(prevEnd),
        previousLabel: `Q${((q - 1 + 4) % 4) + 1}`,
      };
    }

    case "year": {
      const start = new Date(now.getFullYear(), 0, 1);
      const end = new Date(now.getFullYear(), 11, 31);
      const prevStart = new Date(now.getFullYear() - 1, 0, 1);
      const prevEnd = new Date(now.getFullYear() - 1, 11, 31);

      return {
        start: toIso(start),
        end: toIso(end),
        label: String(now.getFullYear()),
        previousStart: toIso(prevStart),
        previousEnd: toIso(prevEnd),
        previousLabel: String(now.getFullYear() - 1),
      };
    }

    case "all":
    default:
      return {
        start: "1970-01-01",
        end: toIso(new Date(now.getFullYear() + 100, 0, 1)),
        label: "All time",
        previousStart: null,
        previousEnd: null,
        previousLabel: null,
      };
  }
}

function toIso(d) {
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

// Get a transaction's effective date (dueDate first, then createdAt)
export function transactionDate(item) {
  if (item.dueDate) return item.dueDate;
  if (item.createdAt) return item.createdAt.slice(0, 10);
  return null;
}

// Filter finance items to a period
export function filterByPeriod(items, period) {
  const { start, end } = periodRange(period);
  return items.filter((i) => {
    const date = transactionDate(i);
    if (!date) return false;
    return date >= start && date <= end;
  });
}

// Filter to a previous period (for trend comparisons)
export function filterByPreviousPeriod(items, period) {
  const { previousStart, previousEnd } = periodRange(period);
  if (!previousStart) return [];
  return items.filter((i) => {
    const date = transactionDate(i);
    if (!date) return false;
    return date >= previousStart && date <= previousEnd;
  });
}