import { motion } from "framer-motion";
import {
  Archive,
  CalendarDays,
  Check,
  Clock,
  Pin,
  Repeat,
  Target,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { dateDistance, displayDate, isComplete } from "../../lib/utils";

const RECURRENCE_LABEL = {
  daily: "daily",
  weekly: "weekly",
  monthly: "monthly",
  yearly: "yearly",
};

export default function TaskRow({
  item,
  onPatch,
  onArchive,
  showArea,
  areaMap,
  goalMap,
  onContextMenu,
}) {
  const done = isComplete(item);
  const dist = dateDistance(item.dueDate);
  const [pulse, setPulse] = useState(false);

  const priority = item.details?.priority ?? "normal";
  const timeOfDay = item.details?.timeOfDay;
  const isWaiting = item.status === "waiting";
  const area = showArea && item.areaId && areaMap ? areaMap.get(item.areaId) : null;
  const goal = item.parentGoalId && goalMap ? goalMap.get(item.parentGoalId) : null;

  async function handleCheck() {
    if (!done) {
      setPulse(true);
      window.setTimeout(() => setPulse(false), 500);
    }
    // Delay the API call slightly so the strikethrough plays first
    await new Promise((r) => setTimeout(r, 350));
    await onPatch(item.id, { status: done ? "active" : "done" });
    setPulse(false);
  }

  function handleContextMenu(e) {
    if (!onContextMenu) return;
    e.preventDefault();
    onContextMenu(e.clientX, e.clientY, item);
  }

  return (
    <div
      className={`task-row ${done ? "is-complete" : ""} ${isWaiting ? "is-waiting" : ""} priority-${priority}`}
      data-item-id={item.id}
      onContextMenu={handleContextMenu}
    >
      {/* Priority dot */}
      <span
        className={`priority-dot priority-dot-${priority}`}
        title={`Priority: ${priority}`}
      />

      {/* Check circle */}
      <motion.button
        className={`check-circle ${pulse ? "pulse" : ""}`}
        onClick={handleCheck}
        aria-label={done ? "Mark active" : "Mark complete"}
        whileTap={{ scale: 0.85 }}
        transition={{ duration: 0.1 }}
      >
        {done && <Check size={13} />}
      </motion.button>

      {/* Title area */}
      <div className="task-main">
        <div className="task-title-row">
          {/* Area indicator */}
          {area && (
            <span
              className={`task-area-chip tone-${area.color}-soft`}
              title={`Area: ${area.name}`}
            >
              {area.name}
            </span>
          )}

          {/* Goal chip (Round 6) */}
          {goal && (
            <span className="task-goal-chip" title={`Goal: ${goal.title}`}>
              <Target size={9} />
              {goal.title}
            </span>
          )}

          <Link to={`/item/${item.id}`} className="task-title-link">
            {item.title}
          </Link>

          {/* Recurrence badge */}
          {item.recurrence && (
            <span className="task-badge task-badge-recur" title="Recurring">
              <Repeat size={9} />
              {RECURRENCE_LABEL[item.recurrence]}
              {item.recurrenceInterval > 1 && ` ×${item.recurrenceInterval}`}
            </span>
          )}

          {/* Time of day chip */}
          {timeOfDay && timeOfDay !== "anytime" && (
            <span className="task-badge task-badge-tod">{timeOfDay}</span>
          )}

          {/* Scheduled specific time */}
          {item.scheduledTime && (
            <span className="task-badge task-badge-time">
              <Clock size={9} />
              {item.scheduledTime}
            </span>
          )}

          {/* Waiting for */}
          {isWaiting && item.waitingFor && (
            <span className="task-badge task-badge-waiting">
              waiting on {item.waitingFor}
            </span>
          )}
        </div>
        {item.note && <small>{item.note}</small>}
      </div>

      {/* Due date chip */}
      {item.dueDate && (
        <span
          className={
            dist !== null && dist <= 1
              ? "due-chip urgent"
              : dist !== null && dist < 0
                ? "due-chip overdue"
                : "due-chip"
          }
        >
          <CalendarDays size={12} />
          {dist === 0
            ? "Today"
            : dist === 1
              ? "Tomorrow"
              : dist === -1
                ? "Yesterday"
                : dist !== null && dist < 0
                  ? `${Math.abs(dist)}d ago`
                  : displayDate(item.dueDate)}
        </span>
      )}

      {/* Actions */}
      <button
        className={`row-icon ${item.isPinned ? "active" : ""}`}
        onClick={() => onPatch(item.id, { isPinned: !item.isPinned })}
        aria-label={item.isPinned ? "Unpin" : "Pin"}
      >
        <Pin size={14} />
      </button>
      {onArchive && (
        <button
          className="row-icon"
          onClick={() => onArchive(item.id)}
          aria-label="Archive"
        >
          <Archive size={14} />
        </button>
      )}
    </div>
  );
}