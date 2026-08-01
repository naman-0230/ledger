import { Film, Loader2, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const TMDB_TOKEN = import.meta.env.VITE_TMDB_READ_TOKEN;
// TMDB genre ID → name mapping (these rarely change)
const TMDB_GENRES = {
  28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy",
  80: "Crime", 99: "Documentary", 18: "Drama", 10751: "Family",
  14: "Fantasy", 36: "History", 27: "Horror", 10402: "Music",
  9648: "Mystery", 10749: "Romance", 878: "Sci-Fi", 10770: "TV Movie",
  53: "Thriller", 10752: "War", 37: "Western",
  // TV genres
  10759: "Action & Adventure", 10762: "Kids", 10763: "News",
  10764: "Reality", 10765: "Sci-Fi & Fantasy", 10766: "Soap",
  10767: "Talk", 10768: "War & Politics",
};

// Direct browser calls to TMDB, Jikan, OpenLibrary — no backend needed
async function searchMedia(query, mediaType) {
    if (!query || query.length < 2) return [];

    try {
        switch (mediaType) {
            case "movie":
                return await searchTMDB(query, "movie");

            case "series":
                return await searchTMDB(query, "tv");

            case "anime":
                return await searchJikan(query, "anime");

            case "manga":
            case "manhwa":
                return await searchJikan(query, "manga");

            case "lightnovel":
            case "webnovel": {
                // LNs/WNs overlap with anime source material → try Jikan first,
                // fall back to OpenLibrary if nothing found
                const jikanResults = await searchJikan(query, "manga");
                if (jikanResults.length > 0) return jikanResults;
                return await searchOpenLibrary(query);
            }

            case "book":
            case "novel":
                // Real books/novels → OpenLibrary is the authoritative source
                return await searchOpenLibrary(query);

            default:
                return [];
        }
    } catch (err) {
        console.warn("Media search failed:", err.message);
        return [];
    }
}

async function searchTMDB(query, type) {
    if (!TMDB_TOKEN) {
        console.warn("VITE_TMDB_READ_TOKEN not set in frontend .env");
        return [];
    }

    const endpoint =
        type === "multi"
            ? "https://api.themoviedb.org/3/search/multi"
            : type === "tv"
                ? "https://api.themoviedb.org/3/search/tv"
                : "https://api.themoviedb.org/3/search/movie";

    const url = `${endpoint}?query=${encodeURIComponent(query)}&language=en-US&page=1`;
    const res = await fetch(url, {
        headers: {
            Authorization: `Bearer ${TMDB_TOKEN}`,
            accept: "application/json",
        },
    });
    if (!res.ok) return [];
    const data = await res.json();

    return (data.results ?? []).slice(0, 10).map((item) => ({
        externalId: String(item.id),
        source: "tmdb",
        mediaType: item.media_type ?? type,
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
        genres: (item.genre_ids ?? []).map((id) => TMDB_GENRES[id]).filter(Boolean),
        popularity: item.popularity ?? 0,
    }));
}

async function searchJikan(query, type) {
    // Try Jikan first (MyAnimeList data)
    try {
        const endpoint =
            type === "manga"
                ? "https://api.jikan.moe/v4/manga"
                : "https://api.jikan.moe/v4/anime";

        const url = `${endpoint}?q=${encodeURIComponent(query)}&limit=10&sfw=true`;
        const res = await fetch(url);

        if (res.ok) {
            const data = await res.json();
            if (data.data && data.data.length > 0) {
                return data.data.slice(0, 10).map((item) => ({
                    externalId: String(item.mal_id),
                    source: "jikan",
                    mediaType: type,
                    title: item.title_english ?? item.title ?? "Unknown",
                    originalTitle: item.title_japanese ?? null,
                    year:
                        item.year ??
                        ((item.aired?.from ?? item.published?.from ?? "").slice(0, 4) || null),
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
                    author:
                        (item.authors ?? []).map((a) => a.name).join(", ") || null,
                    externalUrl: item.url ?? null,
                    popularity: item.popularity ?? 0,
                }));
            }
        }
    } catch {
        // Jikan failed — fall through to Kitsu
    }

    // Fallback: Kitsu API (no key needed, no rate limits, supports CORS)
    try {
        const kitsuType = type === "manga" ? "manga" : "anime";
        const url = `https://kitsu.io/api/edge/${kitsuType}?filter[text]=${encodeURIComponent(query)}&page[limit]=10`;
        const res = await fetch(url, {
            headers: { accept: "application/vnd.api+json" },
        });

        if (!res.ok) return [];
        const data = await res.json();

        return (data.data ?? []).slice(0, 10).map((item) => {
            const attrs = item.attributes ?? {};
            return {
                externalId: String(item.id),
                source: "kitsu",
                mediaType: type,
                title: attrs.titles?.en ?? attrs.titles?.en_jp ?? attrs.canonicalTitle ?? "Unknown",
                originalTitle: attrs.titles?.ja_jp ?? null,
                year: (attrs.startDate ?? "").slice(0, 4) || null,
                poster: attrs.posterImage?.small ?? attrs.posterImage?.tiny ?? null,
                posterLarge: attrs.posterImage?.large ?? attrs.posterImage?.original ?? null,
                synopsis: (attrs.synopsis ?? "").slice(0, 500),
                officialRating: attrs.averageRating
                    ? (Number(attrs.averageRating) / 10).toFixed(1)
                    : null,
                voteCount: attrs.userCount ?? 0,
                genres: [],
                episodes: attrs.episodeCount ?? null,
                chapters: attrs.chapterCount ?? null,
                volumes: attrs.volumeCount ?? null,
                status: attrs.status ?? null,
                author: null,
                externalUrl: `https://kitsu.io/${kitsuType}/${attrs.slug}`,
                popularity: attrs.popularityRank ?? 0,
            };
        });
    } catch (err) {
        console.warn("Kitsu fallback also failed:", err.message);
        return [];
    }
}

async function searchOpenLibrary(query) {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=10`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();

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
        externalUrl: item.key
            ? `https://openlibrary.org${item.key}`
            : null,
        popularity: item.want_to_read_count ?? 0,
    }));
}

