import { useEffect, useState } from "react";
import { LayoutGrid } from "lucide-react";
import { Link } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL;

// Shows this week's activity per area — tasks done, habits checked, etc.
// Great for spotting "I've ignored Health this week."
export default function AreaBalanceWidget() {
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

  // Filter out areas with zero activity (shows only what happened)
  const active = breakdown.filter((b) => {
    const total =
      b.tasksCompleted + b.habitsCheckedIn + b.itemsCreated + b.goalsUpdated;
    return total > 0;
  });

  if (active.length === 0) return null;

  const maxTotal = Math.max(
    1,
    ...active.map(
      (a) =>
        a.tasksCompleted +
        a.habitsCheckedIn +
        a.itemsCreated +
        a.goalsUpdated,
    ),
  );

  return (
    <section className="area-balance card-shell">
      <div className="panel-head compact">
        <div>
          <span className="eyebrow">This week's activity</span>
          <h2>Area balance</h2>
        </div>
        <Link to="/areas" className="text-link">
          <LayoutGrid size={13} /> Manage
        </Link>
      </div>

      <div className="area-balance-list">
        {active.map((area) => {
          const total =
            area.tasksCompleted +
            area.habitsCheckedIn +
            area.itemsCreated +
            area.goalsUpdated;
          const pct = (total / maxTotal) * 100;
          const parts = [];
          if (area.tasksCompleted > 0) parts.push(`${area.tasksCompleted} done`);
          if (area.habitsCheckedIn > 0)
            parts.push(`${area.habitsCheckedIn} check-in${area.habitsCheckedIn > 1 ? "s" : ""}`);
          if (area.itemsCreated > 0) parts.push(`${area.itemsCreated} new`);

          return (
            <div key={area.areaId ?? "uncat"} className="area-balance-row">
              <span className={`area-dot tone-${area.areaColor}-bg`} />
              <span className="area-balance-name">{area.areaName}</span>
              <div className="area-balance-bar">
                <i
                  className={`tone-${area.areaColor}-bg`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <em className="area-balance-count" title={parts.join(" · ")}>
                {total}
              </em>
            </div>
          );
        })}
      </div>
    </section>
  );
}