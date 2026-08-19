import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import DayView from "./DayView";
import WeekView from "./WeekView";
import MonthView from "./MonthView";
import QuickCreatePopover from "./QuickCreatePopover";
import {
  addDays,
  mondayOf,
  monthLabel,
  prettyDate,
  todayIso,
} from "../../lib/calendar";
import { lsGet, lsSet } from "../../lib/utils";
import { useMediaReleases } from "../../hooks/useMediaReleases";
import { useSetting } from "../../hooks/useSettings";
import { getGrowCalendarEvents } from "../../lib/growCalendar";
import ReviewSessionModal from "../grow/ReviewSessionModal";

const API_URL = import.meta.env.VITE_API_URL;
const LS_MODE_KEY = "daybook-cal-mode";

export default function CalendarShell() {
  const [mode, setMode] = useState(() => lsGet(LS_MODE_KEY) ?? "week");
  const [anchorDate, setAnchorDate] = useState(todayIso());
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [quickCreate, setQuickCreate] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState({});
  const [hobbyLogTarget, setHobbyLogTarget] = useState(null);

  const hobbyRecurringEnabled = useSetting("notif_hobby_recurring", true);

  useEffect(() => lsSet(LS_MODE_KEY, mode), [mode]);

  async function loadItems() {
    setLoading(true);
    try {
      const planRes = await fetch(`${API_URL}/items?section=plan`, { cache: "no-store" });
      const planData = await planRes.json();
      let financeItems = [];
      let mediaItems = [];

      try {
        const financeRes = await fetch(`${API_URL}/items?section=finance`, { cache: "no-store" });
        const financeData = await financeRes.json();
        financeItems = (financeData.items ?? []).filter(
          (i) => i.dueDate && !i.isArchived &&
            (i.type === "subscription" || i.type === "income" || i.type === "expense"),
        );
      } catch {
        console.warn("Could not load finance items for calendar.");
      }

      try {
        const mediaRes = await fetch(`${API_URL}/items?section=media`, { cache: "no-store" });
        const mediaData = await mediaRes.json();
        mediaItems = (mediaData.items ?? []).filter((i) => !i.isArchived);
      } catch {
        console.warn("Could not load media items for calendar.");
      }

      let growItems = [];
      try {
        const growRes = await fetch(`${API_URL}/items?section=grow`, { cache: "no-store" });
        const growData = await growRes.json();
        growItems = (growData.items ?? []).filter((i) => !i.isArchived);
      } catch {
        console.warn("Could not load grow items for calendar.");
      }

      let hobbyItems = [];
      try {
        const hobbyRes = await fetch(`${API_URL}/items?section=hobbies`, { cache: "no-store" });
        const hobbyData = await hobbyRes.json();
        hobbyItems = (hobbyData.items ?? []).filter((i) => !i.isArchived);
      } catch {
        console.warn("Could not load hobby items for calendar.");
      }

            let peopleItems = [];
      try {
        const peopleRes = await fetch(`${API_URL}/items?section=people`, { cache: "no-store" });
        const peopleData = await peopleRes.json();
        peopleItems = (peopleData.items ?? []).filter((i) => !i.isArchived);
      } catch {
        console.warn("Could not load people items for calendar.");
      }
    let wishlistItems = [];
      try {
        const wishRes = await fetch(`${API_URL}/items?section=wishlist`, { cache: "no-store" });
        const wishData = await wishRes.json();
        wishlistItems = (wishData.items ?? []).filter((i) => !i.isArchived);
      } catch {
        console.warn("Could not load wishlist items for calendar.");
      }

      let travelItems = [];
      try {
        const travelRes = await fetch(`${API_URL}/items?section=travel`, { cache: "no-store" });
        const travelData = await travelRes.json();
        travelItems = (travelData.items ?? []).filter((i) => !i.isArchived);
      } catch {
        console.warn("Could not load travel items for calendar.");
      }

      let vaultItems = [];
      try {
        const vaultRes = await fetch(`${API_URL}/items?section=vault`, { cache: "no-store" });
        const vaultData = await vaultRes.json();
        vaultItems = (vaultData.items ?? []).filter((i) => !i.isArchived);
      } catch {
        console.warn("Could not load vault items for calendar.");
      }

     setItems([
        ...(planData.items ?? []),
        ...financeItems,
        ...mediaItems,
        ...growItems,
        ...hobbyItems,
        ...peopleItems,
        ...wishlistItems,
        ...travelItems,
        ...vaultItems,
      ]);
    } catch {
      setToast("Could not load calendar items.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadItems();
  }, []);

  const scheduledItems = useMemo(
    () =>
      items.filter((i) => {
        if (i.isArchived) return false;
        // Tasks with a time or date
        if (i.type === "task" && (i.scheduledTime || i.dueDate)) return true;
        // Habits with reminder time
        if (i.type === "habit" && i.details?.reminderTime) return true;
        // Finance items with dates (subscriptions, income, expense)
        if (i.section === "finance" && i.dueDate) return true;
        return false;
      }),
    [items],
  );

  const timelessHabits = useMemo(
    () =>
      items.filter(
        (i) => i.type === "habit" && !i.details?.reminderTime && !i.isArchived,
      ),
    [items],
  );

  // Media items with release dates (from TMDB) + manual reminders
  const mediaItems = useMemo(
    () => items.filter((i) => i.section === "media" && !i.isArchived),
    [items],
  );
  const { releases: mediaReleases } = useMediaReleases(mediaItems);

  // Include hobbies alongside grow so their reminders reach the calendar helper
    // Rename to reflect it now includes people too
const learningAndPeopleItems = useMemo(
    () =>
      items.filter(
        (i) =>
          !i.isArchived &&
          (i.section === "grow" ||
            i.section === "hobbies" ||
            i.section === "people" ||
            i.section === "wishlist" ||
            i.section === "travel" ||
            i.section === "vault"),
      ),
    [items],
  );
  const growEvents = useMemo(
    () => getGrowCalendarEvents(learningAndPeopleItems),
    [learningAndPeopleItems],
  );

  // Filter out hobby recurring events if the setting is disabled
  const filteredGrowEvents = useMemo(() => {
    if (hobbyRecurringEnabled) return growEvents;
    return growEvents.filter((e) => e.type !== "hobby-recurring");
  }, [growEvents, hobbyRecurringEnabled]);

  // Combine with media releases into one unified "releases" array
  // (existing render code uses mediaReleases; we merge here for compat)
  const allReleases = useMemo(
    () => [...mediaReleases, ...filteredGrowEvents],
    [mediaReleases, filteredGrowEvents],
  );

  function goToday() {
    setAnchorDate(todayIso());
  }

  function prev() {
    if (mode === "day") {
      setAnchorDate(addDays(anchorDate, -1));
    } else if (mode === "week") {
      setAnchorDate(addDays(anchorDate, -7));
    } else {
      // month: back 1 month
      const d = new Date(`${anchorDate}T00:00:00`);
      d.setMonth(d.getMonth() - 1);
      setAnchorDate(d.toISOString().slice(0, 10));
    }
  }

  function next() {
    if (mode === "day") {
      setAnchorDate(addDays(anchorDate, 1));
    } else if (mode === "week") {
      setAnchorDate(addDays(anchorDate, 7));
    } else {
      const d = new Date(`${anchorDate}T00:00:00`);
      d.setMonth(d.getMonth() + 1);
      setAnchorDate(d.toISOString().slice(0, 10));
    }
  }

  const weekStart = mondayOf(anchorDate);

  const headerLabel =
    mode === "day"
      ? prettyDate(anchorDate)
      : mode === "week"
        ? `${monthLabel(anchorDate)} · Week of ${prettyDate(weekStart)}`
        : monthLabel(anchorDate);

  async function moveItem(item, newDate, newTime) {
    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? {
            ...i,
            dueDate: newDate,
            scheduledTime: item.type === "task" ? newTime : i.scheduledTime,
            details:
              item.type === "habit"
                ? { ...i.details, reminderTime: newTime }
                : i.details,
          }
          : i,
      ),
    );

    const patch =
      item.type === "task"
        ? { dueDate: newDate, scheduledTime: newTime }
        : {
          dueDate: newDate,
          details: { ...item.details, reminderTime: newTime },
        };

    try {
      await fetch(`${API_URL}/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
    } catch {
      setToast("Move failed — reloading.");
      await loadItems();
    }
  }

  function scheduleAtTime(date, time) {
    setQuickCreate({ date, time });
  }

  async function submitQuickCreate(title) {
    if (!quickCreate) return;
    const { date, time } = quickCreate;
    try {
      const res = await fetch(`${API_URL}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "plan",
          type: "task",
          title,
          status: "active",
          dueDate: date,
          scheduledTime: time,
        }),
      });
      if (!res.ok) throw new Error();
      setQuickCreate(null);
      await loadItems();
    } catch {
      setToast("Could not create task.");
    }
  }

  function handleGrowEventClick(release) {
    if (release.type === "review") {
      setReviewFilter({ cardIds: release.cardIds ?? [] });
      setReviewOpen(true);
    } else if (release.type === "hobby-recurring") {
      // Open "log a session" modal for this hobby
      const hobbyItem = items.find((i) => i.id === release.itemId);
      if (hobbyItem) setHobbyLogTarget(hobbyItem);
    } else if (release.itemId) {
      window.location.href = `/item/${release.itemId}`;
    }
  }

  async function saveHobbySession(entry) {
    if (!hobbyLogTarget) return;
    const d = hobbyLogTarget.details ?? {};
    const existingLog = d.practiceLog ?? d.progressLog ?? [];
    const newLog = [...existingLog, entry];
    const nextDetails = { ...d, practiceLog: newLog };
    delete nextDetails.progressLog;

    try {
      await fetch(`${API_URL}/items/${hobbyLogTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ details: nextDetails }),
      });
      setHobbyLogTarget(null);
      await loadItems();
    } catch {
      setToast("Could not save session.");
    }
  }

  return (
    <main className="calendar-shell">
      <header className="calendar-header">
        <Link to="/" className="detail-back">
          <ArrowLeft size={15} /> Back to hub
        </Link>

        <div className="calendar-title-row">
          <div>
            <span className="eyebrow">
              <CalendarDays size={12} /> Calendar
            </span>
            <h1>{headerLabel}</h1>
          </div>

          <div className="calendar-controls">
            <button
              className={`calendar-mode-btn ${mode === "day" ? "is-active" : ""}`}
              onClick={() => setMode("day")}
            >
              Day
            </button>
            <button
              className={`calendar-mode-btn ${mode === "week" ? "is-active" : ""}`}
              onClick={() => setMode("week")}
            >
              Week
            </button>
            <button
              className={`calendar-mode-btn ${mode === "month" ? "is-active" : ""}`}
              onClick={() => setMode("month")}
            >
              Month
            </button>

            <div className="calendar-nav">
              <button onClick={prev} aria-label="Previous">
                <ChevronLeft size={15} />
              </button>
              <button onClick={goToday} className="calendar-today-btn">
                Today
              </button>
              <button onClick={next} aria-label="Next">
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>

        <p className="calendar-hint">
          <Clock size={11} /> Click an empty slot to create a task · Click an event to open · Drag to reschedule
        </p>

        {timelessHabits.length > 0 && (
          <div className="cal-timeless-strip">
            <span className="cal-timeless-label">Also today (no set time):</span>
            {timelessHabits.map((h) => (
              <Link
                key={h.id}
                to={`/item/${h.id}`}
                className="cal-timeless-pill"
                title="Habit without reminder time — set one to place it on the grid"
              >
                {h.details?.emoji ?? "🌱"} {h.title}
              </Link>
            ))}
          </div>
        )}
      </header>

      <div className="calendar-body">
        {loading ? (
          <p className="detail-muted" style={{ padding: 40, textAlign: "center" }}>
            Loading calendar…
          </p>
        ) : mode === "day" ? (
          <DayView
            date={anchorDate}
            items={scheduledItems}
            mediaReleases={allReleases}
            onScheduleAtTime={scheduleAtTime}
            onMoveItem={moveItem}
            onGrowEventClick={handleGrowEventClick}
          />
        ) : mode === "week" ? (
          <WeekView
            weekStart={weekStart}
            items={scheduledItems}
            mediaReleases={allReleases}
            onScheduleAtTime={scheduleAtTime}
            onMoveItem={moveItem}
            onGrowEventClick={handleGrowEventClick}
          />
        ) : (
          <MonthView
            anchorDate={anchorDate}
            items={items}
            mediaReleases={allReleases}
            onSelectDate={(date) => {
              setAnchorDate(date);
              setMode("day");
            }}
          />
        )}
      </div>

      {quickCreate && (
        <QuickCreatePopover
          date={quickCreate.date}
          time={quickCreate.time}
          onSubmit={submitQuickCreate}
          onClose={() => setQuickCreate(null)}
        />
      )}

      {toast && (
        <div className="calendar-toast" onClick={() => setToast(null)}>
          {toast}
        </div>
      )}

      <ReviewSessionModal
        open={reviewOpen}
        items={learningAndPeopleItems}
        filter={reviewFilter}
        onClose={() => {
          setReviewOpen(false);
          setReviewFilter({});
        }}
      />

      {hobbyLogTarget && (
        <HobbyLogModal
          hobby={hobbyLogTarget}
          onClose={() => setHobbyLogTarget(null)}
          onSave={saveHobbySession}
        />
      )}
    </main>
  );
}

// ─── Hobby log modal — appears when clicking a recurring hobby event on calendar ───

function HobbyLogModal({ hobby, onClose, onSave }) {
  const [note, setNote] = useState("");
  const [duration, setDuration] = useState("");
  const [quality, setQuality] = useState(0);
  const [saving, setSaving] = useState(false);
    const [cost, setCost] = useState("");

  async function handle(e) {
    e.preventDefault();
    if (!note.trim()) return;
    setSaving(true);
        const entry = {
      date: todayIso(),
      note: note.trim(),
    };
    if (duration) {
      const mins = Number(duration);
      if (Number.isFinite(mins) && mins > 0) entry.durationMinutes = mins;
    }
    if (quality > 0) entry.quality = quality;
    if (cost) {
      const c = Number(cost);
      if (Number.isFinite(c) && c > 0) entry.cost = c;
    }
    await onSave(entry);
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="entry-modal modal-sm modal-tone-rose">
        <header className="modal-head modal-head-rose">
          <div className="modal-tone-accent tone-rose-bg" />
          <div>
            <span className="eyebrow">Log a session</span>
            <h2>{hobby.title}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="modal-body">
          <form onSubmit={handle} className="modal-form">
            <label className="field full">
              <span>What happened?</span>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Quick note about this session"
                autoFocus
              />
            </label>

                       <div className="form-grid">
              <label className="field">
                <span>Duration (min)</span>
                <input
                  type="number"
                  min="0"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="60"
                />
              </label>
              <label className="field">
                <span>Cost (optional)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  placeholder="₹"
                />
              </label>
            </div>

            <div className="field full">
              <span>Quality</span>
              <div className="confidence-stars">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={quality >= n ? "is-active" : ""}
                    onClick={() => setQuality(quality === n ? 0 : n)}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
          </form>
        </div>

        <footer className="modal-actions">
          <button className="btn btn-soft btn-sm" type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={handle}
            disabled={saving || !note.trim()}
          >
            {saving ? "Saving…" : "Log session"}
          </button>
        </footer>
      </div>
    </div>
  );
}