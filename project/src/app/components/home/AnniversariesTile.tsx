"use client";

import { Calendar, ChevronRight } from "lucide-react";
import { personal, daysUntilAnniversary, yearsPassed } from "@/lib/personal";
import { displayDate } from "@/lib/utils";

export default function AnniversariesTile() {
  if (personal.anniversaries.length === 0) return null;

  // Compute next occurrence for each, sort ascending, keep top 4
  const enriched = personal.anniversaries
    .map((a) => {
      const daysUntil = daysUntilAnniversary(a.date, a.yearly !== false);
      const years = a.yearly !== false ? yearsPassed(a.date) : null;
      return { ...a, daysUntil, years };
    })
    .filter((a) => a.daysUntil !== null)
    .sort((a, b) => (a.daysUntil ?? 999) - (b.daysUntil ?? 999))
    .slice(0, 4);

  if (enriched.length === 0) return null;

  return (
    <section className="anniv-tile card-shell">
      <div className="panel-head compact">
        <div>
          <span className="eyebrow">Marked in time</span>
          <h2>Anniversaries</h2>
        </div>
        <Calendar size={16} />
      </div>

      <div className="anniv-list">
        {enriched.map((a, i) => {
          const days = a.daysUntil!;
          const upcoming = days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
          const isSoon = days <= 7;
          return (
            <div key={i} className={`anniv-row ${isSoon ? "is-soon" : ""}`}>
              <span className="anniv-emoji">{a.emoji ?? "·"}</span>
              <div>
                <strong>{a.label}</strong>
                <small>
                  {upcoming}
                  {a.yearly !== false && a.years !== null && a.years > 0 && (
                    <em> · {a.years + (days === 0 ? 0 : 1)} years</em>
                  )}
                  {a.yearly === false && a.years !== null && a.years > 0 && (
                    <em> · {a.years} years ago</em>
                  )}
                </small>
              </div>
              <ChevronRight size={13} className="anniv-chev" />
            </div>
          );
        })}
      </div>
    </section>
  );
}