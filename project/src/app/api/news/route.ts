import Parser from "rss-parser";
import { NextRequest } from "next/server";
import { DEFAULT_NEWS_FEEDS } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const revalidate = 900; // 15-minute cache

type Headline = {
  title: string;
  link: string;
  source: string;
  publishedAt: string | null;
  snippet: string | null;
};

const parser: Parser = new Parser({
  timeout: 8000,
  headers: { "User-Agent": "Daybook/1.0 (personal use)" },
});

async function fetchFeed(name: string, url: string): Promise<Headline[]> {
  try {
    const feed = await parser.parseURL(url);
    return (feed.items ?? []).slice(0, 5).map((item) => ({
      title: (item.title ?? "Untitled").slice(0, 240),
      link: item.link ?? "",
      source: name,
      publishedAt: item.isoDate ?? item.pubDate ?? null,
      snippet: (item.contentSnippet ?? "").slice(0, 180) || null,
    }));
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const limit = Math.max(1, Math.min(30, Number(request.nextUrl.searchParams.get("limit")) || 15));

  const results = await Promise.all(
    DEFAULT_NEWS_FEEDS.map((f) => fetchFeed(f.name, f.url)),
  );

  const combined: Headline[] = results
    .flat()
    .sort((a, b) => {
      const at = a.publishedAt ? new Date(a.publishedAt).valueOf() : 0;
      const bt = b.publishedAt ? new Date(b.publishedAt).valueOf() : 0;
      return bt - at;
    })
    .slice(0, limit);

  return Response.json({
    fetchedAt: new Date().toISOString(),
    headlines: combined,
  });
}