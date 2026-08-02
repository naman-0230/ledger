import { useMemo, useState } from "react";
import { getPracticeLog } from "../../lib/utils";

/**
 * Reusable GitHub-style activity heatmap.
 *
 * Props:
 * - item: the item whose practiceLog to visualize
 * - weeks: how many weeks back to show (default 26 = ~6 months)
 * - showLegend: bool
 * - tone: color family ("rose", "violet", "green", "amber")
 * - onDayClick: optional callback(date, entriesForDay)
 */
export default function ActivityHeatmap({
  item,
  weeks = 26,
  showLegend = true,
  tone = "rose",
  onDayClick,
}) {
  const [hovered, setHovered] = useState(null);

  const { grid, monthLabels, maxCount, totalSessions } = useMemo(() => {
    const log = getPracticeLog(item);

    // Aggregate practice log entries by date
    const byDate = new Map();
    for (const entry of log) {
      if (!entry.date) continue;
      const bucket = byDate.get(entry.date) ?? { count: 0, minutes: 0, entries: [] };
      bucket.count++;
      bucket.minutes += Number(entry.durationMinutes) || 0;
      bucket.entries.push(entry);
      byDate.set(entry.date, bucket);
    }

    // Build a grid: `weeks` columns x 7 rows (Mon-Sun)
    const today = new Date();
    // Anchor to today; walk back to the Sunday that starts our grid
    const daysTotal = weeks * 7;
    const grid = [];
    const monthLabels = [];
    let lastMonth = -1;
    let maxCount = 0;
    let totalSessions = 0;

    for (let i = daysTotal - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const bucket = byDate.get(iso);
      const count = bucket?.count ?? 0;
      const minutes = bucket?.minutes ?? 0;

      if (count > maxCount) maxCount = count;
      totalSessions += count;

      grid.push({
        date: iso,
        count,
        minutes,
        entries: bucket?.entries ?? [],
        dayOfWeek: (d.getDay() + 6) % 7, // Shift so 0 = Monday
        weekIndex: Math.floor((daysTotal - 1 - i) / 7),
        month: d.getMonth(),
      });

      // Track month labels — mark the FIRST week of each month
      if (d.getMonth() !== lastMonth && d.getDate() <= 7) {
        monthLabels.push({
          weekIndex: Math.floor((daysTotal - 1 - i) / 7),
          label: new Intl.DateTimeFormat(undefined, { month: "short" }).format(d),
        });
        lastMonth = d.getMonth();
      }
    }

    return { grid, monthLabels, maxCount, totalSessions };
  }, [item, weeks]);

  // Intensity level 0-4 based on count relative to max
  function getLevel(count) {
    if (count === 0) return 0;
    if (maxCount <= 1) return count > 0 ? 4 : 0;
    const ratio = count / maxCount;
    if (ratio >= 0.75) return 4;
    if (ratio >= 0.5) return 3;
    if (ratio >= 0.25) return 2;
    return 1;
  }

  // Build columns for rendering (weeks as columns)
  const columns = useMemo(() => {
    const cols = [];
    for (let w = 0; w < weeks; w++) {
      cols.push(grid.filter((c) => c.weekIndex === w));
    }
    return cols;
  }, [grid, weeks]);

  if (grid.length === 0) return null;

  return (
    <div className={`activity-heatmap heatmap-tone-${tone}`}>
      <div className="heatmap-header">
        <span className="heatmap-total">
          <b>{totalSessions}</b> session{totalSessions === 1 ? "" : "s"} in the last {weeks} weeks
        </span>
        {hovered && (
          <span className="heatmap-tooltip-text">
            {hovered.count === 0
              ? `${hovered.date} — no sessions`
              : `${hovered.date} — ${hovered.count} session${hovered.count === 1 ? "" : "s"}${hovered.minutes > 0 ? `, ${hovered.minutes}min` : ""}`}
          </span>
        )}
      </div>

      <div className="heatmap-scroll">
        <div className="heatmap-grid">
          {/* Month labels row */}
          <div className="heatmap-month-labels">
            {monthLabels.map((m, i) => (
              <span
                key={i}
                className="heatmap-month-label"
                style={{ left: `${m.weekIndex * 14}px` }}
              >
                {m.label}
              </span>
            ))}
          </div>

          {/* Day-of-week labels */}
          <div className="heatmap-day-labels">
            <span>Mon</span>
            <span></span>
            <span>Wed</span>
            <span></span>
            <span>Fri</span>
            <span></span>
            <span>Sun</span>
          </div>

          {/* Week columns */}
          <div className="heatmap-columns">
            {columns.map((col, ci) => (
              <div key={ci} className="heatmap-column">
                {Array.from({ length: 7 }).map((_, dow) => {
                  const cell = col.find((c) => c.dayOfWeek === dow);
                  if (!cell) return <span key={dow} className="heatmap-cell heatmap-cell-empty" />;
                  const level = getLevel(cell.count);
                  return (
                    <span
                      key={dow}
                      className={`heatmap-cell heatmap-level-${level}`}
                      onMouseEnter={() => setHovered(cell)}
                      onMouseLeave={() => setHovered(null)}
                      onClick={() => onDayClick?.(cell.date, cell.entries)}
                      title={
                        cell.count === 0
                          ? `${cell.date} — no sessions`
                          : `${cell.date} — ${cell.count} session${cell.count === 1 ? "" : "s"}`
                      }
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {showLegend && (
        <div className="heatmap-legend">
          <small>Less</small>
          <span className="heatmap-cell heatmap-level-0" />
          <span className="heatmap-cell heatmap-level-1" />
          <span className="heatmap-cell heatmap-level-2" />
          <span className="heatmap-cell heatmap-level-3" />
          <span className="heatmap-cell heatmap-level-4" />
          <small>More</small>
        </div>
      )}
    </div>
  );
}