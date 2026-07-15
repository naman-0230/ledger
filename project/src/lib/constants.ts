// App-wide constants

export const APP_NAME = "Daybook";

export const CURRENCIES = ["USD", "EUR", "GBP", "INR", "JPY", "CAD", "AUD"];

export const REFLECTION_PROMPTS = [
  { key: "wentWell", label: "What went well this week?", placeholder: "The small wins count." },
  { key: "drained", label: "What drained you?", placeholder: "Naming it is half the battle." },
  { key: "carryForward", label: "What do you want to carry forward?", placeholder: "One thing to remember." },
] as const;

export const MOOD_OPTIONS = [
  { value: 1, emoji: "😔", label: "Low" },
  { value: 2, emoji: "😐", label: "Meh" },
  { value: 3, emoji: "🙂", label: "Steady" },
  { value: 4, emoji: "😊", label: "Good" },
  { value: 5, emoji: "🤩", label: "Great" },
] as const;

export const ENTERTAINMENT_TYPES = ["movie", "series", "book", "manga", "manhwa", "lightnovel", "game"] as const;

export const CLOTHES_CATEGORIES = ["upper", "lower", "shoes", "accessories"] as const;

export const SKINCARE_CATEGORIES = [
  "cleanser",
  "toner",
  "serum",
  "moisturizer",
  "sunscreen",
  "mask",
  "makeup",
  "haircare",
  "body",
  "fragrance",
  "other",
] as const;

export const INSTRUMENTS = ["guitar", "piano", "ukulele", "drums", "violin", "bass", "voice", "other"] as const;

export const HABIT_EMOJI_PRESETS = ["💧", "🏃", "📖", "🧘", "☀️", "💊", "🥗", "✍️", "🌱", "😴"] as const;

// News feeds for RSS section (Phase 4)
export const DEFAULT_NEWS_FEEDS = [
  { name: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { name: "Reuters World", url: "https://www.reutersagency.com/feed/?best-topics=business-finance" },
  { name: "Hacker News", url: "https://hnrss.org/frontpage" },
];

// Import safety
export const IMPORT_CONFIRM_WORD = "REPLACE";

// Backup reminder threshold
export const BACKUP_REMINDER_DAYS = 14;

// Keyboard shortcuts
export const SHORTCUTS = {
  search: { key: "k", meta: true, label: "⌘K / Ctrl+K" },
  quickAdd: { key: "n", meta: false, label: "N" },
  home: { key: "h", meta: false, label: "H" },
  toggleTheme: { key: "d", meta: false, label: "D" },
} as const;