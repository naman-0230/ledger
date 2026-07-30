import { habitLastNDays } from "../../lib/utils";

// `habit` is optional. If passed, non-expected days are visually dimmed.
export default function HabitHeatmap({ habitId, checkins, days = 30, habit }) {
  const data = habitLastNDays(habitId, checkins, days, habit ?? null);

  return (
    <div className="heatmap" aria-label={`${days}-day habit history`}>
      {data.map((cell) => (
        <span
          key={cell.date}
          className={`heat-cell ${cell.checked ? "heat-on" : ""} ${
            !cell.expected ? "heat-off-day" : ""
          }`}
          title={`${cell.date}${cell.checked ? " ✓" : cell.expected ? "" : " (not scheduled)"}`}
        />
      ))}
    </div>
  );
}