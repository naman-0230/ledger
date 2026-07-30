import { Check, FileText, Pin, Sparkles, TrendingUp, CalendarDays } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";

import AddMenuButton from "../shared/AddMenuButton";
import EmptyState from "../shared/EmptyState";
import HabitHeatmap from "../shared/HabitHeatmap";
import ProgressBar from "../shared/ProgressBar";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";
import TaskRow from "../shared/TaskRow";
import PlanFilters from "../plan/PlanFilters";
import AreaBalanceWidget from "../plan/AreaBalanceWidget";
import TaskContextMenu from "../plan/TaskContextMenu";
import TemplatesModal from "../plan/TemplatesModal";
import SpawnFromTemplateModal from "../plan/SpawnFromTemplateModal";
import CompleteWithNoteModal from "../plan/CompleteWithNoteModal";
import HabitCheckinModal from "../plan/HabitCheckinModal";
import ProgressSparkline from "../plan/ProgressSparkline";

import {
  dateDistance,
  displayDate,
  getCheckinDetails,
  habitCheckedToday,
  habitStreak,
  habitWeekComparison,
  isComplete,
  lsGet,
  lsSet,
  todayISO,
} from "../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;
const MILESTONES = [7, 14, 30, 60, 100, 200, 365];
const LS_TAB_KEY = "daybook-plan-tab";
const LS_SORT_KEY = "daybook-plan-sort";

