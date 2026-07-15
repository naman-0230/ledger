"use client";
import WeeklyDigestTile from "../home/WeeklyDigestTile";
import { personal, parseHeadline, personalizedGreeting } from "@/lib/personal";
import AnniversariesTile from "../home/AnniversariesTile";
import FocusCard from "../home/FocusCard";
import RitualsTile from "../home/RitualsTile";
import ManifestoTile from "../home/ManifestoTile";
import AnimatedNumber from "../shared/AnimatedNumber";
import {
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronRight,
  ExternalLink,
  MoreHorizontal,
  Music,
  PackageCheck,
  Pin,
  Play,
  Plus,
  Sparkles,
  TrendingUp,
} from "lucide-react";

import Link from "next/link";
import type { HabitCheckin, HubItem, ParsedQuickAdd, SectionKey, View } from "@/lib/types";
import { sectionConfigs } from "@/lib/sections";
import {
  dateDistance,
  displayDate,
  formatMoney,
  habitCheckedToday,
  habitStreak,
  isComplete,
  monthlyBucket,
  titleCase,
} from "@/lib/utils";
import { BACKUP_REMINDER_DAYS } from "@/lib/constants";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import QuickAdd from "../shared/QuickAdd";
import TaskRow from "../shared/TaskRow";

type Props = {
  items: HubItem[];
  checkins: HabitCheckin[];
  daysSinceExport: number | null;
  onQuickAdd: (parsed: ParsedQuickAdd) => Promise<void>;
  onAdd: (section: SectionKey, type?: string) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
  onArchive: (id: number) => Promise<void>;
  onCheckin: (id: number) => Promise<void>;
  onView: (view: View) => void;
  onExport: () => Promise<void>;
};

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
}: Props) {
  const tasks = items
    .filter((i) => i.section === "plan" && i.type === "task")
    .sort((a, b) => Number(isComplete(a)) - Number(isComplete(b)));
  const habits = items.filter((i) => i.section === "plan" && i.type === "habit");
  const news = items.filter((i) => i.section === "news").slice(0, 3);
  const pinned = items.filter((i) => i.isPinned).slice(0, 4);
  const upcoming = items
    .filter((i) => {
      const d = dateDistance(i.dueDate);
      return d !== null && d >= 0 && d <= 21;
    })
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
    .slice(0, 4);

  const music = items
    .filter((i) => i.section === "music" && i.type === "listening" && (i.status === "on repeat" || i.status === "favorite"))
    .slice(0, 3);

  const monthly = monthlyBucket(items.filter((i) => i.section === "finance"), 5);
  const currentMonth = monthly[monthly.length - 1] ?? { income: 0, expense: 0 };
  const maxAmount = Math.max(1, ...monthly.flatMap((m) => [m.income, m.expense]));

  const completed = tasks.filter(isComplete).length;
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(new Date());
  const longDate = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(new Date());

  const backupWarn = daysSinceExport !== null && daysSinceExport >= BACKUP_REMINDER_DAYS;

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
          <span className="eyebrow">
            {personalizedGreeting()}
            {daysSinceExport !== null && (
              <em className={backupWarn ? "backup-note warn" : "backup-note"}>
                <PackageCheck size={11} />
                {daysSinceExport === 0
                  ? "Backed up today"
                  : `Last backup ${daysSinceExport}d ago${backupWarn ? " — export soon" : ""}`}
              </em>
            )}
          </span>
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
            <AddButton section="plan" onClick={() => onAdd("plan", "task")} compact />
          </div>
          <div className="completion-line">
            <span>
              {completed} of {tasks.length || 0} tasks complete
            </span>
            <div>
              <i style={{ width: `${tasks.length ? (completed / tasks.length) * 100 : 0}%` }} />
            </div>
          </div>
          <div className="task-list">
            {tasks.length ? (
              tasks.slice(0, 5).map((item) => (
                <TaskRow key={item.id} item={item} onPatch={onPatch} onArchive={onArchive} />
              ))
            ) : (
              <EmptyState
                title="Nothing pressing."
                copy="A little space is a good thing."
                section="plan"
                onAdd={() => onAdd("plan", "task")}
              />
            )}
          </div>

          <div className="habit-compact">
            <div>
              <span className="eyebrow">Daily rituals</span>
              <button onClick={() => onAdd("plan", "habit")}>
                Add habit <Plus size={12} />
              </button>
            </div>
            {habits.length ? (
              habits.slice(0, 3).map((habit) => {
                const checked = habitCheckedToday(habit.id, checkins);
                const emoji = (habit.details as { emoji?: string })?.emoji ?? "•";
                return (
                  <button
                    key={habit.id}
                    className={`habit-line ${checked ? "checked" : ""}`}
                    onClick={() => void onCheckin(habit.id)}
                  >
                    <span>
                      <i>{checked && <Check size={12} />}</i>
                      <em className="habit-emoji-inline">{emoji}</em>
                      {habit.title}
                    </span>
                    <em>{habitStreak(habit.id, checkins)} day streak</em>
                  </button>
                );
              })
            ) : (
              <p className="muted-inline">Your gentle daily rituals will show up here.</p>
            )}
          </div>
        </section>

        {/* Focus card */}
        <FocusCard onNewGoal={() => onAdd("plan", "goal")} />

        {/* News mini */}
        <section className="news-card card-shell">
          <div className="panel-head compact">
            <div>
              <span className="eyebrow">Signal, not noise</span>
              <h2>News desk</h2>
            </div>
            <button className="text-link" onClick={() => onView("news")}>
              Open <ChevronRight size={14} />
            </button>
          </div>
          {news.length ? (
            <div className="headline-list">
              {news.map((item, index) => (
                <Link key={item.id} href={`/item/${item.id}`} className="headline">
                  <b>0{index + 1}</b>
                  <span>
                    {item.title}
                    <small>{item.note || "Saved headline"}</small>
                  </span>
                  {typeof item.details.link === "string" ? (
                    <ExternalLink size={14} />
                  ) : (
                    <ChevronRight size={14} />
                  )}
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Your signal is clear."
              copy="Save headlines from sources you trust."
              section="news"
              onAdd={() => onAdd("news", "headline")}
            />
          )}
        </section>

        {/* Ledger with real data */}
        <section className="ledger-card">
          <div className="ledger-head">
            <span>MONTHLY PULSE</span>
            <BarChart3 size={17} />
          </div>
          <p>
            <AnimatedNumber
              value={currentMonth.income}
              format={(n) => formatMoney(n.toFixed(2)) ?? "$0"}
            />
            <small>earned this month</small>
          </p>
          <div className="ledger-bars">
            {monthly.map((m, i) => (
              <div key={i} className="ledger-bar-group" title={`${m.label}: +${m.income.toFixed(0)} / -${m.expense.toFixed(0)}`}>
                <i
                  className="bar-income"
                  style={{ height: `${Math.max(6, (m.income / maxAmount) * 100)}%` }}
                />
                <i
                  className="bar-expense"
                  style={{ height: `${Math.max(6, (m.expense / maxAmount) * 100)}%` }}
                />
                <small>{m.label}</small>
              </div>
            ))}
          </div>
          <div className="ledger-foot">
            <span>{formatMoney(currentMonth.expense.toFixed(2))} spent</span>
            <button onClick={() => onView("finance")}>
              Ledger <ArrowUpRight size={13} />
            </button>
          </div>
        </section>

        {/* Music mini */}
        <section className="music-mini card-shell">
          <div className="panel-head compact">
            <div>
              <span className="eyebrow">On repeat</span>
              <h2>Now playing</h2>
            </div>
            <button className="text-link" onClick={() => onView("music")}>
              Open <ChevronRight size={14} />
            </button>
          </div>
          {music.length ? (
            <div className="music-mini-list">
              {music.map((track) => {
                const d = track.details as { artist?: string; spotifyUrl?: string; youtubeUrl?: string };
                return (
                  <div key={track.id} className="music-mini-row">
                    <span className="music-play-glyph">
                      <Play size={11} fill="currentColor" />
                    </span>
                    <div>
                      <strong>{track.title}</strong>
                      <small>{d.artist || "Unknown artist"}</small>
                    </div>
                    <div className="music-mini-links">
                      {d.spotifyUrl && (
                        <a href={d.spotifyUrl} target="_blank" rel="noreferrer" title="Spotify">
                          <Music size={11} />
                        </a>
                      )}
                      {d.youtubeUrl && (
                        <a href={d.youtubeUrl} target="_blank" rel="noreferrer" title="YouTube">
                          <Play size={11} />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="Nothing on repeat."
              copy="Save a song you keep coming back to."
              section="music"
              onAdd={() => onAdd("music", "listening")}
            />
          )}
        </section>

        {/* Upcoming */}
        <section className="upcoming-card card-shell">
          <div className="panel-head compact">
            <div>
              <span className="eyebrow">On the horizon</span>
              <h2>Due soon</h2>
            </div>
            <CalendarDays size={17} />
          </div>
          {upcoming.length ? (
            <div className="upcoming-list">
              {upcoming.map((item) => (
                <Link key={item.id} href={`/item/${item.id}`} className="upcoming-link">
                  <span className="date-tile">
                    <b>{displayDate(item.dueDate, { day: "2-digit" })}</b>
                    <small>{displayDate(item.dueDate, { month: "short" })}</small>
                  </span>
                  <span>
                    <strong>{item.title}</strong>
                    <small>
                      {personal.sectionLabels[item.section]?.trim() || titleCase(item.section)} · {item.type}
                    </small>
                  </span>
                  <ChevronRight size={15} />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Nothing is looming."
              copy="Dates from trips, bills, documents, and plans appear here."
            />
          )}
        </section>

        {/* Pinned */}
        <section className="pinned-card card-shell">
          <div className="panel-head compact">
            <div>
              <span className="eyebrow">Keep close</span>
              <h2>Pinned notes</h2>
            </div>
            <Pin size={16} />
          </div>
          {pinned.length ? (
            <div className="pin-list">
              {pinned.map((item) => (
                <Link key={item.id} href={`/item/${item.id}`} className="pin-link">
                  <span className="pin-dot" />
                  <span>
                    <strong>{item.title}</strong>
                    <small>
                      {personal.sectionLabels[item.section]?.trim() || titleCase(item.section)} · {item.type}
                    </small>
                  </span>
                  <ChevronRight size={14} />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="A little empty by design."
              copy="Pin the things you want to see every day."
            />
          )}
        </section>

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
          <button onClick={() => void onExport()}>Export now</button>
        </div>
      )}
    </div>
  );
}