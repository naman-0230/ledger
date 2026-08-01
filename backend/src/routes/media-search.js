import express from "express";
import dotenv from "dotenv";
import fetch from "node-fetch";

dotenv.config();

const router = express.Router();

const TMDB_TOKEN = process.env.TMDB_READ_TOKEN;
const TMDB_BASE = "https://api.themoviedb.org/3";
const JIKAN_BASE = "https://api.jikan.moe/v4";
const OPENLIBRARY_BASE = "https://openlibrary.org";

// In-memory cache to avoid hammering APIs
const cache = new Map();
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache(key, data) {
  cache.set(key, { data, expires: Date.now() + CACHE_TTL });
  // Prune old entries
  if (cache.size > 500) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
}

// ─── Unified search ──────────────────────────
// GET /media/search?q=inception&type=movie
// type: movie, series, anime, manga, manhwa, book, novel, lightnovel, webnovel, game

router.get("/search", async (req, res) => {
  try {
    const query = (req.query.q ?? "").trim();
    const type = (req.query.type ?? "movie").toLowerCase();

    if (!query || query.length < 2) {
      return res.json({ results: [] });
    }

    const cacheKey = `${type}:${query.toLowerCase()}`;
    const cached = getCached(cacheKey);
    if (cached) {
      return res.json({ results: cached, cached: true });
    }

    let results = [];

    switch (type) {
      case "movie":
        results = await searchTMDB(query, "movie");
        break;
      case "series":
        results = await searchTMDB(query, "tv");
        break;
      case "anime":
        results = await searchJikan(query, "anime");
        break;
      case "manga":
      case "manhwa":
        results = await searchJikan(query, "manga");
        break;
      case "book":
      case "novel":
      case "lightnovel":
      case "webnovel":
        results = await searchOpenLibrary(query);
        break;
      case "game":
        // No free game API without key — return empty, user fills manually
        results = [];
        break;
      default:
        results = await searchTMDB(query, "multi");
    }

    setCache(cacheKey, results);
    res.json({ results });
  } catch (err) {
    console.error("Media search failed:", err.message);
    res.status(500).json({ error: "Search failed.", results: [] });
  }
});

// ─── Get details for a specific item ──────────────────────────
// GET /media/details?externalId=12345&source=tmdb&mediaType=movie

router.get("/details", async (req, res) => {
  try {
    const externalId = req.query.externalId;
    const source = req.query.source ?? "tmdb";
    const mediaType = req.query.mediaType ?? "movie";

    if (!externalId) {
      return res.status(400).json({ error: "externalId required." });
    }

    const cacheKey = `detail:${source}:${externalId}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json({ detail: cached, cached: true });

    let detail = null;

    if (source === "tmdb") {
      detail = await getTMDBDetail(externalId, mediaType);
    } else if (source === "jikan") {
      detail = await getJikanDetail(externalId, mediaType);
    } else if (source === "openlibrary") {
      detail = await getOpenLibraryDetail(externalId);
    }

    if (detail) setCache(cacheKey, detail);
    res.json({ detail });
  } catch (err) {
    console.error("Media detail fetch failed:", err.message);
    res.status(500).json({ error: "Detail fetch failed." });
  }
});

// ═══════════════════════════════════════════════════════
// TMDB (Movies + Series)
// ═══════════════════════════════════════════════════════

async function searchTMDB(query, mediaType) {
  console.log("TMDB search:", query, mediaType, "token exists:", Boolean(TMDB_TOKEN));
  if (!TMDB_TOKEN) {
    console.log("TMDB_READ_TOKEN not set in .env!");
    return [];
  }

  const endpoint =
    mediaType === "multi"
      ? `${TMDB_BASE}/search/multi`
      : mediaType === "tv"
        ? `${TMDB_BASE}/search/tv`
        : `${TMDB_BASE}/search/movie`;

  const url = `${endpoint}?query=${encodeURIComponent(query)}&language=en-US&page=1`;
  const resp = await fetch(url, {
  headers: { Authorization: `Bearer ${TMDB_TOKEN}` },
});
if (!resp.ok) {
  console.log("TMDB error:", resp.status, await resp.text().catch(() => ""));
  return [];
}
  const data = await resp.json();

  return (data.results ?? []).slice(0, 10).map((item) => ({
    externalId: String(item.id),
    source: "tmdb",
    mediaType: item.media_type ?? mediaType,
    title: item.title ?? item.name ?? "Unknown",
    originalTitle: item.original_title ?? item.original_name ?? null,
    year: (item.release_date ?? item.first_air_date ?? "").slice(0, 4) || null,
    poster: item.poster_path
      ? `https://image.tmdb.org/t/p/w300${item.poster_path}`
      : null,
    posterLarge: item.poster_path
      ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
      : null,
    synopsis: (item.overview ?? "").slice(0, 500),
    officialRating: item.vote_average ? Number(item.vote_average.toFixed(1)) : null,
    voteCount: item.vote_count ?? 0,
    genres: [], // filled on detail fetch
    popularity: item.popularity ?? 0,
  }));
}

