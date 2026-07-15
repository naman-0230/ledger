"use client";

import { motion } from "framer-motion";
import { Archive, CalendarDays, Check, Pin } from "lucide-react";
import { useState } from "react";
import type { HubItem } from "@/lib/types";
import { dateDistance, displayDate, isComplete } from "@/lib/utils";

type Props = {
  item: HubItem;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
  onArchive?: (id: number) => Promise<void>;
};

export default function TaskRow({ item, onPatch, onArchive }: Props) {
  const done = isComplete(item);
  const dist = dateDistance(item.dueDate);
  const [pulse, setPulse] = useState(false);

  async function handleCheck() {
    if (!done) {
      setPulse(true);
      window.setTimeout(() => setPulse(false), 500);
    }
    await onPatch(item.id, { status: done ? "active" : "done" });
  }

  return (
    <div className={`task-row ${done ? "is-complete" : ""}`}>
      <motion.button
        className={`check-circle ${pulse ? "pulse" : ""}`}
        onClick={handleCheck}
        aria-label={done ? "Mark active" : "Mark complete"}
        whileTap={{ scale: 0.85 }}
        transition={{ duration: 0.1 }}
      >
        {done && <Check size={13} />}
      </motion.button>
      <div className="task-main">
        <span>{item.title}</span>
        {item.note && <small>{item.note}</small>}
      </div>
      {item.dueDate && (
        <span className={dist !== null && dist <= 1 ? "due-chip urgent" : "due-chip"}>
          <CalendarDays size={12} />
          {dist === 0 ? "Today" : dist === 1 ? "Tomorrow" : displayDate(item.dueDate)}
        </span>
      )}
      <button
        className={`row-icon ${item.isPinned ? "active" : ""}`}
        onClick={() => void onPatch(item.id, { isPinned: !item.isPinned })}
        aria-label={item.isPinned ? "Unpin" : "Pin"}
      >
        <Pin size={14} />
      </button>
      {onArchive && (
        <button className="row-icon" onClick={() => void onArchive(item.id)} aria-label="Archive">
          <Archive size={14} />
        </button>
      )}
    </div>
  );
}