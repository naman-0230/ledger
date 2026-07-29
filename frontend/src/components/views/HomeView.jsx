import { Link } from "react-router-dom";
import {
  CalendarDays,
  Check,
  ChevronRight,
  PackageCheck,
  Pin,
  Plus,
} from "lucide-react";

import WeeklyDigestTile from "../home/WeeklyDigestTile";
import AnniversariesTile from "../home/AnniversariesTile";
import FocusCard from "../home/FocusCard";
import RitualsTile from "../home/RitualsTile";
import ManifestoTile from "../home/ManifestoTile";
import FinanceAlertCard from "../home/FinanceAlertCard";
import AddButton from "../shared/AddButton";
import QuickAdd from "../shared/QuickAdd";
import TaskRow from "../shared/TaskRow";

import { personal, parseHeadline, personalizedGreeting } from "../../lib/personal";
import { sectionConfigs } from "../../lib/sections";
import {
  dateDistance,
  displayDate,
  habitCheckedToday,
  habitStreak,
  isComplete,
  titleCase,
  todayISO,
} from "../../lib/utils";
import { BACKUP_REMINDER_DAYS } from "../../lib/constants";

export default function HomeView({
  items,
  checkins,
  daysSinceExport,
  onQuickAdd,
  onAdd,
  onPatch,
  onArchive,
  onCheckin,
  onView,
  onExport,
}) {
  // ─── Data slicing ──────────────────────────

  const today = todayISO();

  // Tasks with today's context
  const allTasks = items.filter((i) => i.section === "plan" && i.type === "task");

  // Today's tasks = due today OR overdue (still relevant today)
  const todaysTasks = allTasks
    .filter((t) => {
      if (isComplete(t)) return false; // don't count done in "today" view
      if (!t.dueDate) return false;
      const days = dateDistance(t.dueDate);
      return days !== null && days <= 0; // due today or earlier
    })
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  // Tasks completed today (for count only)
  const completedToday = allTasks.filter((t) => {
    if (!isComplete(t)) return false;
    // Match on updatedAt = today
    return t.updatedAt.slice(0, 10) === today;
  });

  const todayCount = todaysTasks.length + completedToday.length;
  const todayDone = completedToday.length;
  const todayPct = todayCount > 0 ? (todayDone / todayCount) * 100 : 0;

  // Habits
  const habits = items.filter((i) => i.section === "plan" && i.type === "habit");

  // Pinned (any section)
  const pinned = items.filter((i) => i.isPinned).slice(0, 6);

  // Upcoming — group by time window
  const upcomingItems = items
    .filter((i) => {
      if (i.section === "plan" && i.type === "task") return false; // tasks shown separately
      const d = dateDistance(i.dueDate);
      return d !== null && d >= 0 && d <= 30;
    })
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  const upcomingGroups = {
    today: upcomingItems.filter((i) => dateDistance(i.dueDate) === 0),
    tomorrow: upcomingItems.filter((i) => dateDistance(i.dueDate) === 1),
    thisWeek: upcomingItems.filter((i) => {
      const d = dateDistance(i.dueDate);
      return d !== null && d >= 2 && d <= 7;
    }),
    later: upcomingItems.filter((i) => {
      const d = dateDistance(i.dueDate);
      return d !== null && d > 7;
    }),
  };
  const hasUpcoming = upcomingItems.length > 0;

  const backupWarn =
    daysSinceExport !== null && daysSinceExport >= BACKUP_REMINDER_DAYS;

  return (
    <div className="home-view">
      {/* Quick-add bar */}
      <div className="home-quickadd-wrap">
        <QuickAdd onSubmit={onQuickAdd} />
      </div>

      <RitualsTile />
      <WeeklyDigestTile items={items} checkins={checkins} />
      <ManifestoTile />

      {/* Welcome header */}
      <div className="home-welcome">
        <div>
          <span className="eyebrow">{personalizedGreeting()}</span>
          <h1>
            {parseHeadline(personal.homeHeadline).map((part, i) => {
              if (part.newline) return <br key={i} />;
              if (part.italic) return <i key={i}>{part.text}</i>;
              return <span key={i}>{part.text}</span>;
            })}
          </h1>
          <p>{personal.homeSubtitle}</p>
        </div>
        <div className="welcome-orb">
          <span>01</span>
          <i />
        </div>
      </div>

      <div className="home-grid">
        {/* Today's tasks + habits */}
        <section className="today-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Today&apos;s orbit</span>
              <h2>Make the day count.</h2>
            </div>
            <AddButton
              section="plan"
              onClick={() => onAdd("plan", "task")}
              compact
            />
          </div>

          {/* Today-only completion */}
          {todayCount > 0 && (
            <div className="completion-line">
              <span>
                {todayDone} of {todayCount} today
              </span>
              <div>
                <i style={{ width: `${todayPct}%` }} />
              </div>
            </div>
          )}

          <div className="task-list">
            {todaysTasks.length > 0 ? (
              todaysTasks
                .slice(0, 5)
                .map((item) => (
                  <TaskRow
                    key={item.id}
                    item={item}
                    onPatch={onPatch}
                    onArchive={onArchive}
                  />
                ))
            ) : todayCount > 0 ? (
              <p className="muted-inline">
                Everything done for today. Nice.
              </p>
            ) : (
              <p className="muted-inline">
                No tasks scheduled for today. Add one, or enjoy the space.
              </p>
            )}
          </div>

          {/* Habits */}
          {habits.length > 0 && (
            <div className="habit-compact">
              <div>
                <span className="eyebrow">Daily rituals</span>
                <button onClick={() => onAdd("plan", "habit")}>
                  Add habit <Plus size={12} />
                </button>
              </div>
              {habits.slice(0, 3).map((habit) => {
                const checked = habitCheckedToday(habit.id, checkins);
                const emoji = habit.details?.emoji ?? "•";
                return (
                  <button
                    key={habit.id}
                    className={`habit-line ${checked ? "checked" : ""}`}
                    onClick={() => onCheckin(habit.id)}
                  >
                    <span>
                      <i>{checked && <Check size={12} />}</i>
                      <em className="habit-emoji-inline">{emoji}</em>
                      {habit.title}
                    </span>
                    <em>{habitStreak(habit.id, checkins)} day streak</em>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Focus card */}
        <FocusCard onNewGoal={() => onAdd("plan", "goal")} />

        {/* Conditional finance alert */}
        <FinanceAlertCard items={items} onView={onView} />

        {/* Upcoming — grouped by urgency */}
        {hasUpcoming && (
          <section className="upcoming-card card-shell">
            <div className="panel-head compact">
              <div>
                <span className="eyebrow">On the horizon</span>
                <h2>Due soon</h2>
              </div>
              <CalendarDays size={17} />
            </div>

            <div className="upcoming-groups">
              {upcomingGroups.today.length > 0 && (
                <UpcomingGroup label="Today" items={upcomingGroups.today} urgent />
              )}
              {upcomingGroups.tomorrow.length > 0 && (
                <UpcomingGroup label="Tomorrow" items={upcomingGroups.tomorrow} />
              )}
              {upcomingGroups.thisWeek.length > 0 && (
                <UpcomingGroup label="This week" items={upcomingGroups.thisWeek} />
              )}
              {upcomingGroups.later.length > 0 && (
                <UpcomingGroup label="Later" items={upcomingGroups.later} muted />
              )}
            </div>
          </section>
        )}

        {/* Pinned — only if any pinned */}
        {pinned.length > 0 && (
          <section className="pinned-card card-shell">
            <div className="panel-head compact">
              <div>
                <span className="eyebrow">Keep close</span>
                <h2>Pinned notes</h2>
              </div>
              <Pin size={16} />
            </div>
            <div className="pin-list">
              {pinned.map((item) => {
                const config = sectionConfigs[item.section];
                const tone = config?.tone ?? "slate";
                return (
                  <Link key={item.id} to={`/item/${item.id}`} className="pin-link">
                    <span className={`pin-dot pin-dot-${tone}`} />
                    <span>
                      <strong>{item.title}</strong>
                      <small>
                        {personal.sectionLabels[item.section]?.trim() ||
                          titleCase(item.section)}{" "}
                        · {item.type}
                      </small>
                    </span>
                    <ChevronRight size={14} />
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <AnniversariesTile />
      </div>

      {/* Backup reminder banner */}
      {backupWarn && (
        <div className="backup-banner">
          <PackageCheck size={16} />
          <span>
            It&apos;s been <strong>{daysSinceExport} days</strong> since your last backup.
            Your finance and vault data especially benefit from a fresh export.
          </span>
          <button onClick={() => onExport()}>Export now</button>
        </div>
      )}
    </div>
  );
}

// ─── UpcomingGroup ──────────────────────────

function UpcomingGroup({ label, items, urgent, muted }) {
  return (
    <div className={`upcoming-group ${urgent ? "urgent" : ""} ${muted ? "muted" : ""}`}>
      <div className="upcoming-group-label">{label}</div>
      {items.map((item) => {
        const config = sectionConfigs[item.section];
        const tone = config?.tone ?? "slate";
        return (
          <Link key={item.id} to={`/item/${item.id}`} className="upcoming-link">
            <span className={`date-tile date-tile-${tone}`}>
              <b>{displayDate(item.dueDate, { day: "2-digit" })}</b>
              <small>{displayDate(item.dueDate, { month: "short" })}</small>
            </span>
            <span>
              <strong>{item.title}</strong>
              <small>
                {personal.sectionLabels[item.section]?.trim() ||
                  titleCase(item.section)}{" "}
                · {item.type}
              </small>
            </span>
            <ChevronRight size={15} />
          </Link>
        );
      })}
    </div>
  );
}