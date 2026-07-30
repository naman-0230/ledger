import { Check, Moon, Plus, Sun } from "lucide-react";
import { currentTimeOfDay } from "../../lib/personal";
import { habitCheckedToday, habitStreak } from "../../lib/utils";

// Only renders when:
// - It's morning or evening (not afternoon/night)
// - There are habits tagged with the matching timeOfDay
// Zero placeholder — nothing to show = nothing rendered
export default function HabitTimeBlockTile({ habits, checkins, onCheckin, onAdd }) {
  const now = currentTimeOfDay();

  // Only render for morning / evening
  if (now !== "morning" && now !== "evening") return null;

  // Filter habits by matching timeOfDay
  const matching = habits.filter((h) => h.details?.timeOfDay === now);

  if (matching.length === 0) return null;

  const isMorning = now === "morning";
  const Icon = isMorning ? Sun : Moon;
  const doneCount = matching.filter((h) => habitCheckedToday(h.id, checkins)).length;

  return (
    <section className={`time-block-tile time-block-${now}`}>
      <div className="time-block-head">
        <div className="time-block-icon">
          <Icon size={17} />
        </div>
        <div>
          <span className="eyebrow">{isMorning ? "Good morning" : "Winding down"}</span>
          <h2>{isMorning ? "Start of day" : "End of day"}</h2>
        </div>
        <span className="time-block-count">
          <b>{doneCount}</b>/{matching.length}
        </span>
      </div>

      <div className="time-block-list">
        {matching.map((habit) => {
          const checked = habitCheckedToday(habit.id, checkins);
          const emoji = habit.details?.emoji ?? "•";
          const streak = habitStreak(habit.id, checkins);
          return (
            <button
              key={habit.id}
              className={`time-block-row ${checked ? "is-done" : ""}`}
              onClick={() => onCheckin(habit.id)}
            >
              <span className="time-block-check">
                {checked && <Check size={13} />}
              </span>
              <span className="time-block-emoji">{emoji}</span>
              <span className="time-block-title">{habit.title}</span>
              {streak > 0 && <em className="time-block-streak">{streak}d</em>}
            </button>
          );
        })}

        <button
          className="time-block-add"
          onClick={() => onAdd("plan", "habit")}
          title="Add another habit for this time"
        >
          <Plus size={12} /> Add {isMorning ? "morning" : "evening"} habit
        </button>
      </div>
    </section>
  );
}