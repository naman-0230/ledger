import Parser from "rss-parser";
import { NextRequest } from "next/server";
import { DEFAULT_NEWS_FEEDS, type NewsFeed } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const revalidate = 900; // 15-minute cache

type Headline = {
  title: string;
  link: string;
  source: string;
  category: string;
  publishedAt: string | null;
  snippet: string | null;
  imageUrl: string | null;
};

type FeedItem = {
  title?: string;
  link?: string;
  isoDate?: string;
  pubDate?: string;
  contentSnippet?: string;
  content?: string;
  enclosure?: { url?: string; type?: string };
  ["media:content"]?: { $: { url?: string; medium?: string } } | Array<{ $: { url?: string } }>;
  ["media:thumbnail"]?: { $: { url?: string } } | Array<{ $: { url?: string } }>;
};

const parser: Parser<Record<string, unknown>, FeedItem> = new Parser({
  timeout: 8000,
  headers: { "User-Agent": "Daybook/1.0 (personal use)" },
  customFields: {
    item: [
      ["media:content", "media:content", { keepArray: true }],
      ["media:thumbnail", "media:thumbnail", { keepArray: true }],
      ["enclosure", "enclosure"],
    ],
  },
});

// Try every trick to find an image in an RSS item
function extractImage(item: FeedItem): string | null {
  // 1. Try enclosure (podcast-style, but also used for images)
  if (item.enclosure?.url && item.enclosure.type?.startsWith("image/")) {
    return item.enclosure.url;
  }
  if (item.enclosure?.url && !item.enclosure.type) {
    // Sometimes type is missing but URL is an image
    if (/\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(item.enclosure.url)) {
      return item.enclosure.url;
    }
  }

  // 2. Try media:thumbnail (common in Yahoo/BBC feeds)
  const thumb = item["media:thumbnail"];
  if (Array.isArray(thumb) && thumb[0]?.$?.url) return thumb[0].$.url;
  if (thumb && !Array.isArray(thumb) && thumb.$?.url) return thumb.$.url;

  // 3. Try media:content (common in NYT, others)
  const mediaContent = item["media:content"];
  if (Array.isArray(mediaContent)) {
    // Find first image-like one
    for (const m of mediaContent) {
      if (m.$?.url && /\.(jpg|jpeg|png|webp|gif)/i.test(m.$.url)) {
        return m.$.url;
      }
    }
    if (mediaContent[0]?.$?.url) return mediaContent[0].$.url;
  }
  if (mediaContent && !Array.isArray(mediaContent) && mediaContent.$?.url) {
    return mediaContent.$.url;
  }

  // 4. Extract first <img> from HTML content
  const htmlContent = item.content ?? "";
  const imgMatch = /<img[^>]+src=["']([^"']+)["']/i.exec(htmlContent);
  if (imgMatch?.[1]) return imgMatch[1];

  return null;
}

async function fetchFeed(feed: NewsFeed): Promise<Headline[]> {
  try {
    const parsed = await parser.parseURL(feed.url);
    return (parsed.items ?? []).slice(0, 8).map((item) => ({
      title: (item.title ?? "Untitled").slice(0, 240),
      link: item.link ?? "",
      source: feed.name,
      category: feed.category,
      publishedAt: item.isoDate ?? item.pubDate ?? null,
      snippet: (item.contentSnippet ?? "").slice(0, 220).trim() || null,
      imageUrl: extractImage(item),
    }));
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const limit = Math.max(1, Math.min(80, Number(request.nextUrl.searchParams.get("limit")) || 40));
  const category = request.nextUrl.searchParams.get("category") || "all";

  const activeFeeds =
    category === "all"
      ? DEFAULT_NEWS_FEEDS
      : DEFAULT_NEWS_FEEDS.filter((f) => f.category === category);

  const results = await Promise.all(activeFeeds.map((f) => fetchFeed(f)));

  const combined: Headline[] = results
    .flat()
    .sort((a, b) => {
      const at = a.publishedAt ? new Date(a.publishedAt).valueOf() : 0;
      const bt = b.publishedAt ? new Date(b.publishedAt).valueOf() : 0;
      return bt - at;
    })
    .slice(0, limit);

  // Also return per-category counts for the UI to show tab badges
  const categoryCounts: Record<string, number> = {};
  for (const feed of DEFAULT_NEWS_FEEDS) {
    categoryCounts[feed.category] = (categoryCounts[feed.category] ?? 0) + 1;
  }

  return Response.json({
    fetchedAt: new Date().toISOString(),
    headlines: combined,
    categoryCounts,
  });
}