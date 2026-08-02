import { Check, ChevronRight, Target, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { dateDistance, displayDate, habitStreak, isComplete } from "../../../lib/utils";
import ProgressBar from "../../shared/ProgressBar";
import ProgressSparkline from "../../plan/ProgressSparkline";
import LinkedItemsList from "../../shared/LinkedItemsList";

const API_URL = import.meta.env.VITE_API_URL;

export default function GoalDetailBody({ item }) {
  const details = item.details ?? {};
  const progress = Number(details.progress ?? 0);
  const milestones = details.milestones ?? [];
  const milestonesDone = milestones.filter((m) => m.done).length;

  // Fetch full items list for linked-item resolution + checkins for habits
  const [allItems, setAllItems] = useState([]);
  const [checkins, setCheckins] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`${API_URL}/items?section=plan`, { cache: "no-store" }).then((r) => r.json()),
      fetch(`${API_URL}/checkins`, { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([itemsData, checkinsData]) => {
        setAllItems(itemsData.items ?? []);
        setCheckins(checkinsData.checkins ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const linkedTasks = allItems.filter(
    (i) => i.parentGoalId === item.id && i.type === "task" && !i.isArchived,
  );
  const linkedHabits = allItems.filter(
    (i) => i.parentGoalId === item.id && i.type === "habit" && !i.isArchived,
  );

  const tasksDone = linkedTasks.filter(isComplete).length;
  const habitsCheckedToday = linkedHabits.filter((h) =>
    checkins.some(
      (c) =>
        c.habitId === h.id &&
        c.checkedDate === new Date().toISOString().slice(0, 10),
    ),
  ).length;

  const targetDate = item.dueDate;
  const daysUntil = targetDate ? dateDistance(targetDate) : null;
  const nextReviewDate = details.nextReviewDate;
  const nextReviewDays = nextReviewDate ? dateDistance(nextReviewDate) : null;

  return (
    <div className="goal-detail">
      {/* Why block */}
      {details.why && (
        <section className="detail-block">
          <h3>Why this matters</h3>
          <p className="detail-prose">{details.why}</p>
        </section>
      )}

      {/* Progress block with sparkline */}
      <section className="detail-block">
        <h3>Progress</h3>
        <div className="goal-progress-hero">
          <div className="goal-progress-hero-number">
            <b>{progress}</b>
            <em>%</em>
          </div>
          <div className="goal-progress-hero-bar">
            <ProgressBar value={progress} tone="acid" size="normal" />
            <small>
              {progress === 100
                ? "🎉 Achieved!"
                : progress >= 80
                  ? "Nearly there"
                  : progress >= 50
                    ? "Well on the way"
                    : progress >= 20
                      ? "Building momentum"
                      : "Just getting started"}
            </small>
          </div>
        </div>
        <div className="goal-progress-chart">
          <ProgressSparkline goalId={item.id} variant="large" />
        </div>
      </section>

      {/* Snapshot: dates + counts */}
      <section className="detail-block">
        <h3>Snapshot</h3>
        <div className="goal-snapshot">
          {targetDate && (
            <div>
              <span className="detail-label">Target</span>
              <b>{displayDate(targetDate, { month: "long", day: "numeric", year: "numeric" })}</b>
              {daysUntil !== null && (
                <small>
                  {daysUntil >= 0
                    ? `${daysUntil} days left`
                    : `${Math.abs(daysUntil)} days past`}
                </small>
              )}
            </div>
          )}
          {nextReviewDate && (
            <div>
              <span className="detail-label">Next review</span>
              <b>{displayDate(nextReviewDate, { month: "long", day: "numeric" })}</b>
              {nextReviewDays !== null && (
                <small>
                  {nextReviewDays === 0
                    ? "today"
                    : nextReviewDays > 0
                      ? `in ${nextReviewDays} days`
                      : `${Math.abs(nextReviewDays)} days overdue`}
                </small>
              )}
            </div>
          )}
          {details.category && (
            <div>
              <span className="detail-label">Category</span>
              <b>{details.category}</b>
            </div>
          )}
          <div>
            <span className="detail-label">Linked items</span>
            <b>
              {linkedTasks.length + linkedHabits.length}
            </b>
            <small>
              {linkedTasks.length} tasks · {linkedHabits.length} habits
            </small>
          </div>
        </div>
      </section>

      {/* Milestones */}
      {milestones.length > 0 && (
        <section className="detail-block">
          <h3>
            Milestones{" "}
            <em style={{ color: "var(--muted)", fontStyle: "normal", fontWeight: 400, fontSize: 13 }}>
              {milestonesDone}/{milestones.length} done
            </em>
          </h3>
          <ul className="goal-milestone-list">
            {milestones.map((m, i) => (
              <li key={m.id ?? i} className={m.done ? "is-done" : ""}>
                <span className="milestone-check">
                  {m.done && <Check size={12} />}
                </span>
                <span className="milestone-text">{m.text || m.label}</span>
                {m.dueDate && (
                  <em className="milestone-due">
                    {displayDate(m.dueDate, { month: "short", day: "numeric" })}
                  </em>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Linked tasks */}
      {linkedTasks.length > 0 && (
        <section className="detail-block">
          <h3>
            Tasks toward this goal{" "}
            <em style={{ color: "var(--muted)", fontStyle: "normal", fontWeight: 400, fontSize: 13 }}>
              {tasksDone}/{linkedTasks.length} done
            </em>
          </h3>
          <div className="linked-task-list">
            {linkedTasks.map((t) => (
              <Link key={t.id} to={`/item/${t.id}`} className="linked-task-row">
                <span className={`linked-task-check ${isComplete(t) ? "is-done" : ""}`}>
                  {isComplete(t) && <Check size={11} />}
                </span>
                <span className="linked-task-title">{t.title}</span>
                {t.dueDate && (
                  <em className="linked-task-date">
                    {displayDate(t.dueDate, { month: "short", day: "numeric" })}
                  </em>
                )}
                <ChevronRight size={13} className="linked-task-chev" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Linked habits */}
      {linkedHabits.length > 0 && (
        <section className="detail-block">
          <h3>
            Habits building this goal{" "}
            <em style={{ color: "var(--muted)", fontStyle: "normal", fontWeight: 400, fontSize: 13 }}>
              {habitsCheckedToday} checked today
            </em>
          </h3>
          <div className="linked-task-list">
            {linkedHabits.map((h) => {
              const streak = habitStreak(h, checkins);
              const emoji = h.details?.emoji ?? "•";
              return (
                <Link key={h.id} to={`/item/${h.id}`} className="linked-task-row">
                  <span className="linked-task-emoji">{emoji}</span>
                  <span className="linked-task-title">{h.title}</span>
                  <em className="linked-task-streak">
                    <TrendingUp size={10} /> {streak}d
                  </em>
                  <ChevronRight size={13} className="linked-task-chev" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Empty state for linking */}
      {linkedTasks.length === 0 && linkedHabits.length === 0 && (
        <section className="detail-block goal-empty-links">
          <Target size={22} />
          <div>
            <strong>No tasks or habits linked yet</strong>
            <small>
              Edit this goal to connect the daily work that builds toward it.
            </small>
          </div>
        </section>
      )}

      {/* Cross-section links — skills, knowledge, media supporting this goal */}
      <LinkedItemsList itemId={item.id} title="Linked skills & knowledge" />
    </div>
  );
}