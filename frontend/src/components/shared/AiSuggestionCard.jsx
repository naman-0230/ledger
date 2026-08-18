import { Sparkles } from "lucide-react";

/**
 * Renders an AI suggestion as a clickable card.
 * Used inside AiInlinePanel for quick-action suggestions.
 */
export default function AiSuggestionCard({ label, icon, onClick, tone = "violet" }) {
  return (
    <button className={`ai-suggestion-card tone-${tone}-soft`} onClick={onClick}>
      {icon ?? <Sparkles size={13} />}
      <span>{label}</span>
    </button>
  );
}