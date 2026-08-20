import { Link } from "react-router-dom";
import {
  CalendarDays,
  Check,
  ChevronRight,
  Flag,
  PackageCheck,
  Pin,
  Plus,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useSetting } from "../../hooks/useSettings";

import WeeklyDigestTile from "../home/WeeklyDigestTile";
import MonthlyDigestTile from "../home/MonthlyDigestTile";
import YearlyDigestTile from "../home/YearlyDigestTile";
import FocusCard from "../home/FocusCard";
import HabitTimeBlockTile from "../home/HabitTimeBlockTile";
import ManifestoTile from "../home/ManifestoTile";
import FinanceAlertCard from "../home/FinanceAlertCard";
import UrgentBanner from "../home/UrgentBanner";
import MomentumTile from "../home/MomentumTile";
import ReflectionPromptTile from "../home/ReflectionPromptTile";
import RecentActivityTile from "../home/RecentActivityTile";
import EmailAssistantTile from "../home/EmailAssistantTile";
import AddButton from "../shared/AddButton";
import QuickAdd from "../shared/QuickAdd";
import TaskRow from "../shared/TaskRow";
import AreaBalanceHomeTile from "../home/AreaBalanceHomeTile";
import GoalReviewTile from "../home/GoalReviewTile";
import SomedayReviewTile from "../home/SomedayReviewTile";
import CurrentlyConsumingTile from "../home/CurrentlyConsumingTile";
import ReviewDueTile from "../home/ReviewDueTile";
import CurrentlyLearningTile from "../home/CurrentlyLearningTile";
import UpcomingBirthdaysTile from "../home/UpcomingBirthdaysTile";
import ReachOutTile from "../home/ReachOutTile";
import WishlistNudgesTile from "../home/WishlistNudgesTile";
import UpcomingTripTile from "../home/UpcomingTripTile";
import VaultExpirationTile from "../home/VaultExpirationTile";

import {
  personal,
  parseHeadline,
  dynamicGreeting,
  dynamicSubtitle,
} from "../../lib/personal";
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

// ─── Helpers ──────────────────────────

// Pull the "effective date" from any item — checks multiple fields
function effectiveDate(item) {
  if (item.dueDate) return item.dueDate;
  if (item.details?.startDate) return item.details.startDate;
  if (item.details?.birthday) return nextOccurrenceOfMonthDay(item.details.birthday);
  if (item.details?.anniversary) return nextOccurrenceOfMonthDay(item.details.anniversary);
  return null;
}

