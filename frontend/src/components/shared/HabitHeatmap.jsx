import { habitLastNDays } from "../../lib/utils";

export default function HabitHeatmap({ habitId, checkins, days = 30 }) {
  const data = habitLastNDays(habitId, checkins, days);

  return (
    <div className="heatmap" aria-label={`${days}-day habit history`}>
      {data.map((cell) => (
        <span
          key={cell.date}
          className={`heat-cell ${cell.checked ? "heat-on" : ""}`}
          title={`${cell.date}${cell.checked ? " ✓" : ""}`}
        />
      ))}
    </div>
  );
}