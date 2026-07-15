"use client";

import { ArrowUpRight, Check, ChevronRight, ExternalLink, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import type { HubItem } from "@/lib/types";
import AddButton from "../shared/AddButton";
import EmptyState from "../shared/EmptyState";
import ProgressBar from "../shared/ProgressBar";
import SectionIntro from "../shared/SectionIntro";
import StatusPill from "../shared/StatusPill";

type Props = {
  items: HubItem[];
  onAdd: (type: string) => void;
  onEdit: (item: HubItem) => void;
  onPatch: (id: number, patch: Partial<HubItem>) => Promise<void>;
  onArchive: (id: number) => Promise<void>;
};

export default function GrowView({ items, onAdd, onEdit, onPatch, onArchive }: Props) {
  const skills = items.filter((i) => i.type === "skill");
  const cooking = items.filter((i) => i.type === "cooking");
  const knowledge = items.filter((i) => i.type === "knowledge");
  const vocabulary = items.filter((i) => i.type === "vocabulary");
  const [reviewMode, setReviewMode] = useState(false);
  const reviewWords = reviewMode ? vocabulary.filter((w) => w.status !== "mastered") : vocabulary;

  return (
    <>
      <SectionIntro
        eyebrow="Grow in your own way"
        title="Stay curious. Keep the receipts."
        section="grow"
        onAdd={() => onAdd("skill")}
        actionLabel="Add learning"
      />

      <div className="grow-top-grid">
        {/* Skills */}
        <section className="section-card grow-feature">
          <div className="section-card-head">
            <div>
              <span className="eyebrow">Career & practical</span>
              <h3>Skills atlas</h3>
            </div>
            <AddButton section="grow" onClick={() => onAdd("skill")} compact />
          </div>
          {skills.length ? (
            <div className="skill-grid">
              {skills.map((item) => {
                const d = item.details as { level?: string; progress?: number; link?: string };
                const progress = Number(d.progress ?? 0);
                return (
                  <article key={item.id} className="skill-item" onClick={() => onEdit(item)}>
                    <div>
                      <StatusPill tone={item.status === "know it" ? "success" : "neutral"}>
                        {item.status}
                      </StatusPill>
                      <button
                        className="row-icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onArchive(item.id);
                        }}
                        aria-label="Archive"
                      >
                        <ChevronRight size={14} style={{ transform: "rotate(45deg)" }} />
                      </button>
                    </div>
                    <h4>{item.title}</h4>
                    <p>{item.note || "Add resources, a note, or your next step."}</p>
                    {d.level && <span className="skill-level-chip">{d.level}</span>}
                    <div className="skill-progress-wrap">
                      <ProgressBar value={progress} tone="ink" size="thin" />
                      <small>{progress}% explored</small>
                    </div>
                    {d.link && (
                      <a
                        href={d.link}
                        target="_blank"
                        rel="noreferrer"
                        className="skill-link"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Open resource <ArrowUpRight size={13} />
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="Your atlas begins here."
              copy="Track practical skills, resources, and rough progress."
              section="grow"
              onAdd={() => onAdd("skill")}
            />
          )}
        </section>

        {/* Callout */}
        <section className="grow-callout">
          <span>KNOWLEDGE IS A GARDEN</span>
          <div className="bloom-shape">
            <i />
            <i />
            <i />
          </div>
          <p>
            Learn for no reason
            <br />
            other than <i>wonder.</i>
          </p>
          <button onClick={() => onAdd("knowledge")}>
            Plant a topic <ArrowUpRight size={14} />
          </button>
        </section>
      </div>

      <div className="section-grid grow-bottom-grid">
        {/* Cooking with structured ingredients */}
        <section className="section-card">
          <div className="section-card-head">
            <h3>Recipe book</h3>
            <AddButton section="grow" onClick={() => onAdd("cooking")} compact />
          </div>
          {cooking.length ? (
            <div className="recipe-list">
              {cooking.map((item, i) => {
                const d = item.details as { ingredients?: string[]; method?: string; servings?: number };
                return (
                  <article key={item.id} onClick={() => onEdit(item)} className="recipe-card">
                    <div className="recipe-index">{String(i + 1).padStart(2, "0")}</div>
                    <div className="recipe-body">
                      <div className="recipe-head-row">
                        <h4>{item.title}</h4>
                        <StatusPill tone={item.status === "want to" ? "warm" : "success"}>
                          {item.status}
                        </StatusPill>
                      </div>
                      {d.ingredients && d.ingredients.length > 0 && (
                        <p className="recipe-ingredients">
                          <Sparkles size={11} /> {d.ingredients.slice(0, 4).join(" · ")}
                          {d.ingredients.length > 4 && ` +${d.ingredients.length - 4}`}
                        </p>
                      )}
                      {d.servings && <small>serves {d.servings}</small>}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="What will you cook?"
              copy="Save dishes, ingredients, and the flow that worked."
              section="grow"
              onAdd={() => onAdd("cooking")}
            />
          )}
        </section>

        {/* Vocabulary with review mode */}
        <section className="section-card">
          <div className="section-card-head">
            <div>
              <h3>Vocabulary</h3>
              <small>3 new words a day</small>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                className={reviewMode ? "chip-toggle is-active" : "chip-toggle"}
                onClick={() => setReviewMode(!reviewMode)}
                title="Show only unmastered"
              >
                <RefreshCw size={12} /> Review
              </button>
              <AddButton section="grow" onClick={() => onAdd("vocabulary")} compact />
            </div>
          </div>
          {reviewWords.length ? (
            <div className="word-list">
              {reviewWords.map((word) => {
                const d = word.details as { meaning?: string; pronunciation?: string; example?: string };
                return (
                  <article key={word.id} onClick={() => onEdit(word)} className="word-item">
                    <div>
                      <strong>{word.title}</strong>
                      {d.pronunciation && <em className="pronunciation">{d.pronunciation}</em>}
                      <span>{d.meaning || word.note || "Tap to add meaning."}</span>
                    </div>
                    <button
                      className={word.status === "mastered" ? "mastered" : "word-master"}
                      onClick={(e) => {
                        e.stopPropagation();
                        void onPatch(word.id, { status: word.status === "mastered" ? "learning" : "mastered" });
                      }}
                    >
                      {word.status === "mastered" ? <Check size={14} /> : "Master"}
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={reviewMode ? "All caught up." : "A word a day."}
              copy="Save new words, then revisit the ones that still feel new."
              section="grow"
              onAdd={() => onAdd("vocabulary")}
            />
          )}
        </section>

        {/* Knowledge */}
        <section className="section-card knowledge-card">
          <div className="section-card-head">
            <h3>Curiosity shelf</h3>
            <AddButton section="grow" onClick={() => onAdd("knowledge")} compact />
          </div>
          {knowledge.length ? (
            <div className="knowledge-list">
              {knowledge.map((item) => {
                const d = item.details as { link?: string; threads?: string[] };
                return (
                  <button key={item.id} onClick={() => onEdit(item)}>
                    <span className="knowledge-glyph">✦</span>
                    <span>
                      <strong>{item.title}</strong>
                      <small>
                        {item.note || "A thread to pull when you have time."}
                        {d.threads && d.threads.length > 0 && ` · ${d.threads.length} threads`}
                      </small>
                    </span>
                    {d.link ? <ExternalLink size={13} /> : <ChevronRight size={14} />}
                  </button>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="Follow a thread."
              copy="Astronomy, philosophy, birds — whatever holds your attention."
              section="grow"
              onAdd={() => onAdd("knowledge")}
            />
          )}
        </section>
      </div>
    </>
  );
}