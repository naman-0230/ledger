import { useEffect, useState } from "react";
import { getAllMediaReleases } from "../lib/mediaReleases";

// React hook wrapping the shared media releases fetcher.
// Both UpcomingReleases tile and CalendarShell consume this — thanks to the
// 24h localStorage cache in mediaReleases.js, duplicate fetches are cheap.
export function useMediaReleases(items) {
  const [releases, setReleases] = useState([]);
  const [loading, setLoading] = useState(true);

  const mediaItems = items.filter((i) => i.section === "media" && !i.isArchived);
  const trackedCount = mediaItems.filter(
    (i) => i.details?.externalId || i.details?.reminderDate,
  ).length;

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);
      try {
        const data = await getAllMediaReleases(mediaItems);
        if (!cancelled) setReleases(data);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (trackedCount > 0) {
      run();
    } else {
      setReleases([]);
      setLoading(false);
    }

    return () => {
      cancelled = true;
    };
    // Only re-run when the set of tracked items changes (not on every render)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackedCount]);

  return { releases, loading };
}