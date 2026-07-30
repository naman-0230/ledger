import { Clock, Repeat, Target } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useRef } from "react";
import { minutesToY, parseTime } from "../../lib/calendar";
import { sectionConfigs } from "../../lib/sections";

const DEFAULT_DURATION = 60;
const DRAG_THRESHOLD = 5; // pixels
const LONG_PRESS_MS = 400; // touch: hold this long to start drag

export default function EventBlock({
  item,
  time,
  date,
  hourHeightPx,
  onDragStart,
  isGhost,
  ghostTop,
}) {
  const minutes = parseTime(time);
  const navigate = useNavigate();
  const pressStart = useRef(null);
  const isDragging = useRef(false);
  const longPressTimer = useRef(null);

  if (minutes === null) return null;

  const top =
    isGhost && ghostTop !== undefined ? ghostTop : minutesToY(minutes, hourHeightPx);
  const heightPx = minutesToY(DEFAULT_DURATION, hourHeightPx);

  const config = sectionConfigs[item.section];
  const tone = config?.tone ?? "slate";
  const isHabit = item.type === "habit";
  const isRecurring = Boolean(item.recurrence);
  const isDone = item.status === "done" || item.status === "completed";

  // ─── MOUSE (desktop) ───
  function handleMouseDown(e) {
    if (isGhost) return;
    if (e.button !== 0) return;
    e.stopPropagation();
    pressStart.current = { x: e.clientX, y: e.clientY };
    isDragging.current = false;

    function onMove(ev) {
      if (!pressStart.current) return;
      const dx = ev.clientX - pressStart.current.x;
      const dy = ev.clientY - pressStart.current.y;
      if (Math.hypot(dx, dy) > DRAG_THRESHOLD) {
        isDragging.current = true;
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
        onDragStart?.(item, ev.clientY, date);
      }
    }
    function onUp() {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      if (!isDragging.current) {
        navigate(`/item/${item.id}`);
      }
      pressStart.current = null;
    }
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }

  // ─── TOUCH (mobile) ───
  function handleTouchStart(e) {
    if (isGhost) return;
    if (e.touches.length !== 1) return;

    const t = e.touches[0];
    pressStart.current = { x: t.clientX, y: t.clientY };
    isDragging.current = false;

    // Start long-press timer — after 400ms without movement, enter drag mode
    longPressTimer.current = window.setTimeout(() => {
      // Long press succeeded → start drag mode
      isDragging.current = true;
      // Haptic feedback if supported
      if (navigator.vibrate) navigator.vibrate(20);
      onDragStart?.(item, t.clientY, date);
    }, LONG_PRESS_MS);

    function onTouchMove(ev) {
      if (!pressStart.current) return;
      const tm = ev.touches[0];
      const dx = tm.clientX - pressStart.current.x;
      const dy = tm.clientY - pressStart.current.y;
      // Any significant move BEFORE long-press cancels it (tap-then-scroll)
      if (!isDragging.current && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
        window.clearTimeout(longPressTimer.current);
        longPressTimer.current = null;
        pressStart.current = null;
        document.removeEventListener("touchmove", onTouchMove);
        document.removeEventListener("touchend", onTouchEnd);
      }
    }
    function onTouchEnd() {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);

      if (!isDragging.current) {
        // Short tap → navigate
        navigate(`/item/${item.id}`);
      }
      pressStart.current = null;
    }
    document.addEventListener("touchmove", onTouchMove);
    document.addEventListener("touchend", onTouchEnd);
  }

  return (
    <div
      className={`cal-event tone-${tone}-bg ${isHabit ? "is-habit" : ""} ${
        isDone ? "is-done" : ""
      } ${isGhost ? "is-ghost" : ""}`}
      style={{ top, height: heightPx }}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
      title={`${item.title} · ${time} (drag to move, click to open)`}
    >
      <div className="cal-event-inner">
        <div className="cal-event-time">
          <Clock size={9} /> {time}
          {isRecurring && <Repeat size={9} className="cal-event-recur" />}
          {item.parentGoalId && <Target size={9} />}
        </div>
        <div className="cal-event-title">{item.title}</div>
      </div>
    </div>
  );
}