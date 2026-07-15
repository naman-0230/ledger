import type { ParsedQuickAdd, SectionKey } from "./types";
import { isoAddDays, todayISO } from "./utils";

// Smart parser for the quick-add bar
//   buy groceries #tomorrow @plan $45
//   call mom #fri @people
//   !finish tutorial @grow
//
// Grammar:
//   ! at start → pinned
//   @section  → routes to section (defaults to plan/task)
//   #date     → dueDate. Accepts: today, tomorrow, mon-sun, nextweek, YYYY-MM-DD
//   $amount   → numeric amount (with optional decimal)
//   rest      → title

const SECTION_ALIASES: Record<string, SectionKey> = {
  plan: "plan",
  task: "plan",
  todo: "plan",
  grow: "grow",
  learn: "grow",
  learning: "grow",
  study: "grow",
  hobby: "hobbies",
  hobbies: "hobbies",
  guide: "guides",
  guides: "guides",
  finance: "finance",
  money: "finance",
  expense: "finance",
  spend: "finance",
  income: "finance",
  wish: "wishlist",
  wishlist: "wishlist",
  buy: "wishlist",
  travel: "travel",
  trip: "travel",
  news: "news",
  headline: "news",
  people: "people",
  person: "people",
  vault: "vault",
  doc: "vault",
  document: "vault",
  home: "homecare",
  chore: "homecare",
  house: "homecare",
  car: "vehicle",
  vehicle: "vehicle",
  reflect: "reflection",
  reflection: "reflection",
  journal: "reflection",
  media: "media",
  movie: "media",
  show: "media",
  book: "media",
  fitness: "fitness",
  workout: "fitness",
  body: "fitness",
  gym: "fitness",
  music: "music",
  song: "music",
  track: "music",
};

// If section is set but type is ambiguous, pick a sensible default
const DEFAULT_TYPE: Record<SectionKey, string> = {
  plan: "task",
  grow: "knowledge",
  hobbies: "hobby",
  guides: "guide",
  finance: "expense",
  wishlist: "entertainment",
  travel: "trip",
  news: "headline",
  people: "person",
  vault: "document",
  homecare: "chore",
  vehicle: "service",
  reflection: "weekly review",
  media: "movie",
  fitness: "workout",
  music: "listening",
};

const WEEKDAY_MAP: Record<string, number> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, weds: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

function parseDate(token: string): string | null {
  const t = token.toLowerCase();
  if (t === "today") return todayISO();
  if (t === "tomorrow" || t === "tmr" || t === "tom") return isoAddDays(todayISO(), 1);
  if (t === "yesterday") return isoAddDays(todayISO(), -1);
  if (t === "nextweek" || t === "next-week") return isoAddDays(todayISO(), 7);
  if (t === "nextmonth") return isoAddDays(todayISO(), 30);

  // Weekday: find next occurrence
  if (t in WEEKDAY_MAP) {
    const target = WEEKDAY_MAP[t];
    const now = new Date(`${todayISO()}T00:00:00`);
    const currentDay = now.getDay();
    let diff = target - currentDay;
    if (diff <= 0) diff += 7;
    return isoAddDays(todayISO(), diff);
  }

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;

  // MM-DD or MM/DD (assume current year)
  if (/^\d{1,2}[-/]\d{1,2}$/.test(t)) {
    const [m, d] = t.split(/[-/]/).map(Number);
    const year = new Date().getFullYear();
    const iso = `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : null;
  }

  // "3d" → 3 days from now, "2w" → 2 weeks
  const rel = /^(\d+)([dwm])$/.exec(t);
  if (rel) {
    const n = Number(rel[1]);
    const unit = rel[2];
    if (unit === "d") return isoAddDays(todayISO(), n);
    if (unit === "w") return isoAddDays(todayISO(), n * 7);
    if (unit === "m") return isoAddDays(todayISO(), n * 30);
  }

  return null;
}

export function parseQuickAdd(input: string): ParsedQuickAdd {
  let text = input.trim();
  let isPinned = false;
  let section: SectionKey | null = null;
  let dueDate: string | null = null;
  let amount: string | null = null;

  // Pin prefix
  if (text.startsWith("!")) {
    isPinned = true;
    text = text.slice(1).trim();
  }

  // @section
  const sectionMatch = text.match(/(?:^|\s)@([a-z]+)/i);
  if (sectionMatch) {
    const alias = sectionMatch[1].toLowerCase();
    if (alias in SECTION_ALIASES) {
      section = SECTION_ALIASES[alias];
    }
    text = text.replace(sectionMatch[0], " ").trim();
  }

  // #date
  const dateMatch = text.match(/(?:^|\s)#([\w-/]+)/);
  if (dateMatch) {
    const parsed = parseDate(dateMatch[1]);
    if (parsed) dueDate = parsed;
    text = text.replace(dateMatch[0], " ").trim();
  }

  // $amount
  const amountMatch = text.match(/(?:^|\s)\$(\d+(?:\.\d{1,2})?)/);
  if (amountMatch) {
    amount = Number(amountMatch[1]).toFixed(2);
    text = text.replace(amountMatch[0], " ").trim();
  }

  // Clean up whitespace
  const title = text.replace(/\s+/g, " ").trim();

  // If amount is set but no section, assume finance
  if (amount && !section) section = "finance";

  const finalSection: SectionKey = section ?? "plan";
  const finalType = DEFAULT_TYPE[finalSection];

  return {
    title,
    section: finalSection,
    type: finalType,
    dueDate,
    amount,
    isPinned,
    needsMoreInfo: !title,
  };
}

// Human-readable preview of what will be created
export function quickAddPreview(parsed: ParsedQuickAdd): string {
  const parts: string[] = [];
  parts.push(parsed.section);
  if (parsed.type !== "task" && parsed.type !== "entry") parts.push(`· ${parsed.type}`);
  if (parsed.dueDate) parts.push(`· ${parsed.dueDate}`);
  if (parsed.amount) parts.push(`· $${parsed.amount}`);
  if (parsed.isPinned) parts.push(`· pinned`);
  return parts.join(" ");
}