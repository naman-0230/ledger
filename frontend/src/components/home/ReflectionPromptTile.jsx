import { PencilLine, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { lsGet, lsSet } from "../../lib/utils";

const DISMISSED_KEY = "daybook-reflection-prompt-dismissed";

// Returns the Monday of the current week as ISO YYYY-MM-DD
function currentWeekStart() {
  const d = new Date();
  const day = d.getDay(); // 0 = Sun
  const daysBackToMonday = day === 0 ? 6 : day - 1;
  const monday = new Date(d);
  monday.setDate(d.getDate() - daysBackToMonday);
  monday.setHours(0, 0, 0, 0);
  return monday.toISOString().slice(0, 10);
}

export default function ReflectionPromptTile({ items, onOpenReflection }) {
  const today = new Date();
  const isSaturday = today.getDay() === 6;

  const weekStart = currentWeekStart();
  const [dismissed, setDismissed] = useState(
    () => lsGet(DISMISSED_KEY) === weekStart,
  );

  // Only show on Saturday
  if (!isSaturday) return null;
  if (dismissed) return null;

  // Check if user already reflected this week
  const weekStartIso = new Date(`${weekStart}T00:00:00`).toISOString();
  const alreadyReflected = items.some(
    (i) =>
      i.section === "reflection" &&
      i.type === "weekly review" &&
      i.createdAt >= weekStartIso,
  );

  if (alreadyReflected) return null;

  function dismiss() {
    lsSet(DISMISSED_KEY, weekStart);
    setDismissed(true);
  }

  function openReflection() {
    onOpenReflection();
  }

  return (
    <section className="reflection-prompt-tile">
      <button
        className="reflection-prompt-dismiss"
        onClick={dismiss}
        aria-label="Not this week"
        title="Not this week"
      >
        <X size={13} />
      </button>

      <div className="reflection-prompt-glyph">
        <PencilLine size={17} />
      </div>

      <div className="reflection-prompt-body">
        <span className="eyebrow">Saturday</span>
        <h3>How was your week?</h3>
        <p>Three quiet questions. Two minutes. Future you will thank you.</p>
      </div>

      <button className="reflection-prompt-cta" onClick={openReflection}>
        <Sparkles size={13} /> Reflect
      </button>
    </section>
  );
}