async function getTMDBDetail(id, mediaType) {
  if (!TMDB_TOKEN) return null;

  const endpoint =
    mediaType === "tv"
      ? `${TMDB_BASE}/tv/${id}`
      : `${TMDB_BASE}/movie/${id}`;

  const resp = await fetch(`${endpoint}?language=en-US`, {
    headers: { Authorization: `Bearer ${TMDB_TOKEN}` },
  });
  if (!resp.ok) return null;
  const item = await resp.json();

  return {
    externalId: String(item.id),
    source: "tmdb",
    mediaType,
    title: item.title ?? item.name,
    originalTitle: item.original_title ?? item.original_name ?? null,
    year: (item.release_date ?? item.first_air_date ?? "").slice(0, 4),
    poster: item.poster_path
      ? `https://image.tmdb.org/t/p/w300${item.poster_path}`
      : null,
    posterLarge: item.poster_path
      ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
      : null,
    backdrop: item.backdrop_path
      ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}`
      : null,
    synopsis: item.overview ?? "",
    officialRating: item.vote_average ? Number(item.vote_average.toFixed(1)) : null,
    voteCount: item.vote_count ?? 0,
    genres: (item.genres ?? []).map((g) => g.name),
    runtime: item.runtime ?? null,
    // Series-specific
    seasons: (item.seasons ?? []).map((s) => ({
      number: s.season_number,
      name: s.name,
      episodes: s.episode_count,
      airDate: s.air_date,
      poster: s.poster_path
        ? `https://image.tmdb.org/t/p/w200${s.poster_path}`
        : null,
    })),
    totalSeasons: item.number_of_seasons ?? null,
    totalEpisodes: item.number_of_episodes ?? null,
    status: item.status ?? null, // "Returning Series", "Ended", etc.
    nextEpisode: item.next_episode_to_air
      ? {
          season: item.next_episode_to_air.season_number,
          episode: item.next_episode_to_air.episode_number,
          name: item.next_episode_to_air.name,
          airDate: item.next_episode_to_air.air_date,
        }
      : null,
    network: item.networks?.[0]?.name ?? null,
    externalUrl: `https://www.themoviedb.org/${mediaType}/${item.id}`,
  };
}

// ═══════════════════════════════════════════════════════
// JIKAN (Anime + Manga)
// ═══════════════════════════════════════════════════════

async function searchJikan(query, type) {
  // Jikan rate limit: 3 req/sec — be careful
   console.log("Jikan search:", query, type);
  const endpoint =
    type === "manga"
      ? `${JIKAN_BASE}/manga`
      : `${JIKAN_BASE}/anime`;

  const url = `${endpoint}?q=${encodeURIComponent(query)}&limit=10&sfw=true`;
  const resp = await fetch(url);
if (!resp.ok) {
  console.log("Jikan error:", resp.status, await resp.text().catch(() => ""));
  return [];
}
  const data = await resp.json();

  return (data.data ?? []).slice(0, 10).map((item) => ({
    externalId: String(item.mal_id),
    source: "jikan",
    mediaType: type,
    title: item.title_english ?? item.title ?? "Unknown",
    originalTitle: item.title_japanese ?? item.title ?? null,
year: item.year ?? ((item.aired?.from ?? item.published?.from ?? "").slice(0, 4) || null),
    poster: item.images?.jpg?.image_url ?? null,
    posterLarge: item.images?.jpg?.large_image_url ?? null,
    synopsis: (item.synopsis ?? "").slice(0, 500),
    officialRating: item.score ?? null,
    voteCount: item.scored_by ?? 0,
    genres: (item.genres ?? []).map((g) => g.name),
    episodes: item.episodes ?? null,
    chapters: item.chapters ?? null,
    volumes: item.volumes ?? null,
    status: item.status ?? null,
    popularity: item.popularity ?? 0,
    externalUrl: item.url ?? null,
  }));
}

