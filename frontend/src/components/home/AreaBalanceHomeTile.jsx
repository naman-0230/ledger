import { LayoutGrid } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL;

// Home-page version of area balance. Compact.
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

  return (
    <section className="home-area-tile">
      <div className="home-area-tile-head">
        <span className="eyebrow">This week · balance</span>
        <Link to="/areas" className="text-link">
          <LayoutGrid size={11} /> Areas
        </Link>
      </div>

      <div className="home-area-chips">
        {active.slice(0, 6).map((area) => {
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
    </section>
  );
}