// Convert ISO to local YYYY-MM-DD (timezone-safe)
function toLocalDay(iso) {
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

const PRIORITY_WEIGHT = { high: 0, normal: 1, low: 2 };

function tabPreset(tab) {
  switch (tab) {
    case "someday":
      return { presetStatus: "someday" };
    case "waiting":
      return { presetStatus: "waiting" };
    default:
      return null;
  }
}

export default function PlanView({
  items,
  checkins,
  onAdd,
  onPatch,
  onArchive,
  onCheckin,
  onEdit,
  onRefresh,
}) {
  const today = todayISO();

  // ─── UI state ──────────────────────────
  const [activeTab, setActiveTab] = useState(() => lsGet(LS_TAB_KEY) ?? "today");
  const [sort, setSort] = useState(() => lsGet(LS_SORT_KEY) ?? "date");
  const [showCompleted, setShowCompleted] = useState(false);
  // With the other state declarations at top:
  const [areaFilter, setAreaFilter] = useState("all");

  useEffect(() => lsSet(LS_TAB_KEY, activeTab), [activeTab]);
  useEffect(() => lsSet(LS_SORT_KEY, sort), [sort]);

  // ─── Areas fetch (badge coloring + widget) ──────────────────────────
  const [areas, setAreas] = useState([]);
  useEffect(() => {
    fetch(`${API_URL}/areas`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setAreas(data.areas ?? []))
      .catch(() => { });
  }, []);
  const areaMap = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);

  // Goal map for linked-goal chips on task/habit rows
  const goalMap = useMemo(() => {
    const map = new Map();
    for (const i of items) {
      if (i.type === "goal") map.set(i.id, i);
    }
    return map;
  }, [items]);

  // ─── Round 4 state: menus, templates, complete-note ──────────────────
  const [ctxMenu, setCtxMenu] = useState(null); // { x, y, task }
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [spawnOpen, setSpawnOpen] = useState(false);
  const [completeNoteFor, setCompleteNoteFor] = useState(null);

  // ─── Round 5 state: habit check-in popover ──────────────────
  const [checkinFor, setCheckinFor] = useState(null); // { habit, existingDetails }

  function openContextMenu(x, y, task) {
    setCtxMenu({ x, y, task });
  }
  function closeContextMenu() {
    setCtxMenu(null);
  }

  async function handleSnooze(newDate) {
    if (!ctxMenu?.task) return;
    await onPatch(ctxMenu.task.id, { dueDate: newDate });
  }

  async function handleStatus(newStatus) {
    if (!ctxMenu?.task) return;
    await onPatch(ctxMenu.task.id, { status: newStatus });
  }

  async function handleConvert(newType) {
    if (!ctxMenu?.task) return;
    const src = ctxMenu.task;

    const payload = {
      section: "plan",
      type: newType,
      title: src.title,
      note: src.note ?? null,
      status: "active",
      tags: src.tags,
      areaId: src.areaId ?? null,
      details:
        newType === "habit"
          ? {
            emoji: "🌱",
            frequencyMode: "daily",
            timeOfDay: "anytime",
            skipAllowance: 0,
          }
          : newType === "goal"
            ? { why: src.note ?? "", progress: 0, milestones: [] }
            : {},
    };

    try {
      const res = await fetch(`${API_URL}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error();
      await fetch(`${API_URL}/items/${src.id}`, { method: "DELETE" });
      await onRefresh?.();
    } catch { }
  }

  async function handleDuplicate() {
    if (!ctxMenu?.task) return;
    try {
      await fetch(`${API_URL}/items/duplicate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ctxMenu.task.id }),
      });
      await onRefresh?.();
    } catch { }
  }

  async function handleCtxArchive() {
    if (!ctxMenu?.task) return;
    await onArchive(ctxMenu.task.id);
  }

  async function handleCompleteNoteSave(note) {
    if (!completeNoteFor) return;
    if (note) {
      const currentNote = completeNoteFor.note ?? "";
      const separator = currentNote ? "\n\n" : "";
      const stamp = `[done ${today}] ${note}`;
      await onPatch(completeNoteFor.id, {
        note: `${currentNote}${separator}${stamp}`,
      });
    }
    setCompleteNoteFor(null);
  }

  // ─── Data slicing ──────────────────────────
  const allTasks = items.filter((i) => i.type === "task");
  const habits = items.filter((i) => i.type === "habit");
  const goals = items.filter((i) => i.type === "goal");
  const checkedToday = checkins.filter((c) => c.checkedDate === today).length;

  function filterByTab(tab) {
    switch (tab) {
      case "today":
        return allTasks.filter((t) => {
          if (isComplete(t)) return toLocalDay(t.updatedAt) === today;
          if (t.status === "waiting" || t.status === "someday") return false;
          if (!t.dueDate) return false;
          return dateDistance(t.dueDate) === 0;
        });
      case "week":
        return allTasks.filter((t) => {
          if (isComplete(t)) return false;
          if (t.status === "waiting" || t.status === "someday") return false;
          if (!t.dueDate) return false;
          const d = dateDistance(t.dueDate);
          return d !== null && d >= 0 && d <= 7;
        });
      case "overdue":
        return allTasks.filter((t) => {
          if (isComplete(t)) return false;
          if (t.status === "waiting" || t.status === "someday") return false;
          if (!t.dueDate) return false;
          const d = dateDistance(t.dueDate);
          return d !== null && d < 0;
        });
      case "someday":
        return allTasks.filter((t) => t.status === "someday" && !isComplete(t));
      case "waiting":
        return allTasks.filter((t) => t.status === "waiting" && !isComplete(t));
      case "completed":
        return allTasks.filter((t) => isComplete(t));
      case "all":
      default:
        return allTasks.filter((t) => !isComplete(t) && t.status !== "someday");
    }
  }

  // Apply area filter on top of tab filter
  function applyAreaFilter(list) {
    if (areaFilter === "all") return list;
    if (areaFilter === "none") return list.filter((t) => !t.areaId);
    return list.filter((t) => String(t.areaId) === String(areaFilter));
  }

  // Then update:
  const filteredTasks = applyAreaFilter(filterByTab(activeTab));

  const tabCounts = {
    today: filterByTab("today").filter((t) => !isComplete(t)).length,
    week: filterByTab("week").length,
    overdue: filterByTab("overdue").length,
    someday: filterByTab("someday").length,
    waiting: filterByTab("waiting").length,
    completed: filterByTab("completed").length,
    all: filterByTab("all").length,
  };


  const sortedTasks = useMemo(() => {
    const copy = [...filteredTasks];
    switch (sort) {
      case "priority":
        copy.sort((a, b) => {
          const pa = PRIORITY_WEIGHT[a.details?.priority ?? "normal"];
          const pb = PRIORITY_WEIGHT[b.details?.priority ?? "normal"];
          if (pa !== pb) return pa - pb;
          return (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
        });
        break;
      case "alpha":
        copy.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "created":
        copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      case "date":
      default:
        copy.sort((a, b) =>
          (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"),
        );
    }
    copy.sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
    return copy;
  }, [filteredTasks, sort]);

  const grouped = useMemo(() => {
    if (sort === "alpha" || sort === "created") return null;
    const buckets = {
      pinned: [],
      overdue: [],
      today: [],
      tomorrow: [],
      week: [],
      later: [],
      noDate: [],
    };
    for (const t of sortedTasks) {
      if (t.isPinned) {
        buckets.pinned.push(t);
        continue;
      }
      if (!t.dueDate) {
        buckets.noDate.push(t);
        continue;
      }
      const d = dateDistance(t.dueDate);
      if (d === null) buckets.noDate.push(t);
      else if (d < 0) buckets.overdue.push(t);
      else if (d === 0) buckets.today.push(t);
      else if (d === 1) buckets.tomorrow.push(t);
      else if (d <= 7) buckets.week.push(t);
      else buckets.later.push(t);
    }
    return buckets;
  }, [sortedTasks, sort]);

  // ─── Stats ──────────────────────────
  const todayTasks = filterByTab("today");
  const todayDone = todayTasks.filter(isComplete).length;
  const todayActive = todayTasks.length - todayDone;
  const habitsCheckedToday = checkedToday;
  const habitsTotal = habits.length;
  const activeGoals = goals.filter(
    (g) => g.status !== "achieved" && g.status !== "paused" && !isComplete(g),
  );
  const avgGoalProgress =
    activeGoals.length > 0
      ? Math.round(
        activeGoals.reduce(
          (s, g) => s + Number(g.details?.progress ?? 0),
          0,
        ) / activeGoals.length,
      )
      : 0;
  const topStreak = habits
    .map((h) => habitStreak(h, checkins))
    .reduce((m, s) => Math.max(m, s), 0);

  const addOptions = [
    { value: "task", label: "New task" },
    { value: "habit", label: "New habit", hint: "Daily ritual" },
    { value: "goal", label: "New goal", hint: "Long view" },
  ];

  const showAddInEmptyState =
    activeTab !== "completed" && activeTab !== "all" && activeTab !== "overdue";

  return (
    <>
      <SectionIntro
        eyebrow="Plan with intention"
        title="The little things that move you."
        section="plan"
        right={
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Link to="/plan/calendar" className="btn btn-outline btn-sm">
              <CalendarDays size={12} /> Calendar
            </Link>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => setSpawnOpen(true)}
            >
              <Sparkles size={12} /> From template
            </button>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => setTemplatesOpen(true)}
            >
              <FileText size={12} /> Templates
            </button>
            <AddMenuButton
              section="plan"
              primary="task"
              options={addOptions}
              onSelect={(type) => {
                if (type === "task") onAdd(type, tabPreset(activeTab));
                else onAdd(type);
              }}
            />
          </div>
        }
      />

      {/* Stats */}
      <div className="plan-stats">
        <div className="plan-stat">
          <span>Today</span>
          <b>
            {todayDone}
            <em>/{todayDone + todayActive}</em>
          </b>
          <small>{todayActive === 0 ? "all clear" : `${todayActive} left`}</small>
        </div>
        <div className="plan-stat">
          <span>Habits</span>
          <b>
            {habitsCheckedToday}
            <em>/{habitsTotal}</em>
          </b>
          <small>checked in today</small>
        </div>
        <div className="plan-stat">
          <span>Top streak</span>
          <b>
            {topStreak}
            <em>d</em>
          </b>
          <small>longest active</small>
        </div>
        <div className="plan-stat">
          <span>Goals</span>
          <b>
            {avgGoalProgress}
            <em>%</em>
          </b>
          <small>avg progress</small>
        </div>
      </div>

      <div className="section-grid plan-grid">
        {/* Tasks */}
        <section className="section-card wide plan-tasks-card">
          <PlanFilters
            activeTab={activeTab}
            onTabChange={setActiveTab}
            counts={tabCounts}
            sort={sort}
            onSortChange={setSort}
            areaFilter={areaFilter}
            onAreaChange={setAreaFilter}
          />


          {sortedTasks.length === 0 ? (
            <EmptyState
              title={emptyStateTitle(activeTab)}
              copy={emptyStateCopy(activeTab)}
              section="plan"
              onAdd={
                showAddInEmptyState
                  ? () => onAdd("task", tabPreset(activeTab))
                  : undefined
              }
            />
          ) : grouped ? (
            <div className="task-list">
              {grouped.pinned.length > 0 && (
                <TaskGroup
                  label="Pinned"
                  tasks={grouped.pinned}
                  onPatch={onPatch}
                  onArchive={onArchive}
                  areaMap={areaMap}
                  goalMap={goalMap}
                  onContextMenu={openContextMenu}
                  pin
                />
              )}
              {grouped.overdue.length > 0 && (
                <TaskGroup
                  label="Overdue"
                  tasks={grouped.overdue}
                  onPatch={onPatch}
                  onArchive={onArchive}
                  areaMap={areaMap}
                  goalMap={goalMap}
                  onContextMenu={openContextMenu}
                  overdue
                />
              )}
              {grouped.today.length > 0 && (
                <TaskGroup
                  label="Today"
                  tasks={grouped.today}
                  onPatch={onPatch}
                  onArchive={onArchive}
                  areaMap={areaMap}
                  goalMap={goalMap}
                  onContextMenu={openContextMenu}
                />
              )}
              {grouped.tomorrow.length > 0 && (
                <TaskGroup
                  label="Tomorrow"
                  tasks={grouped.tomorrow}
                  onPatch={onPatch}
                  onArchive={onArchive}
                  areaMap={areaMap}
                  goalMap={goalMap}
                  onContextMenu={openContextMenu}
                />
              )}
              {grouped.week.length > 0 && (
                <TaskGroup
                  label="This week"
                  tasks={grouped.week}
                  onPatch={onPatch}
                  onArchive={onArchive}
                  areaMap={areaMap}
                  goalMap={goalMap}
                  onContextMenu={openContextMenu}
                />
              )}
              {grouped.later.length > 0 && (
                <TaskGroup
                  label="Later"
                  tasks={grouped.later}
                  onPatch={onPatch}
                  onArchive={onArchive}
                  areaMap={areaMap}
                  goalMap={goalMap}
                  onContextMenu={openContextMenu}
                  muted
                />
              )}
              {grouped.noDate.length > 0 && (
                <TaskGroup
                  label="No date"
                  tasks={grouped.noDate}
                  onPatch={onPatch}
                  onArchive={onArchive}
                  areaMap={areaMap}
                  goalMap={goalMap}
                  onContextMenu={openContextMenu}
                  muted
                />
              )}
            </div>
          ) : (
            <div className="task-list">
              {sortedTasks.map((item) => (
                <TaskRow
                  key={item.id}
                  item={item}
                  onPatch={onPatch}
                  onArchive={onArchive}
                  showArea
                  areaMap={areaMap}
                  goalMap={goalMap}
                  onContextMenu={openContextMenu}
                />
              ))}
            </div>
          )}

          {activeTab !== "completed" && tabCounts.completed > 0 && (
            <div className="completed-collapse">
              <button
                onClick={() => setShowCompleted((s) => !s)}
                className="completed-toggle"
              >
                {showCompleted ? "Hide" : "Show"} {tabCounts.completed} completed
              </button>
              {showCompleted && (
                <div className="task-list">
                  {allTasks
                    .filter(isComplete)
                    .slice(0, 10)
                    .map((item) => (
                      <TaskRow
                        key={item.id}
                        item={item}
                        onPatch={onPatch}
                        onArchive={onArchive}
                        showArea
                        areaMap={areaMap}
                        goalMap={goalMap}
                        onContextMenu={openContextMenu}
                      />
                    ))}
                </div>
              )}
            </div>
          )}

          <p className="plan-hint">
            💡 Right-click any task for snooze, convert, duplicate, archive.
          </p>
        </section>

        {/* Right column: habits + areas */}
        <div className="plan-side-column">
          <section className="section-card">
            <div className="section-card-head">
              <h3>Daily habits</h3>
              <button
                className="add-btn add-btn-sm add-btn-ink"
                onClick={() => onAdd("habit")}
              >
                + Add
              </button>
            </div>
            {habits.length ? (
              <HabitGroups
                habits={habits}
                checkins={checkins}
                onCheckin={onCheckin}
                onPatch={onPatch}
                areaMap={areaMap}
                goalMap={goalMap}
                onOpenCheckin={(habit) => {
                  const existing = getCheckinDetails(habit.id, todayISO(), checkins);
                  setCheckinFor({ habit, existingDetails: existing });
                }}
              />
            ) : (
              <EmptyState
                title="Build one tiny ritual."
                copy="A habit can be as simple as a glass of water."
                section="plan"
                onAdd={() => onAdd("habit")}
              />
            )}
          </section>

          <AreaBalanceWidget />
        </div>

        {/* Goals row */}
        <section className="section-card wide plan-goals-card">
          <div className="section-card-head">
            <h3>Long-view goals</h3>
            <button
              className="add-btn add-btn-sm add-btn-ink"
              onClick={() => onAdd("goal")}
            >
              + Add
            </button>
          </div>
          {goals.length ? (
            <div className="goal-grid">
              {goals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  items={items}
                  areaMap={areaMap}
                  onPatch={onPatch}
                />
              ))}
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

      {/* Round 4-5 modals */}
      {ctxMenu && (
        <TaskContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          task={ctxMenu.task}
          onClose={closeContextMenu}
          onSnooze={handleSnooze}
          onStatus={handleStatus}
          onConvert={handleConvert}
          onDuplicate={handleDuplicate}
          onArchive={handleCtxArchive}
        />
      )}

      <TemplatesModal
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
      />

      <SpawnFromTemplateModal
        open={spawnOpen}
        onClose={() => setSpawnOpen(false)}
        onSpawned={() => onRefresh?.()}
      />

      {completeNoteFor && (
        <CompleteWithNoteModal
          task={completeNoteFor}
          onSave={handleCompleteNoteSave}
          onClose={() => setCompleteNoteFor(null)}
        />
      )}

      {checkinFor && (
        <HabitCheckinModal
          habit={checkinFor.habit}
          existingDetails={checkinFor.existingDetails}
          onSubmit={async (extras) => {
            await onCheckin(checkinFor.habit.id, extras);
            setCheckinFor(null);
          }}
          onClose={() => setCheckinFor(null)}
        />
      )}
    </>
  );
}

