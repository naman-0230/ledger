import { ArrowRight, BookOpen, Check, Clock, ExternalLink, Flame, Star, Target } from "lucide-react";
import LinkedItemsList from "../../shared/LinkedItemsList";
import ProgressBar from "../../shared/ProgressBar";
import AiInlinePanel from "../../shared/AiInlinePanel";
import {
  averagePracticeQuality,
  daysSinceLastPractice,
  getPracticeLog,
  getTotalPracticeMinutes,
  practiceStreak,
} from "../../../lib/utils";

const LEVEL_LABEL = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export default function SkillDetailBody({ item }) {
  const d = item.details ?? {};
  const progress = Number(d.progress ?? 0);
  const confidence = Number(d.confidence ?? 0);
  const milestones = d.milestones ?? [];
  const roadmap = d.roadmap ?? [];
  const resources = d.resources ?? [];
  const practiceLog = getPracticeLog(item);

  const streak = practiceStreak(item);
  const totalMinutes = getTotalPracticeMinutes(item);
  const totalHours = totalMinutes > 0 ? (totalMinutes / 60).toFixed(1) : null;
  const avgQuality = averagePracticeQuality(item);
  const daysSince = daysSinceLastPractice(item);

  const milestonesDone = milestones.filter((m) => m.done).length;
  const roadmapDone = roadmap.filter((r) => r.done).length;

  return (
    <div className="skill-detail">
      {/* ─── Snapshot: level / category / progress / confidence ─── */}
      <section className="detail-block">
        <h3>Snapshot</h3>
        <div className="skill-snapshot">
          {d.level && (
            <div>
              <span className="detail-label">Level</span>
              <b>{LEVEL_LABEL[d.level] ?? d.level}</b>
            </div>
          )}
          {d.category && (
            <div>
              <span className="detail-label">Category</span>
              <b>{d.category}</b>
            </div>
          )}
          <div>
            <span className="detail-label">Progress</span>
            <b>{progress}%</b>
          </div>
          {confidence > 0 && (
            <div>
              <span className="detail-label">Confidence</span>
              <b className="skill-confidence-stars">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    size={13}
                    fill={n <= confidence ? "currentColor" : "none"}
                    className={n <= confidence ? "on" : "off"}
                  />
                ))}
              </b>
            </div>
          )}
        </div>

        <div className="skill-progress-hero">
          <ProgressBar value={progress} tone="violet" size="normal" />
          <small>
            {progress === 100
              ? "🎉 Mastered!"
              : progress >= 80
                ? "Nearly there"
                : progress >= 50
                  ? "Well on the way"
                  : progress >= 20
                    ? "Building momentum"
                    : "Just getting started"}
          </small>
        </div>
      </section>

      {/* ─── Next action ─── */}
      {d.nextAction && (
        <section className="detail-block skill-next-action">
          <h3>Next action</h3>
          <p className="skill-next-action-text">
            <ArrowRight size={14} /> {d.nextAction}
          </p>
        </section>
      )}

      {/* ─── Practice stats ─── */}
      {(streak > 0 || totalHours || daysSince !== null || avgQuality) && (
        <section className="detail-block">
          <h3>Practice</h3>
          <div className="skill-practice-stats">
            {streak > 0 && (
              <div className="skill-practice-stat">
                <Flame size={14} className="skill-stat-icon-streak" />
                <div>
                  <b>{streak}d</b>
                  <small>current streak</small>
                </div>
              </div>
            )}
            {totalHours && (
              <div className="skill-practice-stat">
                <Clock size={14} />
                <div>
                  <b>{totalHours}h</b>
                  <small>total invested</small>
                </div>
              </div>
            )}
            {daysSince !== null && (
              <div className="skill-practice-stat">
                <div>
                  <b>{daysSince === 0 ? "Today" : `${daysSince}d`}</b>
                  <small>last practiced</small>
                </div>
              </div>
            )}
            {avgQuality && (
              <div className="skill-practice-stat">
                <Star size={14} />
                <div>
                  <b>{avgQuality.toFixed(1)}/5</b>
                  <small>avg session quality</small>
                </div>
              </div>
            )}
            <div className="skill-practice-stat">
              <div>
                <b>{practiceLog.length}</b>
                <small>total sessions</small>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ─── Roadmap ─── */}
      {roadmap.length > 0 && (
        <section className="detail-block">
          <h3>
            Learning roadmap{" "}
            <em className="detail-count">{roadmapDone}/{roadmap.length}</em>
          </h3>
          <ol className="skill-roadmap">
            {roadmap.map((step, i) => (
              <li key={step.id ?? i} className={step.done ? "is-done" : ""}>
                <span className="skill-roadmap-num">{i + 1}</span>
                <span className="skill-roadmap-text">{step.step}</span>
                {step.done && <Check size={12} className="skill-roadmap-check" />}
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* ─── Milestones ─── */}
      {milestones.length > 0 && (
        <section className="detail-block">
          <h3>
            Milestones{" "}
            <em className="detail-count">{milestonesDone}/{milestones.length}</em>
          </h3>
          <ul className="skill-milestones">
            {milestones.map((m, i) => (
              <li key={m.id ?? i} className={m.done ? "is-done" : ""}>
                <span className="skill-milestone-check">
                  {m.done && <Check size={11} />}
                </span>
                <span>{m.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ─── Resources ─── */}
      {(d.link || resources.length > 0) && (
        <section className="detail-block">
          <h3>Resources</h3>
          <div className="skill-resources">
            {d.link && (
              <a
                href={d.link}
                target="_blank"
                rel="noreferrer"
                className="skill-resource skill-resource-primary"
              >
                <ExternalLink size={12} /> Primary link
                <span>{d.link}</span>
              </a>
            )}
            {resources.map((r, i) => {
              const isUrl = /^https?:\/\//.test(r);
              return isUrl ? (
                <a
                  key={i}
                  href={r}
                  target="_blank"
                  rel="noreferrer"
                  className="skill-resource"
                >
                  <ExternalLink size={12} /> {r}
                </a>
              ) : (
                <div key={i} className="skill-resource">
                  <BookOpen size={12} /> {r}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ─── Practice log ─── */}
      {practiceLog.length > 0 && (
        <section className="detail-block">
          <h3>Practice log</h3>
          <div className="skill-practice-log">
            {[...practiceLog]
              .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
              .slice(0, 20)
              .map((entry, i) => (
                <div key={i} className="skill-practice-entry">
                  <div className="skill-practice-entry-date">
                    {entry.date}
                    {entry.durationMinutes && (
                      <em>
                        <Clock size={9} /> {entry.durationMinutes}m
                      </em>
                    )}
                  </div>
                  <div className="skill-practice-entry-body">
                    <p>{entry.note}</p>
                    {entry.quality > 0 && (
                      <span className="skill-practice-entry-quality">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            size={9}
                            fill={n <= entry.quality ? "currentColor" : "none"}
                          />
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            {practiceLog.length > 20 && (
              <p className="detail-muted skill-practice-more">
                + {practiceLog.length - 20} earlier sessions
              </p>
            )}
          </div>
        </section>
      )}

      {/* ─── Note ─── */}
      {item.note && (
        <section className="detail-block">
          <h3>Notes</h3>
          <p className="detail-prose">{item.note}</p>
        </section>
      )}

            {/* ─── AI Coach ─── */}
      <AiInlinePanel
        section="grow"
        contextType="skill"
        itemId={item.id}
        title="AI Skill Coach"
        tone="violet"
        suggestions={[
          {
            label: "Suggest next step",
            prompt: `Based on my current progress (${progress}%) and roadmap, what should I focus on next for "${item.title}"?`,
          },
          {
            label: "Generate roadmap",
            prompt: `Generate a detailed learning roadmap for "${item.title}" at my current level (${d.level ?? "beginner"}).`,
          },
          {
            label: "Suggest milestones",
            prompt: `Based on my progress on "${item.title}", suggest 3-5 specific, achievable milestones I should set.`,
          },
          {
            label: "Resource recommendations",
            prompt: `Recommend specific courses, books, or videos for learning "${item.title}" at the ${d.level ?? "beginner"} level in ${d.category ?? "general"} category.`,
          },
          {
            label: "Practice debrief",
            prompt: `I just finished a practice session for "${item.title}". Help me reflect: What should I focus on improving? What patterns do you see in my practice history?`,
          },
        ]}
      />

      {/* ─── Linked items ─── */}
      <LinkedItemsList itemId={item.id} title="Linked items" />
    </div>
  );
}