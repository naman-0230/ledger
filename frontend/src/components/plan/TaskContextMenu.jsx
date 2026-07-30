import {
  ArrowRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Copy,
  PauseCircle,
  Repeat,
  Snowflake,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import ContextMenu from "../shared/ContextMenu";

function daysFromToday(n) {
  const now = new Date();
  now.setDate(now.getDate() + n);
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export default function TaskContextMenu({
  x,
  y,
  task,
  onClose,
  onSnooze,
  onStatus,
  onConvert,
  onDuplicate,
  onArchive,
}) {
  function pick(fn, ...args) {
    fn?.(...args);
    onClose();
  }

  return (
    <ContextMenu x={x} y={y} onClose={onClose}>
      <div className="context-menu-section">
        <div className="context-menu-label">
          <CalendarClock size={11} /> Snooze
        </div>
        <button className="context-menu-item" onClick={() => pick(onSnooze, daysFromToday(1))}>
          <span>Tomorrow</span>
        </button>
        <button className="context-menu-item" onClick={() => pick(onSnooze, daysFromToday(3))}>
          <span>+3 days</span>
        </button>
        <button className="context-menu-item" onClick={() => pick(onSnooze, daysFromToday(7))}>
          <span>Next week</span>
        </button>
        <button className="context-menu-item" onClick={() => pick(onSnooze, null)}>
          <span>Remove date</span>
        </button>
      </div>

      <div className="context-menu-divider" />

      <div className="context-menu-section">
        <div className="context-menu-label">Status</div>
        {task.status !== "someday" && (
          <button className="context-menu-item" onClick={() => pick(onStatus, "someday")}>
            <PauseCircle size={12} />
            <span>Move to Someday</span>
          </button>
        )}
        {task.status !== "waiting" && (
          <button className="context-menu-item" onClick={() => pick(onStatus, "waiting")}>
            <Snowflake size={12} />
            <span>Mark as Waiting</span>
          </button>
        )}
        {(task.status === "someday" || task.status === "waiting") && (
          <button className="context-menu-item" onClick={() => pick(onStatus, "active")}>
            <ArrowRight size={12} />
            <span>Move to Active</span>
          </button>
        )}
      </div>

      <div className="context-menu-divider" />

      <div className="context-menu-section">
        <div className="context-menu-label">Convert to</div>
        <button className="context-menu-item" onClick={() => pick(onConvert, "habit")}>
          <Repeat size={12} />
          <span>Habit</span>
        </button>
        <button className="context-menu-item" onClick={() => pick(onConvert, "goal")}>
          <Target size={12} />
          <span>Goal</span>
        </button>
      </div>

      <div className="context-menu-divider" />

      <button className="context-menu-item" onClick={() => pick(onDuplicate)}>
        <Copy size={12} />
        <span>Duplicate</span>
      </button>
      <button
        className="context-menu-item context-menu-danger"
        onClick={() => pick(onArchive)}
      >
        <Trash2 size={12} />
        <span>Archive</span>
      </button>
    </ContextMenu>
  );
}