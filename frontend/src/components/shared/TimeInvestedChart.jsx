import { getMonthlyTimeInvested } from "../../lib/utils";

/**
 * SVG bar chart of hours invested per month.
 * Bars via SVG (scale nicely), labels via HTML (no distortion).
 */
export default function TimeInvestedChart({ item, months = 6, tone = "rose", height = 140 }) {
  const data = getMonthlyTimeInvested(item, months);
  const maxHours = Math.max(...data.map((d) => d.hours), 1);

  const toneColor = {
    rose: "rgb(244, 63, 94)",
    violet: "rgb(139, 92, 246)",
    green: "rgb(34, 197, 94)",
    amber: "rgb(234, 179, 8)",
  }[tone] ?? "rgb(244, 63, 94)";

  const totalHours = data.reduce((s, d) => s + d.hours, 0).toFixed(1);

  // Layout constants
  const LABEL_HEIGHT = 20;   // reserved for month labels below
  const VALUE_HEIGHT = 18;   // reserved for hour value above bar
  const CHART_HEIGHT = height - LABEL_HEIGHT - VALUE_HEIGHT;

  return (
    <div className="time-chart">
      <div className="time-chart-body" style={{ height }}>
        {data.map((d, i) => {
          const barPct = (d.hours / maxHours) * 100;

          return (
            <div key={d.monthKey} className="time-chart-column">
              <div className="time-chart-value">
                {d.hours > 0 ? `${d.hours}h` : ""}
              </div>
              <div className="time-chart-bar-wrap" style={{ height: CHART_HEIGHT }}>
                <div
                  className="time-chart-bar"
                  style={{
                    height: `${barPct}%`,
                    background: toneColor,
                    opacity: d.hours > 0 ? 0.85 : 0.15,
                  }}
                  title={`${d.monthLabel}: ${d.hours}h · ${d.sessions} session${d.sessions === 1 ? "" : "s"}`}
                />
              </div>
              <div className="time-chart-label">{d.monthLabel}</div>
            </div>
          );
        })}
      </div>

      <div className="time-chart-legend">
        <small>
          <b>{totalHours}h</b> over {months} months
        </small>
      </div>
    </div>
  );
}