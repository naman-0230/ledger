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

export default function MonthView({ anchorDate, items, mediaReleases = [], onSelectDate }) {
  const days = useMemo(() => buildMonthGrid(anchorDate), [anchorDate]);
  const currentMonth = new Date(`${anchorDate}T00:00:00`).getMonth();

  // Count events + media releases per day
  const dayCounts = useMemo(() => {
    const map = new Map();
    for (const date of days) {
      const events = itemsOnDate(items, date);
      const releases = mediaReleases.filter((r) => r.date === date);
      map.set(date, { events, releases });
    }
    return map;
  }, [days, items, mediaReleases]);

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
          const { events = [], releases = [] } = dayCounts.get(date) ?? {};
          const dayObj = new Date(`${date}T00:00:00`);
          const inMonth = dayObj.getMonth() === currentMonth;
          const today = isToday(date);
          const totalCount = events.length + releases.length;
          // Preview first 3 combined items (events first, then releases)
          const eventPreview = events.slice(0, 3);
          const remainingSlots = Math.max(0, 3 - eventPreview.length);
          const releasePreview = releases.slice(0, remainingSlots);
          const remainder = totalCount - eventPreview.length - releasePreview.length;

          return (
            <button
              key={date}
              className={`cal-month-cell ${!inMonth ? "is-outside" : ""} ${today ? "is-today" : ""}`}
              onClick={() => onSelectDate(date)}
            >
              <div className="cal-month-cell-head">
                <span className="cal-month-day-num">{dayObj.getDate()}</span>
                {totalCount > 0 && (
                  <span className="cal-month-count">{totalCount}</span>
                )}
              </div>

              <div className="cal-month-events">
                {eventPreview.map((event) => {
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
                {releasePreview.map((release) => {
                  let className = "cal-month-event cal-month-media-release";
                  let prefix = release.type === "next-episode" ? "▶ " : "🔔 ";
                  let title = release.title;

                  if (release.source === "grow" && release.type === "review") {
                    className = "cal-month-event cal-month-grow-review";
                    prefix = "";
                    title = release.title;
                  } else if (release.source === "grow" && release.type === "reminder") {
                    className = "cal-month-event cal-month-grow-reminder";
                    prefix = "";
                    title = release.title;
                    
                  } else if (release.source === "people") {
                    className =
                      release.type === "person-birthday"
                        ? "cal-month-event cal-month-person-birthday"
                        : release.type === "person-anniversary"
                          ? "cal-month-event cal-month-person-anniversary"
                          : "cal-month-event cal-month-person-important";
                    prefix = "";
                    title = release.title;
                  
                  } else if (release.source === "hobbies") {
                    className =
                      release.type === "hobby-recurring"
                        ? "cal-month-event cal-month-hobby-recurring"
                        : "cal-month-event cal-month-hobby-reminder";
                    prefix = "";
                    title = release.title;
                  } else if (release.source === "wishlist") {
                    className =
                      release.type === "wish-expiration"
                        ? "cal-month-event cal-month-wish-expiration"
                        : "cal-month-event cal-month-wish-revisit";
                    prefix = "";
                    title = release.title;
                  }
                  else if (release.source === "travel") {
                    if (release.type === "travel-doc-expiration") {
                      className = "cal-month-event cal-month-travel-doc";
                    } else if (release.type === "travel-itinerary") {
                      className = "cal-month-event cal-month-travel-itin";
                    } else {
                      className = "cal-month-event cal-month-travel-trip";
                    }
                    prefix = "";
                    title = release.title;
                  }
                   else if (release.source === "vault") {
                    className = "cal-month-event cal-month-vault";
                    prefix = "";
                    title = release.title;
                  }
                  return (
                    <div key={release.id} className={className} title={release.subtitle}>
                      {prefix}{title}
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