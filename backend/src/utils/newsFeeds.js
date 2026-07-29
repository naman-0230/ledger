// RSS feed configuration for the news section
// Edit this list to add/remove sources.

export const DEFAULT_NEWS_FEEDS = [
  // ─── Global news ───
  { name: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml", category: "global" },
  { name: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml", category: "global" },
  { name: "NYT World", url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml", category: "global" },
  { name: "Reuters World", url: "https://feeds.reuters.com/reuters/worldNews", category: "global" },

  // ─── Country: India (change to your country) ───
  { name: "The Hindu", url: "https://www.thehindu.com/news/national/feeder/default.rss", category: "country" },
  { name: "Indian Express", url: "https://indianexpress.com/section/india/feed/", category: "country" },
  { name: "NDTV India", url: "https://feeds.feedburner.com/ndtvnews-india-news", category: "country" },

  // ─── Local / regional ───
  { name: "The Hindu — Tamil Nadu", url: "https://www.thehindu.com/news/national/tamil-nadu/feeder/default.rss", category: "local" },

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