// ─── Component ──────────────────────────

export default function MediaSearchInput({
    value,
    onChange,
    onSelect,
    mediaType = "movie",
    placeholder = "Search title…",
}) {
    const [query, setQuery] = useState(value ?? "");
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [open, setOpen] = useState(false);
    const [focusIdx, setFocusIdx] = useState(0);
    const rootRef = useRef(null);
    const debounceRef = useRef(null);

    useEffect(() => {
        setQuery(value ?? "");
    }, [value]);

    // Debounced search — calls APIs directly from browser
    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);

        const q = query.trim();
        if (q.length < 2) {
            setResults([]);
            setOpen(false);
            return;
        }

        debounceRef.current = setTimeout(async () => {
            setLoading(true);
            try {
                const res = await searchMedia(q, mediaType);
                setResults(res);
                setOpen(true);
                setFocusIdx(0);
            } catch {
                setResults([]);
            } finally {
                setLoading(false);
            }
        }, 400);

        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, [query, mediaType]);

    useEffect(() => {
        if (!open) return;
        function onDoc(e) {
            if (!rootRef.current?.contains(e.target)) setOpen(false);
        }
        document.addEventListener("mousedown", onDoc);
        return () => document.removeEventListener("mousedown", onDoc);
    }, [open]);

    function handleSelect(result) {
        setQuery(result.title);
        onChange(result.title);
        onSelect(result);
        setOpen(false);
    }

    function handleKeyDown(e) {
        if (!open || results.length === 0) return;
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setFocusIdx((i) => (i + 1) % results.length);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setFocusIdx((i) => (i - 1 + results.length) % results.length);
        } else if (e.key === "Enter" && results[focusIdx]) {
            e.preventDefault();
            handleSelect(results[focusIdx]);
        } else if (e.key === "Escape") {
            setOpen(false);
        }
    }

    function handleInputChange(e) {
        const val = e.target.value;
        setQuery(val);
        onChange(val);
    }

    return (
        <div className="media-search" ref={rootRef}>
            <div className="media-search-input">
                {loading ? (
                    <Loader2 size={14} className="spin" />
                ) : (
                    <Search size={14} />
                )}
                <input
                    type="text"
                    value={query}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    onFocus={() => results.length > 0 && setOpen(true)}
                    placeholder={placeholder}
                    autoFocus
                />
            </div>

            {open && results.length > 0 && (
                <div className="media-search-results">
                    {results.map((r, i) => (
                        <button
                            key={`${r.source}-${r.externalId}-${i}`}
                            type="button"
                            className={`media-search-result ${i === focusIdx ? "is-focused" : ""}`}
                            onClick={() => handleSelect(r)}
                            onMouseEnter={() => setFocusIdx(i)}
                        >
                            {r.poster ? (
                                <img
                                    src={r.poster}
                                    alt=""
                                    className="media-search-poster"
                                    loading="lazy"
                                />
                            ) : (
                                <div className="media-search-poster-empty">
                                    <Film size={16} />
                                </div>
                            )}
                            <div className="media-search-info">
                                <strong>{r.title}</strong>
                                {r.originalTitle && r.originalTitle !== r.title && (
                                    <em className="media-search-original">
                                        {r.originalTitle}
                                    </em>
                                )}
                                <small>
                                    {r.year && `${r.year} · `}
                                    {r.officialRating && `★ ${r.officialRating} · `}
                                    {r.genres?.slice(0, 3).join(", ")}
                                    {r.author && ` · ${r.author}`}
                                    {r.episodes && ` · ${r.episodes} eps`}
                                    {r.pages && ` · ${r.pages} pages`}
                                </small>
                            </div>
                        </button>
                    ))}
                    <div className="media-search-hint">
                        <kbd>↑↓</kbd> navigate · <kbd>↵</kbd> select · <kbd>Esc</kbd> close
                    </div>
                </div>
            )}

            {open && results.length === 0 && !loading && query.length >= 2 && (
                <div className="media-search-results">
                    <div className="media-search-empty">
                        No results. You can still type the title manually.
                    </div>
                </div>
            )}
        </div>
    );
}