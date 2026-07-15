"use client";

import { useEffect, useRef } from "react";
import type { HubItem } from "@/lib/types";
import { habitCheckedToday, todayISO } from "@/lib/utils";
import type { HabitCheckin } from "@/lib/types";

type Props = {
  habits: HubItem[];
  checkins: HabitCheckin[];
  onRemind: (habit: HubItem) => void;
};

// Watches the clock and fires reminders for habits with reminderTime set.
// Only fires once per habit per day, and only when app is open (in-app reminders).
export default function ReminderWatcher({ habits, checkins, onRemind }: Props) {
  const firedToday = useRef<Set<string>>(new Set());
  const currentDay = useRef<string>(todayISO());

  useEffect(() => {
    function tick() {
      const nowDay = todayISO();
      if (nowDay !== currentDay.current) {
        // New day — reset
        firedToday.current.clear();
        currentDay.current = nowDay;
      }

      const now = new Date();
      const currentHM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

      for (const habit of habits) {
        const reminderTime = (habit.details as { reminderTime?: string })?.reminderTime;
        if (!reminderTime) continue;

        const key = `${habit.id}:${nowDay}`;
        if (firedToday.current.has(key)) continue;

        // Fire if we're at or past the reminder time AND habit isn't checked in yet today
        if (currentHM >= reminderTime && !habitCheckedToday(habit.id, checkins)) {
          firedToday.current.add(key);
          onRemind(habit);
        }
      }
    }

    tick(); // initial run
    const interval = window.setInterval(tick, 60_000); // every minute
    return () => window.clearInterval(interval);
  }, [habits, checkins, onRemind]);

  return null;
}