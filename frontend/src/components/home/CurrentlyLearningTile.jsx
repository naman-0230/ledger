import { ChefHat, ChevronRight, Flame, Heart, Sparkles } from "lucide-react";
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
  hobby: Heart,
};

const TYPE_LABEL = {
  skill: "Skill",
  cooking: "Recipe",
  hobby: "Hobby",
};

const TYPE_TONE = {
  skill: "violet",
  cooking: "amber",
  hobby: "rose",
};

// Determine if an item is "actively being worked on"
function isActive(item) {
  // Grow items
  if (item.section === "grow") {
    if (item.type === "skill" || item.type === "cooking") {
      return item.status === "learning";
    }
    return false;
  }
  // Hobby items
  if (item.section === "hobbies" && item.type === "hobby") {
    // New shape: status = "active"
    if (item.status === "active") return true;
    // Legacy fallback (some old items may only have details.state = "doing")
    if (item.details?.state === "doing" && !item.status) return true;
    return false;
  }
  return false;
}

export default function CurrentlyLearningTile({ items, onView }) {
  const navigate = useNavigate();

  const learning = items
    .filter((i) => !i.isArchived && isActive(i))
    .map((i) => ({
      item: i,
      streak: practiceStreak(i),
      lastPracticedDays: daysSinceLastPractice(i),
      totalMinutes: getTotalPracticeMinutes(i),
    }))
    .sort((a, b) => {
      // Prioritize items with active streaks
      if (a.streak > 0 && b.streak === 0) return -1;
      if (b.streak > 0 && a.streak === 0) return 1;
      // Then by most recently practiced
      const aDays = a.lastPracticedDays ?? 999;
      const bDays = b.lastPracticedDays ?? 999;
      if (aDays !== bDays) return aDays - bDays;
      // Fallback: recently updated
      return b.item.updatedAt.localeCompare(a.item.updatedAt);
    })
    .slice(0, 3);

  if (learning.length === 0) return null;

  // Determine which section the "See all" link should go to
  // If all 3 are hobbies → "hobbies"; if all 3 are grow → "grow"; else "grow" as default
  const sections = new Set(learning.map((l) => l.item.section));
  const primarySection =
    sections.size === 1 && sections.has("hobbies") ? "hobbies" : "grow";

  return (
    <section className="learning-shelf card-shell">
      <div className="panel-head compact">
        <div>
          <span className="eyebrow">On your plate</span>
          <h2>Currently doing &amp; learning</h2>
        </div>
        {onView && (
          <button
            className="learning-see-all"
            onClick={() => onView(primarySection)}
            aria-label="See all"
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
          const tone = TYPE_TONE[item.type] ?? "violet";
          const totalHours = totalMinutes > 0 ? (totalMinutes / 60).toFixed(1) : null;
          const enjoyment = Number(d.enjoymentRating ?? 0);

          return (
            <button
              key={item.id}
              className="learning-card"
              onClick={() => navigate(`/item/${item.id}`)}
              title={item.title}
            >
              <div className={`learning-card-icon learning-icon-${tone}`}>
                <Icon size={16} />
              </div>

              <div className="learning-card-body">
                <div className="learning-card-title-row">
                  <strong>{item.title}</strong>
                  <em className={`learning-card-type learning-type-${tone}`}>
                    {TYPE_LABEL[item.type]}
                  </em>
                </div>

                {/* Skills show progress bar; hobbies show enjoyment if set */}
                {item.type !== "hobby" && progress > 0 && (
                  <div className="learning-card-progress">
                    <ProgressBar value={progress} tone={tone} size="thin" />
                    <small>{progress}%</small>
                  </div>
                )}
                {item.type === "hobby" && enjoyment > 0 && (
                  <div className="learning-card-enjoyment">
                    {"★".repeat(enjoyment)}
                    <small>{enjoyment}/5 enjoyment</small>
                  </div>
                )}

                <div className="learning-card-foot">
                  {streak > 0 && (
                    <span className="learning-card-streak">
                      <Flame size={9} /> {streak}d
                    </span>
                  )}
                  {totalHours && <span>{totalHours}h logged</span>}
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