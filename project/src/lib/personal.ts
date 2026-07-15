// ─── YOUR PERSONAL CONFIG ─────────────────────────

export const personal = {
  // Your name
  name: "Your name",

  // Avatar
 avatar: { kind: "letter", value: "Y" } as {
  kind: "letter" | "emoji" | "image";
  value: string;
},

  // Sidebar label under your name
  role: "Private space",

  // Accent color
  accentColor: "#d6ff34",

  // Home greeting override (null = default weekday+date)
  greetingOverride: null as string | null,

  // Home headline (use \n for line breaks, *asterisks* for italics)
  homeHeadline: "A quieter place for\n*your whole life.*",

  // Home subtitle
  homeSubtitle: "See what matters, then leave the rest for later.",

  // Custom section subtitles
  sectionSubtitles: {
    plan: "",
    grow: "",
    hobbies: "",
    guides: "",
    finance: "",
    wishlist: "",
    travel: "",
    news: "",
    people: "",
    vault: "",
    homecare: "",
    vehicle: "",
    reflection: "",
    media: "",
    fitness: "",
    music: "",
  } as Record<string, string>,

  // Rename any section. Empty string = default.
  // Examples:
  //   wishlist: "The Library"      → sidebar label + section header
  //   media:    "The Queue"
  //   grow:     "The Study"
  //   finance:  "The Ledger"
  //   travel:   "Elsewhere"
  //   people:   "The Circle"
  //   hobbies:  "For Fun"
  sectionLabels: {
    // wishlist: "The Library",
  } as Record<string, string>,

  // Focus card
  focusCard: {
    mode: "quotes" as "quotes" | "photo" | "goal",
    quotes: [
      "Build a system\nthat gives you\n*more room to live.*",
      "The days are long,\nbut the *years are short.*",
      "Small hinges swing\n*big doors.*",
      "Show up.\nEven imperfectly.\n*Show up.*",
      "Not everything worth doing\nis worth doing *well.*",
    ] as string[],
    photoUrl: "/focus-bg.jpg",
    photoCaption: "somewhere I want to be.",
    goalHeadline: "This month:\n*Ship v1 of the app.*",
    goalCaption: "the one thing that matters",
  },

  // Anniversaries
  anniversaries: [] as Array<{ label: string; date: string; emoji?: string; yearly?: boolean }>,

  // Morning / evening rituals
  morningRituals: [] as string[],
  eveningRituals: [] as string[],
  morningWindow: { start: 5, end: 11 },
  eveningWindow: { start: 19, end: 23 },

  // ─── LIFE MANIFESTO ─────────────────
  // Your values, rules, quotes you want to remember.
  // Appears on /manifesto page + a rotating tile on Home.
  manifesto: {
    // Show the manifesto in sidebar nav
    showInNav: true,

    // Optional headline for the manifesto page
    title: "My Manifesto",
    subtitle: "The things I want to remember.",

    // Core values — the non-negotiables
    // Each has a label + optional description
    values: [
      // Example — replace with your own:
      // { label: "Honesty", description: "Even when it costs me." },
      // { label: "Presence", description: "Whoever I'm with, that's who I'm with." },
      // { label: "Simplicity", description: "Fewer things, done well." },
    ] as Array<{ label: string; description?: string }>,

    // Rules for yourself — behavioral commitments
    rules: [
      // Example:
      // "No phone at the dinner table.",
      // "Read before scrolling in the morning.",
      // "Say no by default.",
    ] as string[],

    // Principles / mental models you want to keep close
    // Different from focusCard quotes — these are permanent lessons, not daily rotations
    principles: [
      // Example:
      // "You can't change how someone treats you, only whether you're around for it.",
      // "The person who cares less has the power. Be the person who cares less.",
      // "Cheap decisions, made often, become expensive lives.",
    ] as string[],

    // People whose thinking shaped yours (with what they taught you)
    influences: [
      // Example:
      // { name: "Marcus Aurelius", takeaway: "You always have control over your response." },
      // { name: "Anne Lamott", takeaway: "Bird by bird, buddy. Just take it bird by bird." },
    ] as Array<{ name: string; takeaway: string }>,

    // Things you're NOT interested in — what you've decided to skip
    // Powerful for staying focused
    nots: [
      // Example:
      // "Building a big audience.",
      // "Optimizing for revenue over quality.",
      // "Networking for its own sake.",
    ] as string[],
  },
};

// ─── HELPERS ─────────────────────

export function personalizedGreeting(): string {
  if (personal.greetingOverride) return personal.greetingOverride;
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(new Date());
  const longDate = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(new Date());
  return `${weekday} · ${longDate}`;
}

export function parseHeadline(text: string): Array<{ text: string; italic: boolean; newline: boolean }> {
  const parts: Array<{ text: string; italic: boolean; newline: boolean }> = [];
  const lines = text.split("\n");
  lines.forEach((line, lineIdx) => {
    const chunks = line.split(/(\*[^*]+\*)/g);
    chunks.forEach((chunk) => {
      if (!chunk) return;
      if (chunk.startsWith("*") && chunk.endsWith("*")) {
        parts.push({ text: chunk.slice(1, -1), italic: true, newline: false });
      } else {
        parts.push({ text: chunk, italic: false, newline: false });
      }
    });
    if (lineIdx < lines.length - 1) {
      parts.push({ text: "", italic: false, newline: true });
    }
  });
  return parts;
}

export function todaysQuote(): string {
  if (personal.focusCard.quotes.length === 0) return "";
  const today = new Date();
  const dayOfYear = Math.floor(
    (today.valueOf() - new Date(today.getFullYear(), 0, 0).valueOf()) / 86_400_000,
  );
  return personal.focusCard.quotes[dayOfYear % personal.focusCard.quotes.length];
}

export function currentTimeOfDay(): "morning" | "afternoon" | "evening" | "night" {
  const hour = new Date().getHours();
  const { morningWindow, eveningWindow } = personal;
  if (hour >= morningWindow.start && hour < morningWindow.end) return "morning";
  if (hour >= eveningWindow.start && hour < eveningWindow.end) return "evening";
  if (hour >= morningWindow.end && hour < eveningWindow.start) return "afternoon";
  return "night";
}

export function daysUntilAnniversary(dateStr: string, yearly = true): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (!yearly) {
    const oneOff = new Date(year, month - 1, day);
    return Math.round((oneOff.valueOf() - today.valueOf()) / 86_400_000);
  }

  const thisYear = new Date(today.getFullYear(), month - 1, day);
  const nextDate = thisYear >= today ? thisYear : new Date(today.getFullYear() + 1, month - 1, day);
  return Math.round((nextDate.valueOf() - today.valueOf()) / 86_400_000);
}

export function yearsPassed(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return 0;
  const then = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const now = new Date();
  let years = now.getFullYear() - then.getFullYear();
  const monthDiff = now.getMonth() - then.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < then.getDate())) years -= 1;
  return years;
}

// Rotating principle for the Home tile — changes daily
export function todaysPrinciple(): string | null {
  const list = personal.manifesto.principles;
  if (list.length === 0) return null;
  const today = new Date();
  const dayOfYear = Math.floor(
    (today.valueOf() - new Date(today.getFullYear(), 0, 0).valueOf()) / 86_400_000,
  );
  return list[dayOfYear % list.length];
}

// Get a section's label — respecting custom rename
export function sectionLabel(key: string, fallback: string): string {
  return personal.sectionLabels[key]?.trim() || fallback;
}