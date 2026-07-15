"use client";

import { CheckCircle2, Circle, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { personal, currentTimeOfDay } from "@/lib/personal";
import { lsGet, lsSet, todayISO } from "@/lib/utils";

export default function RitualsTile() {
  const [now, setNow] = useState<"morning" | "afternoon" | "evening" | "night">("afternoon");
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  // Detect time of day, and re-check every 5 minutes
  useEffect(() => {
    function update() {
      setNow(currentTimeOfDay());
    }
    update();
    const interval = window.setInterval(update, 5 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Load today's checked state from localStorage
  useEffect(() => {
    const key = `daybook-rituals-${todayISO()}`;
    const saved = lsGet(key);
    if (saved) {
      try {
        setChecked(JSON.parse(saved));
      } catch {}
    }
  }, []);

  function toggle(id: string) {
    const next = { ...checked, [id]: !checked[id] };
    setChecked(next);
    const key = `daybook-rituals-${todayISO()}`;
    lsSet(key, JSON.stringify(next));
  }

  const isMorning = now === "morning";
  const isEvening = now === "evening";
  const list = isMorning
    ? personal.morningRituals
    : isEvening
      ? personal.eveningRituals
      : [];

  // Don't render outside of morning/evening windows, or if no rituals configured
  if (list.length === 0) return null;
  if (!isMorning && !isEvening) return null;

  const kind = isMorning ? "morning" : "evening";
  const Icon = isMorning ? Sun : Moon;
  const doneCount = list.filter((r) => checked[`${kind}-${r}`]).length;

  return (
    <section className={`rituals-tile rituals-${kind}`}>
      <div className="rituals-head">
        <div className="rituals-icon">
          <Icon size={17} />
        </div>
        <div>
          <span className="eyebrow">{isMorning ? "Good morning" : "Winding down"}</span>
          <h2>{isMorning ? "Start of day" : "End of day"}</h2>
        </div>
        <span className="rituals-count">
          <b>{doneCount}</b>/{list.length}
        </span>
      </div>

      <div className="rituals-list">
        {list.map((ritual) => {
          const id = `${kind}-${ritual}`;
          const done = checked[id];
          return (
            <button
              key={id}
              className={`ritual-row ${done ? "is-done" : ""}`}
              onClick={() => toggle(id)}
            >
              {done ? <CheckCircle2 size={15} /> : <Circle size={15} />}
              <span>{ritual}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}