function toLocalDay(iso) {
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

// Return next occurrence of a recurring month/day (yearly birthdays / anniversaries)
function nextOccurrenceOfMonthDay(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const month = Number(match[2]);
  const day = Number(match[3]);
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const thisYear = new Date(today.getFullYear(), month - 1, day);
  const next = thisYear >= startOfToday
    ? thisYear
    : new Date(today.getFullYear() + 1, month - 1, day);
  return next.toISOString().slice(0, 10);
}

// ─── Component ──────────────────────────

export default function HomeView({
  items,
  checkins,
  notifications = [],
  daysSinceExport,
  onQuickAdd,
  onAdd,
  onPatch,
  onArchive,
  onCheckin,
  onView,
  onExport,
  onNavigateNotification,
  onOpenReflection,
  onLoadNotifications,
}) {
  const queryClient = useQueryClient();

  // ─── Settings-driven tile visibility ─────
  const showMomentum = useSetting("home_momentum", true);
  const showGoalReview = useSetting("home_goal_review", true);
  const showSomedayReview = useSetting("home_someday_review", true);
  const showAreaBalance = useSetting("home_area_balance", true);
  const showHabitBlock = useSetting("home_habit_block", true);
  const showReflectionPrompt = useSetting("home_reflection_prompt", true);
  const showManifesto = useSetting("home_manifesto", true);
  const showWeeklyDigest = useSetting("home_weekly_digest", true);
  const showMonthlyDigest = useSetting("home_monthly_digest", true);
  const showYearlyDigest = useSetting("home_yearly_digest", true);
  const showUpcomingTrip = useSetting("home_upcoming_trip", true);
  const showBirthdayTile = useSetting("home_birthday_tile", true);
  const showReviewTile = useSetting("home_review_tile", true);
  const showConsumingTile = useSetting("home_consuming_tile", true);
  const showLearningTile = useSetting("home_learning_tile", true);
  const showReachoutTile = useSetting("home_reachout_tile", true);
  const showWishlistNudge = useSetting("home_wishlist_nudge", true);
  const showVaultTile = useSetting("home_vault_tile", true);

  const homeHeadline = useSetting("home_headline", personal.homeHeadline);
  const backupReminderDays = useSetting("backup_reminder_days", 14);

  const today = todayISO();
  const hour = new Date().getHours();

  // ─── Task slicing ──────────────────────────

  const allTasks = items.filter((i) => i.section === "plan" && i.type === "task");

  const overdueTasks = allTasks
    .filter((t) => {
      if (isComplete(t)) return false;
      if (!t.dueDate) return false;
      const days = dateDistance(t.dueDate);
      return days !== null && days < 0;
    })
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  const dueTodayTasks = allTasks.filter((t) => {
    if (isComplete(t)) return false;
    if (!t.dueDate) return false;
    return dateDistance(t.dueDate) === 0;
  });

  const undatedTasks = allTasks
    .filter((t) => !isComplete(t) && !t.dueDate)
    .slice(0, 3);

  const completedToday = allTasks.filter(
    (t) => isComplete(t) && toLocalDay(t.updatedAt) === today,
  );

  // Ring / completion bar = due-today + completed today (overdue is called out separately)
  const todayCount = dueTodayTasks.length + completedToday.length;
  const todayDone = completedToday.length;
  const todayPct = todayCount > 0 ? (todayDone / todayCount) * 100 : 0;

  // ─── Habits ──────────────────────────

  const habits = items.filter((i) => i.section === "plan" && i.type === "habit");
  const habitsChecked = habits.filter((h) => habitCheckedToday(h.id, checkins)).length;

  // ─── Pinned ──────────────────────────

  const pinned = items.filter((i) => i.isPinned).slice(0, 6);

  // ─── Upcoming (Uses effectiveDate & deduplicates from UrgentBanner) ────────

  const urgentItemIds = new Set(
    (notifications || [])
      .filter((n) => n.urgency === "urgent" || n.urgency === "soon")
      .map((n) => n.itemId)
      .filter(Boolean),
  );

  const upcomingRaw = items
    .filter((i) => {
      if (i.section === "plan" && i.type === "task") return false;
      if (i.isArchived) return false;
      if (urgentItemIds.has(i.id)) return false;
      const d = dateDistance(effectiveDate(i));
      return d !== null && d >= 0 && d <= 30;
    })
    .sort((a, b) => {
      const da = effectiveDate(a) ?? "";
      const db = effectiveDate(b) ?? "";
      return da.localeCompare(db);
    });

  // Soft-dedupe: same title + date + type + section → keep first
  const seenUpcoming = new Set();
  const upcomingItems = upcomingRaw.filter((i) => {
    const key = `${(i.title || "").trim().toLowerCase()}|${effectiveDate(i)}|${i.type}|${i.section}`;
    if (seenUpcoming.has(key)) return false;
    seenUpcoming.add(key);
    return true;
  });

  const upcomingGroups = {
    today: upcomingItems.filter((i) => dateDistance(effectiveDate(i)) === 0),
    tomorrow: upcomingItems.filter((i) => dateDistance(effectiveDate(i)) === 1),
    thisWeek: upcomingItems.filter((i) => {
      const d = dateDistance(effectiveDate(i));
      return d !== null && d >= 2 && d <= 7;
    }),
    later: upcomingItems.filter((i) => {
      const d = dateDistance(effectiveDate(i));
      return d !== null && d > 7;
    }),
  };
  const hasUpcoming = upcomingItems.length > 0;

  // ─── Misc ──────────────────────────

  const backupWarn =
    backupReminderDays > 0 &&
    daysSinceExport !== null &&
    daysSinceExport >= backupReminderDays;

  // Mention overdue honestly in subtitle
  const subtitle =
    overdueTasks.length > 0
      ? `${dueTodayTasks.length} due today · ${overdueTasks.length} overdue — start with the oldest.`
      : dynamicSubtitle({
          tasksTotal: todayCount,
          tasksDone: todayDone,
          habitsChecked,
          habitsTotal: habits.length,
          hour,
        });

  return (
    <div className="home-view">
      {/* Quick-add bar */}
      <div className="home-quickadd-wrap">
        <QuickAdd onSubmit={onQuickAdd} />
      </div>

      {/* Urgent things scream */}
      <UrgentBanner
        notifications={notifications}
        onNavigate={onNavigateNotification}
        onRefresh={onLoadNotifications}
      />

      {/* Momentum */}
      {showMomentum && <MomentumTile items={items} checkins={checkins} />}

      {showGoalReview && <GoalReviewTile />}
      {showSomedayReview && <SomedayReviewTile />}
      {showAreaBalance && <AreaBalanceHomeTile />}

      {/* Time-based habit tile */}
      {showHabitBlock && (
        <HabitTimeBlockTile
          habits={habits}
          checkins={checkins}
          onCheckin={onCheckin}
          onAdd={onAdd}
        />
      )}

      {/* Saturday nudge */}
      {showReflectionPrompt && (
        <ReflectionPromptTile items={items} onOpenReflection={onOpenReflection} />
      )}

      {/* Digests — Weekly digest moved UP above welcome header */}
      {showYearlyDigest && <YearlyDigestTile items={items} checkins={checkins} />}
      {showMonthlyDigest && <MonthlyDigestTile items={items} checkins={checkins} />}
      {showWeeklyDigest && <WeeklyDigestTile items={items} checkins={checkins} />}

      {/* Upcoming trip nudge */}
      {showUpcomingTrip && <UpcomingTripTile items={items} onView={onView} />}

      {/* Upcoming birthday nudge */}
      {showBirthdayTile && <UpcomingBirthdaysTile items={items} onView={onView} />}

      {/* Manifesto principle */}
      {showManifesto && <ManifestoTile />}

      {/* Email assistant link */}
      <EmailAssistantTile />

      {/* Welcome header */}
      <div className="home-welcome">
        <div>
          <span className="eyebrow">{dynamicGreeting()}</span>
          <h1>
            {parseHeadline(homeHeadline).map((part, i) => {
              if (part.newline) return <br key={i} />;
              if (part.italic) return <i key={i}>{part.text}</i>;
              return <span key={i}>{part.text}</span>;
            })}
          </h1>
          <p>{subtitle}</p>
        </div>
        <ProgressRing pct={todayPct} count={todayCount} done={todayDone} />
      </div>

      {/* Grid: Column 1 = today-panel, Column 2 = home-right-stack */}
      <div className="home-grid">
        {/* Today panel — tasks + habits */}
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

          {todayCount > 0 && (
            <div className="completion-line">
              <span>
                {todayDone} of {todayCount} due today
              </span>
              <div>
                <i style={{ width: `${todayPct}%` }} />
              </div>
            </div>
          )}

          {overdueTasks.length > 0 && (
            <div className="task-group task-group-overdue">
              <div className="task-group-head">
                <Flag size={11} /> Overdue
              </div>
              {overdueTasks.slice(0, 3).map((item) => (
                <TaskRow
                  key={item.id}
                  item={item}
                  onPatch={onPatch}
                  onArchive={onArchive}
                />
              ))}
            </div>
          )}

          {dueTodayTasks.length > 0 && (
            <div className="task-group">
              <div className="task-group-head">Today</div>
              {dueTodayTasks.map((item) => (
                <TaskRow
                  key={item.id}
                  item={item}
                  onPatch={onPatch}
                  onArchive={onArchive}
                />
              ))}
            </div>
          )}

          {undatedTasks.length > 0 && (
            <div className="task-group task-group-muted">
              <div className="task-group-head">No date · pick when</div>
              {undatedTasks.map((item) => (
                <TaskRow
                  key={item.id}
                  item={item}
                  onPatch={onPatch}
                  onArchive={onArchive}
                />
              ))}
            </div>
          )}

          {overdueTasks.length === 0 &&
            dueTodayTasks.length === 0 &&
            undatedTasks.length === 0 && (
              <p className="muted-inline">
                {todayDone > 0
                  ? "Everything done for today. Nice."
                  : "No tasks scheduled. Add one, or enjoy the space."}
              </p>
            )}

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
                const streak = habitStreak(habit.id, checkins);
                const hasHistory = checkins.some((c) => c.habitId === habit.id);
                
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
                    <em className={streak === 0 && !hasHistory ? "streak-fresh" : ""}>
                      {streak > 0
                        ? `${streak} day streak`
                        : hasHistory
                          ? "0 day streak"
                          : "not started"}
                    </em>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right column stack: clean flex box, zero grid holes */}
        <div className="home-right-stack">
          {/* Focus card — pinned goal aware */}
          <FocusCard items={items} onNewGoal={() => onAdd("plan", "goal")} />

          {/* Finance alerts — only when there's money moving today */}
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
        </div>
      </div>

      {/* People + Wishlist nudges row */}
      {(showReachoutTile || showWishlistNudge) && (
        <div className="home-strips-row">
          {showReachoutTile && (
            <ReachOutTile
              items={items}
              onView={onView}
              onRefresh={() => queryClient.invalidateQueries({ queryKey: ["items"] })}
            />
          )}
          {showWishlistNudge && <WishlistNudgesTile items={items} onView={onView} />}
        </div>
      )}

      {/* Vault expiration nudges */}
      {showVaultTile && (
        <div className="home-strips-full">
          <VaultExpirationTile items={items} onView={onView} />
        </div>
      )}

      {/* Context row 1 — Currently consuming + Currently learning */}
      {(showConsumingTile || showLearningTile) && (
        <div className="home-strips-row">
          {showConsumingTile && <CurrentlyConsumingTile items={items} onView={onView} />}
          {showLearningTile && <CurrentlyLearningTile items={items} onView={onView} />}
        </div>
      )}

      {/* Context row 2 — Daily review */}
      {showReviewTile && (
        <div className="home-strips-full">
          <ReviewDueTile items={items} />
        </div>
      )}

      {/* Recent activity */}
      <div className="home-strips-full">
        <RecentActivityTile items={items} />
      </div>

      {/* Pinned notes */}
      {pinned.length > 0 && (
        <div className="home-strips-full">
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
        </div>
      )}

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

// ─── ProgressRing ──────────────────────────

function ProgressRing({ pct, count, done }) {
  const size = 128;
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div
      className="welcome-orb welcome-orb-ring"
      role="img"
      aria-label={`${done} of ${count} today complete`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--soft-line)"
          strokeWidth={strokeWidth}
        />
        {count > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--acid)"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: "stroke-dashoffset 0.6s ease" }}
          />
        )}
      </svg>
      <div className="welcome-orb-inner">
        {count > 0 ? (
          <>
            <strong>
              {done}
              <span>/{count}</span>
            </strong>
            <small>due today</small>
          </>
        ) : (
          <small>
            quiet
            <br />
            day
          </small>
        )}
      </div>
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
        const date = effectiveDate(item);
        
        // Build the sub-label nicely
        let detailsText = "";
        if (item.details?.leg) detailsText = ` · ${item.details.leg}`;
        else if (item.details?.direction) detailsText = ` · ${item.details.direction}`;
        else if (item.details?.startTime) detailsText = ` · ${item.details.startTime}`;
        else if (item.details?.time) detailsText = ` · ${item.details.time}`;

        return (
          <Link key={item.id} to={`/item/${item.id}`} className="upcoming-link">
            <span className={`date-tile date-tile-${tone}`}>
              <b>{displayDate(date, { day: "2-digit" })}</b>
              <small>{displayDate(date, { month: "short" })}</small>
            </span>
            <span>
              <strong>{item.title}</strong>
              <small>
                {personal.sectionLabels[item.section]?.trim() ||
                  titleCase(item.section)}{" "}
                · {item.type === "person" ? "birthday" : item.type}
                {detailsText}
              </small>
            </span>
            <ChevronRight size={15} />
          </Link>
        );
      })}
    </div>
  );
}