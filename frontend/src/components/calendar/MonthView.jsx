import { useMemo } from "react";
import { addDays, isToday, itemsOnDate, mondayOf, monthLabel, toIso } from "../../lib/calendar";
import { sectionConfigs } from "../../lib/sections";

// Build a 6×7 grid of days for the month view.
// Starts on the Monday of the week containing the 1st.
function buildMonthGrid(anchorIso) {
  const anchor = new Date(`${anchorIso}T00:00:00`);
  const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const gridStart = mondayOf(toIso(firstOfMonth));

  const days = [];
  for (let i = 0; i < 42; i++) {
    days.push(addDays(gridStart, i));
  }
  return days;
}

export default function MonthView({ anchorDate, items, onSelectDate }) {
  const days = useMemo(() => buildMonthGrid(anchorDate), [anchorDate]);
  const currentMonth = new Date(`${anchorDate}T00:00:00`).getMonth();

  // Count events per day
  const dayCounts = useMemo(() => {
    const map = new Map();
    for (const date of days) {
      const events = itemsOnDate(items, date);
      map.set(date, events);
    }
    return map;
  }, [days, items]);

  const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <div className="cal-month-view">
      <div className="cal-month-weekdays">
        {weekdayLabels.map((label) => (
          <div key={label} className="cal-month-weekday">
            {label}
          </div>
        ))}
      </div>

      <div className="cal-month-grid">
        {days.map((date) => {
          const events = dayCounts.get(date) ?? [];
          const dayObj = new Date(`${date}T00:00:00`);
          const inMonth = dayObj.getMonth() === currentMonth;
          const today = isToday(date);
          // Preview first 3 events + count of remainder
          const preview = events.slice(0, 3);
          const remainder = events.length - preview.length;

          return (
            <button
              key={date}
              className={`cal-month-cell ${!inMonth ? "is-outside" : ""} ${today ? "is-today" : ""}`}
              onClick={() => onSelectDate(date)}
            >
              <div className="cal-month-cell-head">
                <span className="cal-month-day-num">{dayObj.getDate()}</span>
                {events.length > 0 && (
                  <span className="cal-month-count">{events.length}</span>
                )}
              </div>

              <div className="cal-month-events">
                {preview.map((event) => {
                  const config = sectionConfigs[event.section];
                  const tone = config?.tone ?? "slate";
                  return (
                    <div
                      key={event.id}
                      className={`cal-month-event tone-${tone}-bg`}
                      title={event.title}
                    >
                      {event.title}
                    </div>
                  );
                })}
                {remainder > 0 && (
                  <div className="cal-month-more">+{remainder} more</div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}