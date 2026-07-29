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
export type NewsFeed = {
  name: string;
  url: string;
  category: "global" | "country" | "local" | "tech" | "business" | "longread";
};

export const DEFAULT_NEWS_FEEDS: NewsFeed[] = [
  // ─── Global news ───
  { name: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml", category: "global" },
  { name: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml", category: "global" },
  { name: "NYT World", url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml", category: "global" },
  { name: "Reuters World", url: "https://feeds.reuters.com/reuters/worldNews", category: "global" },

  // ─── Country: India (change to your country) ───
  { name: "The Hindu", url: "https://www.thehindu.com/news/national/feeder/default.rss", category: "country" },
  { name: "Indian Express", url: "https://indianexpress.com/section/india/feed/", category: "country" },
  { name: "NDTV India", url: "https://feeds.feedburner.com/ndtvnews-india-news", category: "country" },

  // ─── Local / regional (edit to your city / state) ───
  // Example — Tamil Nadu. Replace the URL with your city's RSS feed.
  { name: "The Hindu — Tamil Nadu", url: "https://www.thehindu.com/news/national/tamil-nadu/feeder/default.rss", category: "local" },
  // Search "your-city site:thehindu.com rss" or "your-city rss news" to find local feeds

  // ─── Tech ───
  { name: "Hacker News", url: "https://hnrss.org/frontpage", category: "tech" },
  { name: "The Verge", url: "https://www.theverge.com/rss/index.xml", category: "tech" },
  { name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/index", category: "tech" },
  { name: "TechCrunch", url: "https://techcrunch.com/feed/", category: "tech" },

  // ─── Business / finance ───
  { name: "Bloomberg", url: "https://feeds.bloomberg.com/markets/news.rss", category: "business" },
  { name: "The Economist", url: "https://www.economist.com/finance-and-economics/rss.xml", category: "business" },

  // ─── Long reads ───
  { name: "The Atlantic", url: "https://www.theatlantic.com/feed/all/", category: "longread" },
  { name: "Aeon", url: "https://aeon.co/feed.rss", category: "longread" },
];

// Category display config (icons come from lucide-react)
export const NEWS_CATEGORIES = [
  { key: "all", label: "All", icon: "Newspaper" },
  { key: "global", label: "Global", icon: "Globe" },
  { key: "country", label: "Country", icon: "Flag" },
  { key: "local", label: "Local", icon: "MapPin" },
  { key: "tech", label: "Tech", icon: "Cpu" },
  { key: "business", label: "Business", icon: "TrendingUp" },
  { key: "longread", label: "Long reads", icon: "BookOpen" },
] as const;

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