// ─── TaskGroup ──────────────────────────

function TaskGroup({
  label,
  tasks,
  onPatch,
  onArchive,
  areaMap,
  goalMap,
  overdue,
  muted,
  pin,
  onContextMenu,
}) {
  return (
    <div
      className={`task-group ${overdue ? "task-group-overdue" : ""} ${muted ? "task-group-muted" : ""
        } ${pin ? "task-group-pinned" : ""}`}
    >
      <div className="task-group-head">
        {pin && <Pin size={10} />}
        {label} <em>{tasks.length}</em>
      </div>
      {tasks.map((item) => (
        <TaskRow
          key={item.id}
          item={item}
          onPatch={onPatch}
          onArchive={onArchive}
          showArea
          areaMap={areaMap}
          goalMap={goalMap}
          onContextMenu={onContextMenu}
        />
      ))}
    </div>
  );
}

// ─── HabitGroups ──────────────────────────

function HabitGroups({
  habits,
  checkins,
  onCheckin,
  onPatch,
  areaMap,
  goalMap,
  onOpenCheckin,
}) {
  const order = ["morning", "afternoon", "evening", "anytime"];
  const labels = {
    morning: "☀️ Morning",
    afternoon: "🌤️ Afternoon",
    evening: "🌙 Evening",
    anytime: "· Anytime",
  };
  const grouped = new Map();
  for (const key of order) grouped.set(key, []);
  for (const habit of habits) {
    const tod = habit.details?.timeOfDay ?? "anytime";
    if (grouped.has(tod)) grouped.get(tod).push(habit);
    else grouped.get("anytime").push(habit);
  }

  function handleClick(habit, checked) {
    if (checked) {
      onCheckin(habit.id);
      return;
    }
    if (habit.details?.unit) {
      onOpenCheckin(habit);
      return;
    }
    onCheckin(habit.id);
  }

  return (
    <div className="habit-groups">
      {order.map((tod) => {
        const list = grouped.get(tod) ?? [];
        if (list.length === 0) return null;
        return (
          <div key={tod} className="habit-group">
            <div className="habit-group-head">{labels[tod]}</div>
            <div className="habit-cards">
              {list.map((item) => {
                const checked = habitCheckedToday(item.id, checkins);
                const emoji = item.details?.emoji ?? "•";
                const streak = habitStreak(item, checkins);
                const targetStreak = item.details?.targetStreak;
                const reminderTime = item.details?.reminderTime;
                const area = item.areaId ? areaMap.get(item.areaId) : null;
                const goal = item.parentGoalId ? goalMap.get(item.parentGoalId) : null;
                const isMilestone = MILESTONES.includes(streak) && checked;
                const comparison = habitWeekComparison(item.id, checkins);
                const unit = item.details?.unit;
                const checkinDetails = getCheckinDetails(item.id, todayISO(), checkins);

                return (
                  <article
                    key={item.id}
                    className={`habit-card ${checked ? "checked" : ""} ${isMilestone ? "milestone" : ""
                      }`}
                    data-item-id={item.id}
                  >
                    <div className="habit-card-top">
                      <button
                        className="habit-check"
                        onClick={() => handleClick(item, checked)}
                        aria-label={checked ? "Uncheck" : "Check in"}
                      >
                        {checked && <Check size={14} />}
                      </button>
                      <div className="habit-card-body">
                        <strong>
                          <span className="habit-emoji-inline">{emoji}</span>
                          <Link
                            to={`/item/${item.id}`}
                            className="habit-title-link"
                          >
                            {item.title}
                          </Link>
                          {reminderTime && (
                            <em className="habit-time-chip">{reminderTime}</em>
                          )}
                          {area && (
                            <em
                              className={`habit-area-chip tone-${area.color}-soft`}
                            >
                              {area.name}
                            </em>
                          )}
                          {goal && (
                            <em
                              className="task-goal-chip"
                              title={`Goal: ${goal.title}`}
                            >
                              {goal.title}
                            </em>
                          )}
                        </strong>
                        <span className="habit-meta-row">
                          <TrendingUp size={13} />
                          <span>
                            {streak} day streak
                            {targetStreak && targetStreak > 0 && (
                              <em className="habit-target">/ {targetStreak}</em>
                            )}
                          </span>

                          {comparison.lastWeek > 0 && (
                            <em
                              className={`habit-comparison ${comparison.delta > 0
                                ? "up"
                                : comparison.delta < 0
                                  ? "down"
                                  : "flat"
                                }`}
                              title={`This week: ${comparison.thisWeek} · Last week: ${comparison.lastWeek}`}
                            >
                              {comparison.delta > 0
                                ? `↑${comparison.delta}`
                                : comparison.delta < 0
                                  ? `↓${Math.abs(comparison.delta)}`
                                  : "→ same"}
                            </em>
                          )}

                          {checked &&
                            unit &&
                            checkinDetails?.unitCount !== undefined && (
                              <em className="habit-unit-badge">
                                {checkinDetails.unitCount}/{unit.target}{" "}
                                {unit.name}
                              </em>
                            )}
                        </span>
                      </div>
                      <button
                        className={`row-icon ${item.isPinned ? "active" : ""}`}
                        onClick={() =>
                          onPatch(item.id, { isPinned: !item.isPinned })
                        }
                        aria-label="Pin"
                      >
                        <Pin size={14} />
                      </button>
                    </div>
                    <HabitHeatmap
                      habitId={item.id}
                      checkins={checkins}
                      days={30}
                      habit={item}
                    />
                  </article>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── GoalCard ──────────────────────────

function GoalCard({ goal, items, areaMap, onPatch }) {
  const details = goal.details ?? {};
  const progress = Number(details.progress ?? 0);
  const milestones = details.milestones ?? [];
  const milestonesDone = milestones.filter((m) => m.done).length;
  const nextMilestone = milestones.find((m) => !m.done);
  const area = goal.areaId ? areaMap.get(goal.areaId) : null;
  const linkedTasks = items.filter(
    (i) => i.parentGoalId === goal.id && i.type === "task" && !i.isArchived,
  );
  const linkedHabits = items.filter(
    (i) => i.parentGoalId === goal.id && i.type === "habit" && !i.isArchived,
  );
  const targetDate = goal.dueDate;
  const daysUntil = targetDate ? dateDistance(targetDate) : null;

  return (
    <Link to={`/item/${goal.id}`} className="goal-card">
      <div className="goal-card-top">
        <div className="goal-card-top-left">
          <StatusPill
            tone={
              goal.status === "paused"
                ? "warm"
                : goal.status === "achieved"
                  ? "success"
                  : "dark"
            }
          >
            {goal.status}
          </StatusPill>
          {area && (
            <span className={`goal-area-chip tone-${area.color}-soft`}>
              {area.name}
            </span>
          )}
        </div>
        <button
          className={`row-icon ${goal.isPinned ? "active" : ""}`}
          onClick={(e) => {
            e.preventDefault();
            onPatch(goal.id, { isPinned: !goal.isPinned });
          }}
          aria-label="Pin"
        >
          <Pin size={14} />
        </button>
      </div>

      <h4>{goal.title}</h4>
      {details.why && <p className="goal-why">{details.why}</p>}

      {nextMilestone && (
        <div className="goal-next-milestone">
          <span className="goal-next-label">Next:</span>{" "}
          {nextMilestone.text || nextMilestone.label}
        </div>
      )}

      <div className="goal-meta-row">
        {targetDate && (
          <span className="goal-meta">
            {daysUntil !== null && daysUntil >= 0
              ? `${daysUntil} days left`
              : daysUntil !== null && daysUntil < 0
                ? `${Math.abs(daysUntil)} days past`
                : displayDate(targetDate)}
          </span>
        )}
        {milestones.length > 0 && (
          <span className="goal-meta">
            {milestonesDone}/{milestones.length} milestones
          </span>
        )}
        {linkedTasks.length + linkedHabits.length > 0 && (
          <span className="goal-meta">
            {linkedTasks.length > 0 && `${linkedTasks.length} tasks`}
            {linkedTasks.length > 0 && linkedHabits.length > 0 && " · "}
            {linkedHabits.length > 0 && `${linkedHabits.length} habits`}
          </span>
        )}
      </div>

      <div className="goal-progress-wrap">
        <ProgressBar value={progress} showLabel />
        <ProgressSparkline goalId={goal.id} variant="small" />
      </div>
    </Link>
  );
}

// ─── Empty state helpers ──────────────────────────

function emptyStateTitle(tab) {
  const map = {
    today: "A free day.",
    week: "Empty week ahead.",
    overdue: "Nothing overdue.",
    someday: "Someday list is clear.",
    waiting: "Not waiting on anyone.",
    completed: "Nothing completed yet.",
    all: "No active tasks.",
  };
  return map[tab] ?? "Nothing here.";
}

function emptyStateCopy(tab) {
  const map = {
    today: "Add what you'd like to make happen.",
    week: "Nothing due in the next 7 days.",
    overdue: "You're all caught up.",
    someday: "Move active tasks here when they're not for now.",
    waiting: "Tasks marked as waiting show up here.",
    completed: "Complete a task and it'll appear here.",
    all: "Your task backlog is empty.",
  };
  return map[tab] ?? "";
}