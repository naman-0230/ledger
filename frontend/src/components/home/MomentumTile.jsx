import { CheckCircle2, Flame, Plus, TrendingUp } from "lucide-react";
import { habitStreak, isComplete, practiceStreak, todayISO } from "../../lib/utils";

// Convert any ISO timestamp to a local YYYY-MM-DD string
function toLocalDay(iso) {
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

export default function MomentumTile({ items, checkins }) {
  const today = todayISO();

  const tasksDoneToday = items.filter(
    (i) =>
      i.section === "plan" &&
      i.type === "task" &&
      isComplete(i) &&
      toLocalDay(i.updatedAt) === today,
  ).length;

  const habitsCheckedToday = checkins.filter((c) => c.checkedDate === today).length;

  const itemsCreatedToday = items.filter(
    (i) => toLocalDay(i.createdAt) === today,
  ).length;

  const habits = items.filter((i) => i.section === "plan" && i.type === "habit");
  const habitStreaks = habits
    .map((h) => ({ title: h.title, streak: habitStreak(h.id, checkins), kind: "habit" }))
    .filter((s) => s.streak > 0);

  // ── Practice streaks across all trackable types ──
  // Includes Grow (skills, cooking) + Hobbies
  const practiceItems = items.filter(
    (i) =>
      !i.isArchived &&
      (
        (i.section === "grow" && ["skill", "cooking"].includes(i.type)) ||
        (i.section === "hobbies" && i.type === "hobby")
      ),
  );
  const practiceStreaks = practiceItems
    .map((i) => ({
      title: i.title,
      streak: practiceStreak(i),
      kind: i.section === "hobbies" ? "hobby" : "practice",
    }))
    .filter((s) => s.streak > 0);

  // Combined — top streak across habits + practice
  const streaks = [...habitStreaks, ...practiceStreaks].sort(
    (a, b) => b.streak - a.streak,
  );
  const topStreak = streaks[0] ?? null;

  const totalActivity = tasksDoneToday + habitsCheckedToday + itemsCreatedToday;

  if (totalActivity === 0 && !topStreak) return null;

  return (
    <section className="momentum-tile">
      <div className="momentum-tile-head">
        <span className="eyebrow">Today so far</span>
      </div>

      <div className="momentum-stats">
        {tasksDoneToday > 0 && (
          <div className="momentum-stat">
            <span className="momentum-glyph momentum-glyph-done">
              <CheckCircle2 size={13} />
            </span>
            <div>
              <b>{tasksDoneToday}</b>
              <small>task{tasksDoneToday === 1 ? "" : "s"} done</small>
            </div>
          </div>
        )}

        {habitsCheckedToday > 0 && (
          <div className="momentum-stat">
            <span className="momentum-glyph momentum-glyph-habit">
              <TrendingUp size={13} />
            </span>
            <div>
              <b>{habitsCheckedToday}</b>
              <small>habit{habitsCheckedToday === 1 ? "" : "s"} in</small>
            </div>
          </div>
        )}

        {itemsCreatedToday > 0 && (
          <div className="momentum-stat">
            <span className="momentum-glyph momentum-glyph-add">
              <Plus size={13} />
            </span>
            <div>
              <b>{itemsCreatedToday}</b>
              <small>new entr{itemsCreatedToday === 1 ? "y" : "ies"}</small>
            </div>
          </div>
        )}

        {topStreak && topStreak.streak >= 3 && (
          <div className="momentum-stat momentum-streak">
            <span className="momentum-glyph momentum-glyph-fire">
              <Flame size={13} />
            </span>
            <div>
              <b>{topStreak.streak}d</b>
              <small>
                {topStreak.kind === "hobby"
                  ? "hobby streak"
                  : topStreak.kind === "practice"
                    ? "practicing"
                    : "streak"}{" "}
                · {topStreak.title}
              </small>
            </div>
          </div>
        )}
      </div>

      {/* Show a soft "quiet day" message if nothing yet, but a streak exists */}
      {totalActivity === 0 && topStreak && topStreak.streak >= 3 && (
        <p className="momentum-quiet">
          Quiet day so far. Streak still alive on {topStreak.title}.
        </p>
      )}
    </section>
  );
}