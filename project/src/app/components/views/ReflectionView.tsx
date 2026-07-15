"use client";

import { Calendar, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { HubItem } from "@/lib/types";
import { MOOD_OPTIONS, REFLECTION_PROMPTS } from "@/lib/constants";
import { displayDate } from "@/lib/utils";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import SectionIntro from "../shared/SectionIntro";

type Props = {
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
};

export default function ReflectionView({ items, onAdd, onEdit }: Props) {
  const reflections = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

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
        <AddButton section="reflection" onClick={() => onAdd("weekly review")} label="Begin this week" />
      </section>

      {/* Past reflections */}
      <section className="section-card">
        <div className="section-card-head">
          <h3>Past reflections</h3>
          <small>{reflections.length} entries</small>
        </div>

        {reflections.length ? (
          <div className="reflection-list">
            {reflections.map((r) => {
              const d = r.details as {
                wentWell?: string;
                drained?: string;
                carryForward?: string;
                mood?: number;
              };
              const moodInfo = MOOD_OPTIONS.find((m) => m.value === d.mood);
              const preview = (d.wentWell || d.drained || d.carryForward || "").slice(0, 140);

              return (
                <Link key={r.id} href={`/item/${r.id}`} className="reflection-entry">
                  <div className="reflection-date">
                    <Calendar size={13} />
                    <span>{displayDate(r.createdAt.slice(0, 10), { month: "long", day: "numeric", year: "numeric" })}</span>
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
                    {preview && <p>{preview}{preview.length >= 140 && "…"}</p>}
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