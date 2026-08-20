import { LayoutGrid } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL;

function isUncategorized(area) {
  return (
    area.areaId == null ||
    area.areaId === "uncat" ||
    /^uncategorized$/i.test(area.areaName ?? "")
  );
}

export default function AreaBalanceHomeTile() {
  const [breakdown, setBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/reflection/stats?period=week`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setBreakdown(data.breakdown ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return null;

  const active = breakdown.filter(
    (b) =>
      b.tasksCompleted + b.habitsCheckedIn + b.itemsCreated + b.goalsUpdated > 0,
  );

  if (active.length === 0) return null;

  const tagged = active.filter((a) => !isUncategorized(a));
  const onlyUncategorized = tagged.length === 0;

  return (
    <section className="home-area-tile">
      <div className="home-area-tile-head">
        <span className="eyebrow">This week · balance</span>
        <Link to="/areas" className="text-link">
          <LayoutGrid size={11} /> Areas
        </Link>
      </div>

      {onlyUncategorized ? (
        <div className="home-area-empty">
          Most of this week&apos;s entries aren&apos;t tagged to an area yet,
          so there&apos;s nothing meaningful to chart.{" "}
          <Link to="/areas" className="text-link">
            Tag your entries
          </Link>{" "}
          to see the real split.
        </div>
      ) : (
        <div className="home-area-chips">
          {tagged.slice(0, 6).map((area) => {
            const total =
              area.tasksCompleted +
              area.habitsCheckedIn +
              area.itemsCreated +
              area.goalsUpdated;
            return (
              <span
                key={area.areaId ?? "uncat"}
                className={`home-area-chip tone-${area.areaColor}-soft`}
                title={`${area.tasksCompleted} tasks · ${area.habitsCheckedIn} check-ins · ${area.itemsCreated} new`}
              >
                <span className={`area-dot tone-${area.areaColor}-bg`} />
                {area.areaName}
                <em>{total}</em>
              </span>
            );
          })}
        </div>
      )}
    </section>
  );
}