async function getJikanDetail(id, type) {
  const endpoint =
    type === "manga"
      ? `${JIKAN_BASE}/manga/${id}/full`
      : `${JIKAN_BASE}/anime/${id}/full`;

  const resp = await fetch(endpoint);
  if (!resp.ok) return null;
  const data = await resp.json();
  const item = data.data;
  if (!item) return null;

  return {
    externalId: String(item.mal_id),
    source: "jikan",
    mediaType: type,
    title: item.title_english ?? item.title,
    originalTitle: item.title_japanese ?? null,
    year: item.year ?? ((item.aired?.from ?? item.published?.from ?? "").slice(0, 4) || null),
    poster: item.images?.jpg?.image_url ?? null,
    posterLarge: item.images?.jpg?.large_image_url ?? null,
    synopsis: item.synopsis ?? "",
    officialRating: item.score ?? null,
    voteCount: item.scored_by ?? 0,
    genres: [
      ...(item.genres ?? []).map((g) => g.name),
      ...(item.themes ?? []).map((t) => t.name),
    ],
    episodes: item.episodes ?? null,
    chapters: item.chapters ?? null,
    volumes: item.volumes ?? null,
    status: item.status ?? null,
    // Anime-specific
    season: item.season ?? null,
    studios: (item.studios ?? []).map((s) => s.name),
    source: item.source ?? null, // "Manga", "Light Novel", etc.
    duration: item.duration ?? null,
    rating: item.rating ?? null, // "PG-13", "R", etc.
    // Relations (for franchise tracking later)
    relations: (item.relations ?? []).map((r) => ({
      relation: r.relation,
      entries: r.entry.map((e) => ({
        id: e.mal_id,
        type: e.type,
        name: e.name,
      })),
    })),
    externalUrl: item.url ?? null,
  };
}

// ═══════════════════════════════════════════════════════
// OPENLIBRARY (Books + Novels)
// ═══════════════════════════════════════════════════════

async function searchOpenLibrary(query) {
  const url = `${OPENLIBRARY_BASE}/search.json?q=${encodeURIComponent(query)}&limit=10`;
  const resp = await fetch(url);
  if (!resp.ok) return [];
  const data = await resp.json();

  return (data.docs ?? []).slice(0, 10).map((item) => ({
    externalId: item.key ?? "",
    source: "openlibrary",
    mediaType: "book",
    title: item.title ?? "Unknown",
    originalTitle: null,
    year: item.first_publish_year ? String(item.first_publish_year) : null,
    poster: item.cover_i
      ? `https://covers.openlibrary.org/b/id/${item.cover_i}-M.jpg`
      : null,
    posterLarge: item.cover_i
      ? `https://covers.openlibrary.org/b/id/${item.cover_i}-L.jpg`
      : null,
    synopsis: "",
    officialRating: item.ratings_average
      ? Number(item.ratings_average.toFixed(1))
      : null,
    voteCount: item.ratings_count ?? 0,
    genres: (item.subject ?? []).slice(0, 5),
    author: (item.author_name ?? []).join(", "),
    pages: item.number_of_pages_median ?? null,
    isbn: item.isbn?.[0] ?? null,
    externalUrl: item.key
      ? `https://openlibrary.org${item.key}`
      : null,
    popularity: item.want_to_read_count ?? 0,
  }));
}

async function getOpenLibraryDetail(key) {
  // key format: "/works/OL12345W"
  const url = `${OPENLIBRARY_BASE}${key}.json`;
  const resp = await fetch(url);
  if (!resp.ok) return null;
  const item = await resp.json();

  return {
    externalId: key,
    source: "openlibrary",
    mediaType: "book",
    title: item.title ?? "Unknown",
    synopsis:
      typeof item.description === "string"
        ? item.description.slice(0, 1000)
        : typeof item.description?.value === "string"
          ? item.description.value.slice(0, 1000)
          : "",
    genres: (item.subjects ?? []).slice(0, 10).map((s) =>
      typeof s === "string" ? s : s.name ?? "",
    ),
    externalUrl: `https://openlibrary.org${key}`,
  };
}

export default router;