"use client";

import { MoreHorizontal, Plus, Sparkles } from "lucide-react";
import { personal, parseHeadline, todaysQuote } from "@/lib/personal";

type Props = {
  onNewGoal?: () => void;
};

export default function FocusCard({ onNewGoal }: Props) {
  const config = personal.focusCard;

  // Photo mode
  if (config.mode === "photo" && config.photoUrl) {
    return (
      <section
        className="focus-card focus-card-photo"
        style={{ backgroundImage: `url(${config.photoUrl})` }}
      >
        <div className="focus-photo-overlay">
          <div className="focus-top">
            <span>{`YOUR FOCUS`}</span>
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

  // Goal mode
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