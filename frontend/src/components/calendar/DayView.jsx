import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import EventBlock from "./EventBlock";
import NowLine from "./NowLine";
import { isToday, itemsOnDate, minutesToY, parseTime, yToMinutes, formatTime } from "../../lib/calendar";

const HOUR_HEIGHT_PX = 60; // 1 hour = 60px vertical
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export default function DayView({ date, items, mediaReleases = [], onScheduleAtTime, onMoveItem, onGrowEventClick }) {
  const gridRef = useRef(null);
  const [drag, setDrag] = useState(null); // { item, startY, currentY }

  // Get all scheduled items for this day
  const dayItems = useMemo(() => {
    const occurring = itemsOnDate(items, date);
    return occurring
      .map((item) => {
        if (item.type === "task" && item.scheduledTime) {
          return { item, time: item.scheduledTime };
        }
        if (item.type === "habit" && item.details?.reminderTime) {
          return { item, time: item.details.reminderTime };
        }
        // Finance items with scheduledTime (rare but possible)
        if (item.section === "finance" && item.scheduledTime) {
          return { item, time: item.scheduledTime };
        }
        return null;
      })
      .filter(Boolean)
      .filter((x) => parseTime(x.time) !== null);
  }, [items, date]);

  // Unscheduled items (task/habit occurring today with no time set)
  const unscheduled = useMemo(() => {
    return itemsOnDate(items, date).filter((item) => {
      // Tasks without specific time
      if (item.type === "task" && !item.scheduledTime) return true;
      // Habits without reminder time
      if (item.type === "habit" && !item.details?.reminderTime) return true;
      // Finance items without specific time (subscriptions, income, expense)
      if (item.section === "finance" && !item.scheduledTime) return true;
      return false;
    });
  }, [items, date]);


  // Media releases for THIS date (read-only, not draggable)
  const releasesToday = useMemo(
    () => mediaReleases.filter((r) => r.date === date),
    [mediaReleases, date],
  );
  // ─── Drag handling ──────────────────────────

  useEffect(() => {
    if (!drag) return;
    function onMove(e) {
      // Support both mouse and touch
      const clientY = e.touches ? e.touches[0]?.clientY : e.clientY;
      if (clientY === undefined) return;
      setDrag((d) => (d ? { ...d, currentY: clientY } : null));
    }
    async function onEnd(e) {
      if (!drag) return;
      const gridRect = gridRef.current?.getBoundingClientRect();
      if (gridRect) {
        const relY = drag.currentY - gridRect.top + gridRef.current.scrollTop;
        const minutes = yToMinutes(relY, HOUR_HEIGHT_PX);
        const time = formatTime(minutes);
        await onMoveItem?.(drag.item, date, time);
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
  }, [drag, date, onMoveItem]);

  function startDrag(item, startY, srcDate) {
    setDrag({ item, startY, currentY: startY, srcDate });
  }

  function handleGridClick(e) {
    // Only fire if user clicked on the grid or an hour row, not on the hour-label column
    if (
      !e.target.classList.contains("cal-grid") &&
      !e.target.classList.contains("cal-hour-row")
    ) {
      return;
    }
    const gridRect = gridRef.current?.getBoundingClientRect();
    if (!gridRect) return;
    const relY = e.clientY - gridRect.top + gridRef.current.scrollTop;
    const minutes = yToMinutes(relY, HOUR_HEIGHT_PX);
    const time = formatTime(minutes);
    onScheduleAtTime?.(date, time);
  }

  // Compute ghost position while dragging
  let ghostTop = null;
  if (drag && gridRef.current) {
    const gridRect = gridRef.current.getBoundingClientRect();
    const relY = drag.currentY - gridRect.top + gridRef.current.scrollTop;
    ghostTop = minutesToY(yToMinutes(relY, HOUR_HEIGHT_PX), HOUR_HEIGHT_PX);
  }

  return (
    <div className="cal-day-view">
      {/* Unscheduled + media releases */}
      {(unscheduled.length > 0 || releasesToday.length > 0) && (
        <div className="cal-unscheduled">
          <div className="cal-unscheduled-label">
            {unscheduled.length > 0 ? "Unscheduled" : "Today"}
          </div>
          <div className="cal-unscheduled-list">
            {unscheduled.map((item) => (
              <span key={item.id} className="cal-unscheduled-pill">
                {item.title}
              </span>
            ))}
            {releasesToday.map((release) => (
              <MediaReleasePill
                key={release.id}
                release={release}
                onGrowClick={onGrowEventClick}
              />
            ))}
          </div>
        </div>
      )}

      <div className="cal-scroll-wrap" ref={gridRef}>
        <div className="cal-hour-column">
          {HOURS.map((h) => (
            <div
              key={h}
              className="cal-hour-label"
              style={{ height: HOUR_HEIGHT_PX }}
            >
              {String(h).padStart(2, "0")}:00
            </div>
          ))}
        </div>

        <div className="cal-grid" onClick={handleGridClick}>
          {HOURS.map((h) => (
            <div
              key={h}
              className="cal-hour-row"
              style={{ height: HOUR_HEIGHT_PX }}
            />
          ))}

          {/* Now line */}
          {isToday(date) && <NowLine hourHeightPx={HOUR_HEIGHT_PX} />}

          {/* Event blocks */}
          {dayItems.map(({ item, time }) => {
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
                ghostTop={isBeingDragged ? ghostTop : undefined}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MediaReleasePill({ release, onGrowClick }) {
  const navigate = useNavigate();

  // Route to appropriate pill by source
  if (release.source === "grow") {
    if (release.type === "review") {
      return (
        <button
          className="cal-grow-review-pill"
          onClick={(e) => {
            e.stopPropagation();
            onGrowClick?.(release);
          }}
          title={release.subtitle}
        >
          <span className="cal-grow-review-icon">📖</span>
          <span className="cal-grow-review-title">{release.title.replace("📖 ", "")}</span>
          <span className="cal-grow-review-subtitle">{release.subtitle}</span>
        </button>
      );
    }
    if (release.type === "reminder") {
      return (
        <button
          className="cal-grow-reminder-pill"
          onClick={(e) => {
            e.stopPropagation();
            if (release.itemId) navigate(`/item/${release.itemId}`);
          }}
          title={release.subtitle}
        >
          <span className="cal-grow-review-icon">🎯</span>
          <span className="cal-grow-review-title">{release.title.replace("🎯 ", "")}</span>
        </button>
      );
    }
  }
  if (release.source === "hobbies") {
    const isRecurring = release.type === "hobby-recurring";
    return (
      <button
        className={`cal-hobby-reminder-pill ${isRecurring ? "is-recurring" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          if (isRecurring) {
            // Recurring → open log-session modal via parent handler
            onGrowClick?.(release);
          } else if (release.itemId) {
            navigate(`/item/${release.itemId}`);
          }
        }}
        title={release.subtitle}
      >
        <span className="cal-grow-review-icon">🎨</span>
        <span className="cal-grow-review-title">
          {release.title.replace("🎨 ", "")}
        </span>
        {isRecurring && <span className="cal-recurring-badge">↻</span>}
      </button>
    );
  }

  if (release.source === "people") {
    const iconMap = {
      "person-birthday": "🎂",
      "person-anniversary": "💝",
      "person-important": "⭐",
    };
    const icon = iconMap[release.type] ?? "👤";
    const titleClean = release.title.replace(/^[🎂💝⭐👤]\s*/, "");

    return (
      <button
        className={`cal-person-event-pill cal-person-${release.type}`}
        onClick={(e) => {
          e.stopPropagation();
          if (release.itemId) navigate(`/item/${release.itemId}`);
        }}
        title={release.subtitle}
      >
        <span className="cal-person-icon">{icon}</span>
        <span className="cal-person-title">{titleClean}</span>
        <span className="cal-person-subtitle">{release.subtitle}</span>
      </button>
    );
  }

    if (release.source === "wishlist") {
    const isExpiration = release.type === "wish-expiration";
    const icon = isExpiration ? "⏰" : "🔔";
    const titleClean = release.title.replace(/^[⏰🔔]\s*/, "");

    return (
      <button
        className={`cal-wish-pill ${isExpiration ? "cal-wish-expiration" : "cal-wish-revisit"}`}
        onClick={(e) => {
          e.stopPropagation();
          if (release.itemId) navigate(`/item/${release.itemId}`);
        }}
        title={release.subtitle}
      >
        <span className="cal-wish-icon">{icon}</span>
        <span className="cal-wish-title">{titleClean}</span>
      </button>
    );
  }
  if (release.source === "travel") {
    const iconMap = {
      "travel-trip": "✈️",
      "travel-doc-expiration": "📄",
      "travel-itinerary": "📍",
    };
    const icon = iconMap[release.type] ?? "🧳";
    const titleClean = release.title.replace(/^[✈️📄📍🧳]\s*/, "");
    const className =
      release.type === "travel-doc-expiration"
        ? "cal-travel-pill cal-travel-doc"
        : release.type === "travel-itinerary"
          ? "cal-travel-pill cal-travel-itin"
          : "cal-travel-pill cal-travel-trip";

    return (
      <button
        className={className}
        onClick={(e) => {
          e.stopPropagation();
          if (release.itemId) navigate(`/item/${release.itemId}`);
        }}
        title={release.subtitle}
      >
        <span className="cal-travel-icon">{icon}</span>
        <span className="cal-travel-title">{titleClean}</span>
        {release.subtitle && (
          <span className="cal-travel-subtitle">{release.subtitle}</span>
        )}
      </button>
    );
  }

    if (release.source === "vault") {
    const titleClean = release.title.replace(/^[📄📦🛡️🔐]\s*/, "");
    return (
      <button
        className="cal-vault-pill"
        onClick={(e) => {
          e.stopPropagation();
          if (release.itemId) navigate(`/item/${release.itemId}`);
        }}
        title={release.subtitle}
      >
        <span className="cal-vault-icon">🔐</span>
        <span className="cal-vault-title">{titleClean}</span>
      </button>
    );
  }
  
  // Default: media release pill
  const isEpisode = release.type === "next-episode";
  return (
    <button
      className="cal-media-release-pill"
      onClick={(e) => {
        e.stopPropagation();
        if (release.itemId) navigate(`/item/${release.itemId}`);
      }}
      title={release.subtitle}
    >
      {release.poster && (
        <img src={release.poster} alt="" loading="lazy" />
      )}
      <span className="cal-media-release-icon">{isEpisode ? "▶" : "🔔"}</span>
      <span className="cal-media-release-title">{release.title}</span>
    </button>
  );
}