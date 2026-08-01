// Shared media release fetcher — used by UpcomingReleases tile + Calendar.
// Fetches "next episode to air" from TMDB for tracked series/anime, plus
// merges in manual reminderDate entries from media items.
// Cached in localStorage for 24h to avoid hammering the API.

const TMDB_TOKEN = import.meta.env.VITE_TMDB_READ_TOKEN;
const CACHE_KEY = "daybook-media-upcoming-cache";
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

function loadCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() > parsed.expiresAt) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function saveCache(data) {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ data, expiresAt: Date.now() + CACHE_TTL }),
    );
  } catch {}
}

// Filter items to those we should check for upcoming episodes
export function getTrackedSeries(items) {
  return items.filter(
    (i) =>
      !i.isArchived &&
      i.section === "media" &&
      (i.status === "in progress" ||
        i.status === "finished" ||
        i.status === "on hold" ||
        i.status === "rewatching") &&
      ["series", "anime"].includes(i.details?.mediaType ?? i.type) &&
      i.details?.externalId,
  );
}

// Manual reminders on any media item within the next 90 days
export function getManualReminders(items) {
  const now = Date.now();
  const ninetyDays = now + 90 * 24 * 60 * 60 * 1000;

  return items
    .filter((i) => {
      if (i.isArchived) return false;
      if (i.section !== "media") return false;
      const rd = i.details?.reminderDate;
      if (!rd) return false;
      const t = new Date(`${rd}T00:00:00`).valueOf();
      return t >= now - 24 * 60 * 60 * 1000 && t <= ninetyDays;
    })
    .map((item) => ({
      id: `manual-${item.id}`,
      itemId: item.id,
      title: item.title,
      poster: item.details?.poster ?? null,
      type: "reminder",
      subtitle: item.details?.reminderNote ?? "Reminder set",
      date: item.details.reminderDate,
      source: "manual",
      url: null,
    }));
}

// Fetch TMDB upcoming episodes for tracked series
// Returns array of release events (auto-fetched)
export async function fetchTmdbReleases(items) {
  if (!TMDB_TOKEN) return [];

  // Cache check
  const cached = loadCache();
  if (cached) return cached;

  const tracked = getTrackedSeries(items).filter(
    (i) => i.details?.externalSource === "tmdb",
  );

  const results = [];

  for (const item of tracked.slice(0, 10)) {
    try {
      const res = await fetch(
        `https://api.themoviedb.org/3/tv/${item.details.externalId}?language=en-US`,
        {
          headers: {
            Authorization: `Bearer ${TMDB_TOKEN}`,
            accept: "application/json",
          },
        },
      );
      if (!res.ok) continue;
      const data = await res.json();

      if (data.next_episode_to_air) {
        const ep = data.next_episode_to_air;
        results.push({
          id: `tmdb-next-${item.id}`,
          itemId: item.id,
          title: item.title,
          poster: item.details?.poster,
          type: "next-episode",
          subtitle: `S${ep.season_number}E${ep.episode_number}: ${ep.name ?? ""}`,
          date: ep.air_date,
          source: "tmdb",
          url: `https://www.themoviedb.org/tv/${item.details.externalId}`,
        });
      }

      if (
        data.status === "Returning Series" &&
        !data.next_episode_to_air &&
        data.last_air_date
      ) {
        results.push({
          id: `tmdb-returning-${item.id}`,
          itemId: item.id,
          title: item.title,
          poster: item.details?.poster,
          type: "returning",
          subtitle: "New season expected (no date yet)",
          date: null,
          source: "tmdb",
          url: `https://www.themoviedb.org/tv/${item.details.externalId}`,
        });
      }
    } catch {
      // Silent — API call failed for this item
    }
  }

  saveCache(results);
  return results;
}

// Combined: TMDB releases + manual reminders, sorted by date
export async function getAllMediaReleases(items) {
  const [tmdb, manual] = await Promise.all([
    fetchTmdbReleases(items),
    Promise.resolve(getManualReminders(items)),
  ]);

  return [...tmdb, ...manual].sort((a, b) => {
    if (a.date && b.date) return a.date.localeCompare(b.date);
    if (a.date) return -1;
    if (b.date) return 1;
    return 0;
  });
}