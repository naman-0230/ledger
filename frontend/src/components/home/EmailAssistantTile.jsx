import { Inbox, ArrowUpRight } from "lucide-react";
import { personal } from "../../lib/personal";

export default function EmailAssistantTile() {
  const cfg = personal.emailAssistant;

  // No URL set → don't render (following our no-placeholder rule)
  if (!cfg?.url) return null;

  return (
    <a
      href={cfg.url}
      target="_blank"
      rel="noreferrer"
      className="email-tile"
    >
      <div className="email-tile-glyph">
        <Inbox size={19} />
      </div>

      <div className="email-tile-body">
        <span className="eyebrow">{cfg.hint || "Inbox"}</span>
        <strong>{cfg.label || "Open your assistant"}</strong>
        <small>Summaries, digests, and drafts in one place.</small>
      </div>

      <ArrowUpRight size={16} className="email-tile-arrow" />
    </a>
  );
}