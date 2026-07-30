import { useEffect, useState } from "react";
import { Calendar, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { MOOD_OPTIONS, REFLECTION_PROMPTS } from "../../lib/constants";
import { displayDate } from "../../lib/utils";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";

export default function ReflectionView({ items, onAdd, onEdit }) {
  const reflections = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const [areaStats, setAreaStats] = useState(null);

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/reflection/stats?period=week`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((data) => setAreaStats(data))
      .catch(() => { });
  }, []);
  return (
    <>
      <SectionIntro
        eyebrow="A private page"
        title="Look back and notice more."
        section="reflection"
        onAdd={() => onAdd("weekly review")}
        actionLabel="New reflection"
      />

      {/* Prompts preview banner */}
      <section className="reflection-prompts-banner">
        <div>
          <span className="eyebrow">This week's prompts</span>
          <h2>Three quiet questions.</h2>
        </div>
        <div className="prompt-cards">
          {REFLECTION_PROMPTS.map((prompt, i) => (
            <div key={prompt.key} className="prompt-card">
              <span>0{i + 1}</span>
              <p>{prompt.label}</p>
            </div>
          ))}
        </div>
        <AddButton
          section="reflection"
          onClick={() => onAdd("weekly review")}
          label="Begin this week"
        />
      </section>
      {areaStats && areaStats.breakdown.length > 0 && (
        <section className="section-card reflection-area-breakdown">
          <div className="section-card-head">
            <h3>This week by area</h3>
            <small>What you spent time on</small>
          </div>
          <div className="reflection-area-grid">
            {areaStats.breakdown.map((a) => {
              const total =
                a.tasksCompleted +
                a.habitsCheckedIn +
                a.itemsCreated +
                a.goalsUpdated;
              if (total === 0) return null;
              return (
                <div
                  key={a.areaId ?? "uncat"}
                  className={`reflection-area-card tone-${a.areaColor}-soft`}
                >
                  <div className="reflection-area-card-head">
                    <span className={`area-dot tone-${a.areaColor}-bg`} />
                    <strong>{a.areaName}</strong>
                    <em>{total}</em>
                  </div>
                  <div className="reflection-area-card-body">
                    {a.tasksCompleted > 0 && (
                      <span>{a.tasksCompleted} task{a.tasksCompleted > 1 ? "s" : ""} done</span>
                    )}
                    {a.habitsCheckedIn > 0 && (
                      <span>{a.habitsCheckedIn} habit check-in{a.habitsCheckedIn > 1 ? "s" : ""}</span>
                    )}
                    {a.itemsCreated > 0 && (
                      <span>{a.itemsCreated} new item{a.itemsCreated > 1 ? "s" : ""}</span>
                    )}
                    {a.goalsUpdated > 0 && (
                      <span>{a.goalsUpdated} goal update{a.goalsUpdated > 1 ? "s" : ""}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {/* Past reflections */}
      <section className="section-card">
        <div className="section-card-head">
          <h3>Past reflections</h3>
          <small>{reflections.length} entries</small>
        </div>

        {reflections.length ? (
          <div className="reflection-list">
            {reflections.map((r) => {
              const d = r.details ?? {};
              const moodInfo = MOOD_OPTIONS.find((m) => m.value === d.mood);
              const preview = (d.wentWell || d.drained || d.carryForward || "").slice(0, 140);

              return (
                <Link key={r.id} to={`/item/${r.id}`} className="reflection-entry">
                  <div className="reflection-date">
                    <Calendar size={13} />
                    <span>
                      {displayDate(r.createdAt.slice(0, 10), {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="reflection-body">
                    <div className="reflection-head">
                      <strong>{r.title}</strong>
                      {moodInfo && (
                        <span className="reflection-mood">
                          <em>{moodInfo.emoji}</em> {moodInfo.label}
                        </span>
                      )}
                    </div>
                    {preview && (
                      <p>
                        {preview}
                        {preview.length >= 140 && "…"}
                      </p>
                    )}
                    <div className="reflection-tags">
                      {d.wentWell && <em className="tag-well">✓ went well</em>}
                      {d.drained && <em className="tag-drained">− drained</em>}
                      {d.carryForward && <em className="tag-forward">→ forward</em>}
                    </div>
                  </div>
                  <ChevronRight size={14} className="reflection-chev" />
                </Link>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="A quiet page, waiting."
            copy="Reflection helps you notice patterns you'd otherwise miss."
            section="reflection"
            onAdd={() => onAdd("weekly review")}
          />
        )}
      </section>
    </>
  );
}