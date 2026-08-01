import { useEffect, useMemo, useRef, useState } from "react";
import EventBlock from "./EventBlock";
import NowLine from "./NowLine";
import {
  formatTime,
  isToday,
  itemsOnDate,
  minutesToY,
  parseTime,
  prettyDate,
  weekDays,
  yToMinutes,
} from "../../lib/calendar";
import { useNavigate } from "react-router-dom";
import { sectionConfigs } from "../../lib/sections";

const HOUR_HEIGHT_PX = 48; // slightly compressed for week view
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export default function WeekView({ weekStart, items, onScheduleAtTime, onMoveItem }) {
  const gridRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const navigate = useNavigate();

  const days = useMemo(() => weekDays(weekStart), [weekStart]);

  // For each day, get its scheduled items
  const dayEvents = useMemo(() => {
    const result = new Map();
    for (const date of days) {
      const occurring = itemsOnDate(items, date);

      // Items with specific times → positioned on the grid
      const timed = occurring
        .map((item) => {
          if (item.type === "task" && item.scheduledTime) {
            return { item, time: item.scheduledTime };
          }
          if (item.type === "habit" && item.details?.reminderTime) {
            return { item, time: item.details.reminderTime };
          }
          return null;
        })
        .filter(Boolean)
        .filter((x) => parseTime(x.time) !== null);

      // Items WITHOUT specific times → shown as all-day items
      const allDay = occurring.filter((item) => {
        if (item.type === "task" && item.scheduledTime) return false;
        if (item.type === "habit" && item.details?.reminderTime) return false;
        return true;
      });

      result.set(date, { timed, allDay });
    }
    // DEBUG — remove after testing
console.log("=== WEEK VIEW DEBUG ===");
for (const [date, data] of result.entries()) {
  if (data.timed.length > 0 || data.allDay.length > 0) {
    console.log(`${date}: ${data.timed.length} timed, ${data.allDay.length} all-day`);
    data.allDay.forEach(i => console.log(`  allDay: ${i.title} (${i.type})`));
    data.timed.forEach(({item}) => console.log(`  timed: ${item.title}`));
  }
}
console.log("Total items passed to WeekView:", items.length);
console.log("Days:", days);
console.log("=======================");

    return result;
  }, [items, days]);

  // Drag handling
  useEffect(() => {
    if (!drag) return;
    function onMove(e) {
      const clientX = e.touches ? e.touches[0]?.clientX : e.clientX;
      const clientY = e.touches ? e.touches[0]?.clientY : e.clientY;
      if (clientY === undefined) return;
      setDrag((d) => (d ? { ...d, currentX: clientX, currentY: clientY } : null));
    }
    async function onEnd() {
      if (!drag) return;
      const columns = gridRef.current?.querySelectorAll(".cal-week-day-col");
      if (columns) {
        let targetDate = null;
        for (const col of columns) {
          const rect = col.getBoundingClientRect();
          if (drag.currentX >= rect.left && drag.currentX < rect.right) {
            targetDate = col.dataset.date;
            break;
          }
        }
        if (targetDate) {
          const gridRect = gridRef.current.getBoundingClientRect();
          const relY = drag.currentY - gridRect.top + gridRef.current.scrollTop;
          const minutes = yToMinutes(relY, HOUR_HEIGHT_PX);
          const time = formatTime(minutes);
          await onMoveItem?.(drag.item, targetDate, time);
        }
      }
      setDrag(null);
    }
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onEnd);
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onEnd);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
    };
  }, [drag, onMoveItem]);

  function startDrag(item, startY, srcDate) {
    setDrag({ item, startY, currentY: startY, currentX: 0, srcDate });
  }

  function handleColumnClick(e, date) {
    if (e.target !== e.currentTarget && !e.target.classList.contains("cal-hour-row")) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const relY = e.clientY - rect.top + gridRef.current.scrollTop;
    const minutes = yToMinutes(relY, HOUR_HEIGHT_PX);
    const time = formatTime(minutes);
    onScheduleAtTime?.(date, time);
  }

  // Ghost position (in the drag column)
  let ghostTop = null;
  if (drag && gridRef.current) {
    const gridRect = gridRef.current.getBoundingClientRect();
    const relY = drag.currentY - gridRect.top + gridRef.current.scrollTop;
    ghostTop = minutesToY(yToMinutes(relY, HOUR_HEIGHT_PX), HOUR_HEIGHT_PX);
  }

  return (
    <div className="cal-week-view">
      {/* Day headers — grid: [hour-spacer] [day 1] [day 2] ... [day 7] */}
      <div className="cal-week-header">
        <div className="cal-week-hour-spacer" />
        {days.map((date) => (
          <div
            key={date}
            className={`cal-week-day-header ${isToday(date) ? "is-today" : ""}`}
          >
            <span className="cal-day-weekday">
              {new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
                weekday: "short",
              })}
            </span>
            <span className="cal-day-num">
              {new Date(`${date}T00:00:00`).getDate()}
            </span>
          </div>
        ))}
      </div>

      {/* Body — same grid, scrolls together */}
      <div className="cal-scroll-wrap">
        <div className="cal-week-body" ref={gridRef}>
          {/* Hour labels column */}
          <div className="cal-hour-column">
            {HOURS.map((h) => (
              <div
                key={h}
                className="cal-hour-label"
                style={{ height: HOUR_HEIGHT_PX }}
              >
                {String(h).padStart(2, "0")}
              </div>
            ))}
          </div>

          {/* 7 day columns */}
          {days.map((date) => {
            const { timed = [], allDay = [] } = dayEvents.get(date) ?? {};
            return (
              <div
                key={date}
                className={`cal-week-day-col ${isToday(date) ? "is-today" : ""}`}
                data-date={date}
                onClick={(e) => handleColumnClick(e, date)}
              >
                {/* All-day items strip */}
                {allDay.length > 0 && (
                  <div className="cal-allday-strip">
                    {allDay.map((item) => (
                      <div
                        key={item.id}
                        className={`cal-allday-pill tone-${(sectionConfigs[item.section]?.tone) ?? "slate"
                          }-bg`}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/item/${item.id}`);
                        }}
                        title={item.title}
                      >
                        {item.title}
                      </div>
                    ))}
                  </div>
                )}

                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="cal-hour-row"
                    style={{ height: HOUR_HEIGHT_PX }}
                  />
                ))}

                {isToday(date) && <NowLine hourHeightPx={HOUR_HEIGHT_PX} />}

                {timed.map(({ item, time }) => {
                  const isBeingDragged = drag?.item?.id === item.id;
                  return (
                    <EventBlock
                      key={`${item.id}-${date}`}
                      item={item}
                      time={time}
                      date={date}
                      hourHeightPx={HOUR_HEIGHT_PX}
                      onDragStart={startDrag}
                      isGhost={isBeingDragged}
                      ghostTop={
                        isBeingDragged && drag?.srcDate === date
                          ? ghostTop
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}