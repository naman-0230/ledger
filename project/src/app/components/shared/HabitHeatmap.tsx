"use client";

import type { HabitCheckin } from "@/lib/types";
import { habitLastNDays } from "@/lib/utils";

type Props = {
  habitId: number;
  checkins: HabitCheckin[];
  days?: number;
};

export default function HabitHeatmap({ habitId, checkins, days = 30 }: Props) {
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