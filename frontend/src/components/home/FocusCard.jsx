import { MoreHorizontal, Plus, Sparkles, Target } from "lucide-react";
import { Link } from "react-router-dom";
import { personal, parseHeadline, todaysQuote, getFocusedGoalId } from "../../lib/personal";
import ProgressBar from "../shared/ProgressBar";

export default function FocusCard({ onNewGoal, items = [] }) {
  const config = personal.focusCard;

  // ── Priority order: pinned goal → configured mode ──
  const focusedGoalId = getFocusedGoalId();
  const focusedGoal = focusedGoalId
    ? items.find((i) => i.id === focusedGoalId && i.type === "goal" && !i.isArchived)
    : null;

  // If a goal is pinned as focus → show it
  if (focusedGoal) {
    const d = focusedGoal.details ?? {};
    const progress = Number(d.progress ?? 0);
    return (
      <section className="focus-card focus-card-goal">
        <div className="focus-top">
          <span>YOUR FOCUS · GOAL</span>
          <Link
            to={`/item/${focusedGoal.id}`}
            aria-label="Open goal"
            className="focus-top-link"
          >
            <MoreHorizontal size={18} />
          </Link>
        </div>
        <div className="focus-curve" />

        <div className="focus-goal-body">
          <Target size={16} className="focus-goal-icon" />
          <h3>{focusedGoal.title}</h3>
          {d.why && <p className="focus-goal-why">{d.why}</p>}
          <div className="focus-goal-progress">
            <ProgressBar value={progress} tone="acid" size="thin" />
            <small>{progress}% · {focusedGoal.status}</small>
          </div>
        </div>

        <div className="focus-bottom">
          <span>
            <Sparkles size={14} /> pinned as focus
          </span>
          {onNewGoal && (
            <button onClick={onNewGoal} aria-label="Add another goal">
              <Plus size={16} />
            </button>
          )}
        </div>
      </section>
    );
  }

  // Photo mode
  if (config.mode === "photo" && config.photoUrl) {
    return (
      <section
        className="focus-card focus-card-photo"
        style={{ backgroundImage: `url(${config.photoUrl})` }}
      >
        <div className="focus-photo-overlay">
          <div className="focus-top">
            <span>YOUR FOCUS</span>
            <MoreHorizontal size={18} />
          </div>
          {config.photoCaption && (
            <p className="focus-photo-caption">
              <i>{config.photoCaption}</i>
            </p>
          )}
        </div>
      </section>
    );
  }

  // Goal mode (from personal.js — configured text)
  if (config.mode === "goal") {
    return (
      <section className="focus-card">
        <div className="focus-top">
          <span>YOUR FOCUS</span>
          <MoreHorizontal size={18} />
        </div>
        <div className="focus-curve" />
        <p>
          {parseHeadline(config.goalHeadline).map((part, i) => {
            if (part.newline) return <br key={i} />;
            if (part.italic) return <i key={i}>{part.text}</i>;
            return <span key={i}>{part.text}</span>;
          })}
        </p>
        <div className="focus-bottom">
          <span>
            <Sparkles size={14} /> {config.goalCaption}
          </span>
          {onNewGoal && (
            <button onClick={onNewGoal} aria-label="Add goal">
              <Plus size={16} />
            </button>
          )}
        </div>
      </section>
    );
  }

  // Quotes mode (default)
  const quote = todaysQuote();
  return (
    <section className="focus-card">
      <div className="focus-top">
        <span>TODAY&apos;S REMINDER</span>
        <MoreHorizontal size={18} />
      </div>
      <div className="focus-curve" />
      <p>
        {parseHeadline(quote).map((part, i) => {
          if (part.newline) return <br key={i} />;
          if (part.italic) return <i key={i}>{part.text}</i>;
          return <span key={i}>{part.text}</span>;
        })}
      </p>
      <div className="focus-bottom">
        <span>
          <Sparkles size={14} /> rotates daily · {personal.focusCard.quotes.length} in library
        </span>
        {onNewGoal && (
          <button onClick={onNewGoal} aria-label="Add goal">
            <Plus size={16} />
          </button>
        )}
      </div>
    </section>
  );
}