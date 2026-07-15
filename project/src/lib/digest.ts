import type { HabitCheckin, HubItem } from "./types";
import { isComplete } from "./utils";

export type WeeklyDigest = {
  weekOf: string;
  weekOfLabel: string;
  tasksCompleted: number;
  tasksAdded: number;
  habitCheckins: number;
  topHabit: { title: string; count: number } | null;
  moneySpent: number;
  moneyEarned: number;
  currency: string;
  itemsCreated: number;
  reflectionsWritten: number;
  moodAverage: number | null;
  entriesBySection: Array<{ section: string; count: number }>;
};

// Compute the Monday-Sunday week window for the given date (default: today)
function weekWindow(fromDate = new Date()): { start: Date; end: Date; weekOf: string } {
  const d = new Date(fromDate);
  const day = d.getDay(); // 0=Sun, 1=Mon
  const daysBackToMonday = day === 0 ? 6 : day - 1;
  const start = new Date(d);
  start.setDate(d.getDate() - daysBackToMonday);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return {
    start,
    end,
    weekOf: start.toISOString().slice(0, 10),
  };
}

export function computeWeeklyDigest(
  items: HubItem[],
  checkins: HabitCheckin[],
  fromDate = new Date(),
): WeeklyDigest {
  const { start, end, weekOf } = weekWindow(fromDate);
  const startIso = start.toISOString();
  const endIso = end.toISOString();

  const inWindow = (iso: string) => iso >= startIso && iso < endIso;

  // Tasks
  const tasks = items.filter((i) => i.section === "plan" && i.type === "task");
  const tasksCompleted = tasks.filter(
    (t) => isComplete(t) && inWindow(t.updatedAt),
  ).length;
  const tasksAdded = tasks.filter((t) => inWindow(t.createdAt)).length;

  // Habit check-ins
  const startDay = start.toISOString().slice(0, 10);
  const endDay = end.toISOString().slice(0, 10);
  const weekCheckins = checkins.filter(
    (c) => c.checkedDate >= startDay && c.checkedDate < endDay,
  );
  const habitCheckinsCount = weekCheckins.length;

  // Top habit
  const habitCounts = new Map<number, number>();
  for (const c of weekCheckins) {
    habitCounts.set(c.habitId, (habitCounts.get(c.habitId) ?? 0) + 1);
  }
  let topHabit: WeeklyDigest["topHabit"] = null;
  if (habitCounts.size > 0) {
    const [topId, topCount] = [...habitCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const habit = items.find((i) => i.id === topId);
    if (habit) topHabit = { title: habit.title, count: topCount };
  }

  // Finance
  const transactions = items.filter(
    (i) =>
      i.section === "finance" &&
      (i.type === "income" || i.type === "expense") &&
      inWindow(i.createdAt),
  );
  const moneyEarned = transactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const moneySpent = transactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount ?? 0), 0);
  const currency = transactions[0]?.currency ?? "USD";

  // Items created this week (any section)
  const created = items.filter((i) => inWindow(i.createdAt));
  const itemsCreated = created.length;

  // Reflections + mood
  const reflections = items.filter(
    (i) => i.section === "reflection" && inWindow(i.createdAt),
  );
  const reflectionsWritten = reflections.length;
  const moods = reflections
    .map((r) => (r.details as { mood?: number })?.mood)
    .filter((m): m is number => typeof m === "number");
  const moodAverage = moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : null;

  // Section breakdown
  const sectionCounts = new Map<string, number>();
  for (const item of created) {
    sectionCounts.set(item.section, (sectionCounts.get(item.section) ?? 0) + 1);
  }
  const entriesBySection = [...sectionCounts.entries()]
    .map(([section, count]) => ({ section, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const weekOfLabel = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(start);

  return {
    weekOf,
    weekOfLabel,
    tasksCompleted,
    tasksAdded,
    habitCheckins: habitCheckinsCount,
    topHabit,
    moneySpent,
    moneyEarned,
    currency,
    itemsCreated,
    reflectionsWritten,
    moodAverage,
    entriesBySection,
  };
}
