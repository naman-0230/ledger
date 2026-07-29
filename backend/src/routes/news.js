import express from "express";
import Parser from "rss-parser";
import { DEFAULT_NEWS_FEEDS } from "../utils/newsFeeds.js";

const router = express.Router();

const parser = new Parser({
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

// ─── In-memory cache ──────────────────────────
// 15 min cache per category so we don't hammer feeds on every request
const CACHE_TTL_MS = 15 * 60 * 1000;
const cache = new Map(); // category → { data, expiresAt }

// ─── Image extraction ──────────────────────────
// Tries every trick to find an image in an RSS item
function extractImage(item) {
  // 1. Enclosure (podcast style, also used for images)
  if (item.enclosure?.url && item.enclosure.type?.startsWith("image/")) {
    return item.enclosure.url;
  }
  if (item.enclosure?.url && !item.enclosure.type) {
    if (/\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(item.enclosure.url)) {
      return item.enclosure.url;
    }
  }

  // 2. media:thumbnail (BBC, Yahoo)
  const thumb = item["media:thumbnail"];
  if (Array.isArray(thumb) && thumb[0]?.$?.url) return thumb[0].$.url;
  if (thumb && !Array.isArray(thumb) && thumb.$?.url) return thumb.$.url;

  // 3. media:content (NYT, others)
  const mediaContent = item["media:content"];
  if (Array.isArray(mediaContent)) {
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

  // 4. First <img> in HTML content
  const htmlContent = item.content ?? "";
  const imgMatch = /<img[^>]+src=["']([^"']+)["']/i.exec(htmlContent);
  if (imgMatch?.[1]) return imgMatch[1];

  return null;
}

async function fetchFeed(feed) {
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
  } catch (err) {
    console.warn(`⚠️  Feed failed: ${feed.name} (${err.message})`);
    return [];
  }
}

// ─── GET /news ──────────────────────────

router.get("/", async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(80, Number(req.query.limit) || 40));
    const category = typeof req.query.category === "string" ? req.query.category : "all";

    // Serve from cache if still fresh
    const cached = cache.get(category);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json({
        ...cached.data,
        headlines: cached.data.headlines.slice(0, limit),
        cached: true,
      });
    }

    const activeFeeds =
      category === "all"
        ? DEFAULT_NEWS_FEEDS
        : DEFAULT_NEWS_FEEDS.filter((f) => f.category === category);

    const results = await Promise.all(activeFeeds.map((f) => fetchFeed(f)));

    const combined = results
      .flat()
      .sort((a, b) => {
        const at = a.publishedAt ? new Date(a.publishedAt).valueOf() : 0;
        const bt = b.publishedAt ? new Date(b.publishedAt).valueOf() : 0;
        return bt - at;
      });

    const categoryCounts = {};
    for (const feed of DEFAULT_NEWS_FEEDS) {
      categoryCounts[feed.category] = (categoryCounts[feed.category] ?? 0) + 1;
    }

    const responseData = {
      fetchedAt: new Date().toISOString(),
      headlines: combined,
      categoryCounts,
    };

    // Cache the full result (limit applied on read)
    cache.set(category, {
      data: responseData,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    res.json({
      ...responseData,
      headlines: combined.slice(0, limit),
      cached: false,
    });
  } catch (err) {
    console.error("News fetch failed:", err);
    res.status(500).json({ error: "Could not fetch news." });
  }
});

export default router;