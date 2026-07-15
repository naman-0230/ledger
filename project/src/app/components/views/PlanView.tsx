"use client";

import { Check, Pin, Plus, TrendingUp } from "lucide-react";
import type { HabitCheckin, HubItem } from "@/lib/types";
import { habitCheckedToday, habitStreak, isComplete, todayISO } from "@/lib/utils";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import HabitHeatmap from "../shared/HabitHeatmap";
import ProgressBar from "../shared/ProgressBar";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";
import TaskRow from "../shared/TaskRow";

type Props = {
  items: HubItem[];
  checkins: HabitCheckin[];
  onAdd: (type: string, existing?: HubItem) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
  onArchive: (id: number) => Promise<void>;
  onCheckin: (id: number) => Promise<void>;
  onEdit: (item: HubItem) => void;
};

export default function PlanView({ items, checkins, onAdd, onPatch, onArchive, onCheckin, onEdit }: Props) {
  const tasks = items
    .filter((i) => i.type === "task")
    .sort((a, b) => Number(isComplete(a)) - Number(isComplete(b)));
  const habits = items.filter((i) => i.type === "habit");
  const goals = items.filter((i) => i.type === "goal");
  const checkedToday = checkins.filter((c) => c.checkedDate === todayISO()).length;

  return (
    <>
      <SectionIntro
        eyebrow="Plan with intention"
        title="The little things that move you."
        section="plan"
        onAdd={() => onAdd("task")}
        actionLabel="Add task"
      />

      <div className="plan-stats">
        <div>
          <span>Today</span>
          <b>
            {tasks.filter(isComplete).length}/{tasks.length}
          </b>
          <small>tasks done</small>
        </div>
        <div>
          <span>Rituals</span>
          <b>{checkedToday}</b>
          <small>check-ins today</small>
        </div>
        <div>
          <span>Goals</span>
          <b>{goals.length}</b>
          <small>in view</small>
        </div>
      </div>

      <div className="section-grid plan-grid">
        {/* Tasks */}
        <section className="section-card wide">
          <div className="section-card-head">
            <h3>Tasks</h3>
            <AddButton section="plan" onClick={() => onAdd("task")} size="sm" label="New task" />
          </div>
          {tasks.length ? (
            <div className="task-list">
              {tasks.map((item) => (
                <TaskRow key={item.id} item={item} onPatch={onPatch} onArchive={onArchive} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="A free day."
              copy="Add what you&apos;d like to make happen."
              section="plan"
              onAdd={() => onAdd("task")}
            />
          )}
        </section>

        {/* Habits with heatmap */}
        <section className="section-card">
          <div className="section-card-head">
            <h3>Daily habits</h3>
            <AddButton section="plan" onClick={() => onAdd("habit")} compact />
          </div>
          {habits.length ? (
            <div className="habit-cards">
              {habits.map((item) => {
                const checked = habitCheckedToday(item.id, checkins);
                const emoji = (item.details as { emoji?: string })?.emoji ?? "•";
                const streak = habitStreak(item.id, checkins);
                return (
                  <article key={item.id} className={`habit-card ${checked ? "checked" : ""}`}>
                    <div className="habit-card-top">
                      <button
                        className="habit-check"
                        onClick={() => void onCheckin(item.id)}
                        aria-label={checked ? "Uncheck" : "Check in"}
                      >
                        {checked && <Check size={14} />}
                      </button>
                      <div className="habit-card-body">
                        <strong>
                          <span className="habit-emoji-inline">{emoji}</span>
                          {item.title}
                        </strong>
                        <span>
                          <TrendingUp size={13} /> {streak} day streak
                        </span>
                      </div>
                      <button
                        className={`row-icon ${item.isPinned ? "active" : ""}`}
                        onClick={() => void onPatch(item.id, { isPinned: !item.isPinned })}
                        aria-label="Pin"
                      >
                        <Pin size={14} />
                      </button>
                    </div>
                    <HabitHeatmap habitId={item.id} checkins={checkins} days={30} />
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="Build one tiny ritual."
              copy="A habit can be as simple as a glass of water."
              section="plan"
              onAdd={() => onAdd("habit")}
            />
          )}
        </section>

        {/* Goals */}
        <section className="section-card wide">
          <div className="section-card-head">
            <h3>Long-view goals</h3>
            <AddButton section="plan" onClick={() => onAdd("goal")} size="sm" label="New goal" />
          </div>
          {goals.length ? (
            <div className="goal-grid">
              {goals.map((goal) => {
                const details = goal.details as { progress?: number; milestones?: Array<{ label: string; done: boolean }>; why?: string };
                const progress = Number(details.progress ?? 0);
                const milestoneCount = details.milestones?.length ?? 0;
                const milestonesDone = details.milestones?.filter((m) => m.done).length ?? 0;
                return (
                  <article key={goal.id} className="goal-card" onClick={() => onEdit(goal)}>
                    <div>
                      <StatusPill tone="dark">{goal.status}</StatusPill>
                      <button
                        className={`row-icon ${goal.isPinned ? "active" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void onPatch(goal.id, { isPinned: !goal.isPinned });
                        }}
                        aria-label="Pin"
                      >
                        <Pin size={14} />
                      </button>
                    </div>
                    <h4>{goal.title}</h4>
                    <p>{details.why || goal.note || "Add a note to hold the why behind this goal."}</p>
                    {milestoneCount > 0 && (
                      <small className="goal-milestones">
                        {milestonesDone}/{milestoneCount} milestones
                      </small>
                    )}
                    <div className="goal-progress-wrap">
                      <ProgressBar value={progress} showLabel />
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="Pick a direction."
              copy="Goals stay separate from the daily task list."
              section="plan"
              onAdd={() => onAdd("goal")}
            />
          )}
        </section>
      </div>
    </>
  );
}