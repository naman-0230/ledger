import { ChefHat, ChevronRight, Flame, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  daysSinceLastPractice,
  getTotalPracticeMinutes,
  practiceStreak,
} from "../../lib/utils";
import ProgressBar from "../shared/ProgressBar";

const TYPE_ICON = {
  skill: Sparkles,
  cooking: ChefHat,
};

const TYPE_LABEL = {
  skill: "Skill",
  cooking: "Recipe",
};

export default function CurrentlyLearningTile({ items, onView }) {
  const navigate = useNavigate();

  // Show: in-progress skills + "learning" cooking (currently trying)
  // Sort by most recent practice, then updatedAt as fallback
  const learning = items
    .filter(
      (i) =>
        i.section === "grow" &&
        !i.isArchived &&
        (
          (i.type === "skill" && i.status === "learning") ||
          (i.type === "cooking" && i.status === "learning")
        ),
    )
    .map((i) => ({
      item: i,
      streak: practiceStreak(i),
      lastPracticedDays: daysSinceLastPractice(i),
      totalMinutes: getTotalPracticeMinutes(i),
    }))
    .sort((a, b) => {
      // Items practiced recently first, then by updatedAt
      const aDays = a.lastPracticedDays ?? 999;
      const bDays = b.lastPracticedDays ?? 999;
      if (aDays !== bDays) return aDays - bDays;
      return b.item.updatedAt.localeCompare(a.item.updatedAt);
    })
    .slice(0, 3);

  if (learning.length === 0) return null;

  return (
    <section className="learning-shelf card-shell">
      <div className="panel-head compact">
        <div>
          <span className="eyebrow">Actively learning</span>
          <h2>Currently growing</h2>
        </div>
        {onView && (
          <button
            className="learning-see-all"
            onClick={() => onView("grow")}
            aria-label="Open Grow"
          >
            See all <ChevronRight size={13} />
          </button>
        )}
      </div>

      <div className="learning-cards">
        {learning.map(({ item, streak, lastPracticedDays, totalMinutes }) => {
          const d = item.details ?? {};
          const progress = Number(d.progress ?? 0);
          const Icon = TYPE_ICON[item.type] ?? Sparkles;
          const totalHours = totalMinutes > 0 ? (totalMinutes / 60).toFixed(1) : null;

          return (
            <button
              key={item.id}
              className="learning-card"
              onClick={() => navigate(`/item/${item.id}`)}
              title={item.title}
            >
              <div className="learning-card-icon">
                <Icon size={16} />
              </div>

              <div className="learning-card-body">
                <div className="learning-card-title-row">
                  <strong>{item.title}</strong>
                  <em className="learning-card-type">{TYPE_LABEL[item.type]}</em>
                </div>

                {progress > 0 && (
                  <div className="learning-card-progress">
                    <ProgressBar value={progress} tone="violet" size="thin" />
                    <small>{progress}%</small>
                  </div>
                )}

                <div className="learning-card-foot">
                  {streak > 0 && (
                    <span className="learning-card-streak">
                      <Flame size={9} /> {streak}d
                    </span>
                  )}
                  {totalHours && (
                    <span>{totalHours}h logged</span>
                  )}
                  {lastPracticedDays !== null && lastPracticedDays > 0 && (
                    <span
                      className={lastPracticedDays > 7 ? "learning-card-stale" : ""}
                    >
                      {lastPracticedDays}d ago
                    </span>
                  )}
                  {lastPracticedDays === 0 && (
                    <span className="learning-card-today">Today ✓</span>
                  )}
                </div>

                {d.nextAction && (
                  <small className="learning-card-next">→ {d.nextAction}</small>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}