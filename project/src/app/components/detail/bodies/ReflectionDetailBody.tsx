import type { HubItem } from "@/lib/types";
import { MOOD_OPTIONS, REFLECTION_PROMPTS } from "@/lib/constants";

export default function ReflectionDetailBody({ item }: { item: HubItem }) {
  const d = item.details as {
    wentWell?: string;
    drained?: string;
    carryForward?: string;
    mood?: number;
  };

  const moodInfo = MOOD_OPTIONS.find((m) => m.value === d.mood);
  const answers: Record<string, string | undefined> = {
    wentWell: d.wentWell,
    drained: d.drained,
    carryForward: d.carryForward,
  };

  return (
    <div className="reflection-detail">
      {moodInfo && (
        <section className="detail-block reflection-mood-block">
          <span className="detail-label">Mood this week</span>
          <div className="mood-display">
            <span>{moodInfo.emoji}</span>
            <b>{moodInfo.label}</b>
          </div>
        </section>
      )}

      {REFLECTION_PROMPTS.map((prompt) => {
        const answer = answers[prompt.key];
        if (!answer) return null;
        return (
          <section key={prompt.key} className="detail-block reflection-answer-block">
            <span className="detail-label">{prompt.label}</span>
            <p className="detail-prose reflection-prose">{answer}</p>
          </section>
        );
      })}
    </div>
  );
}