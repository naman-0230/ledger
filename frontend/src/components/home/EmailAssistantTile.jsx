import { useEffect, useState } from "react";
import { AlertCircle, Mail, Sparkles, ExternalLink } from "lucide-react";
import { personal } from "../../lib/personal";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";
const PULSE_URL = import.meta.env.VITE_PULSE_URL || "https://pulse-pied-eight.vercel.app";

export default function EmailAssistantTile() {

    const config = personal.emailAssistant;
  
  // Guard: don't render if no URL configured
  if (!config?.url) return null;

  
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
          const res = await fetch(`${API_URL}/pulse/summary`);
        if (!res.ok) throw new Error("Failed");
        const data = await res.json();
        setSummary(data);
      } catch (err) {
        console.error("Pulse summary fetch failed:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
    const interval = setInterval(load, 5 * 60 * 1000); // refresh every 5 min
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="tile" style={{ minHeight: 140 }}>
        <div className="tile-header">
          <span className="tile-eyebrow">Pulse</span>
        </div>
        <div style={{ color: "var(--muted)", fontSize: 13 }}>Loading...</div>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="tile" style={{ minHeight: 140 }}>
        <div className="tile-header">
          <span className="tile-eyebrow">Pulse</span>
        </div>
        <div style={{ color: "var(--muted)", fontSize: 13 }}>
          Pulse offline
        </div>
      </div>
    );
  }

  const { urgentCount, unreadCount, todayCount, digest, urgentPreview } = summary;

  return (
    <div className="tile" style={{ minHeight: 140 }}>
      <div
        className="tile-header"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 12,
        }}
      >
        <span className="tile-eyebrow" style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Sparkles size={11} /> Pulse
        </span>
        <a
          href={PULSE_URL}
          target="_blank"
          rel="noreferrer"
          style={{
            fontSize: 11,
            color: "var(--muted)",
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
          }}
        >
          Open <ExternalLink size={10} />
        </a>
      </div>

      {/* Counts */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 8,
          marginBottom: 12,
        }}
      >
        <div>
          <div
            style={{
              fontFamily: "var(--font-serif-custom, serif)",
              fontSize: 22,
              fontWeight: 500,
              color: urgentCount > 0 ? "var(--warn)" : "var(--ink)",
              lineHeight: 1,
            }}
          >
            {urgentCount}
          </div>
          <div style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", marginTop: 2, letterSpacing: "0.08em" }}>
            Urgent
          </div>
        </div>
        <div>
          <div style={{ fontFamily: "var(--font-serif-custom, serif)", fontSize: 22, fontWeight: 500, lineHeight: 1 }}>
            {unreadCount}
          </div>
          <div style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", marginTop: 2, letterSpacing: "0.08em" }}>
            Unread
          </div>
        </div>
        <div>
          <div style={{ fontFamily: "var(--font-serif-custom, serif)", fontSize: 22, fontWeight: 500, lineHeight: 1 }}>
            {todayCount}
          </div>
          <div style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", marginTop: 2, letterSpacing: "0.08em" }}>
            Today
          </div>
        </div>
      </div>

      {/* Digest snippet */}
      {digest?.summary && (
        <div
          style={{
            fontSize: 12,
            color: "var(--ink-2, #2d302f)",
            lineHeight: 1.5,
            padding: "8px 10px",
            background: "var(--soft, #f6f6f3)",
            borderRadius: 8,
            marginBottom: urgentPreview?.length > 0 ? 8 : 0,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {digest.summary}
        </div>
      )}

      {/* Urgent preview */}
      {urgentPreview?.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {urgentPreview.slice(0, 2).map((t) => (
            <a
              key={t.id}
              href={`${PULSE_URL}/thread/${t.id}`}
              target="_blank"
              rel="noreferrer"
              style={{
                fontSize: 11,
                color: "var(--muted)",
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 0",
                textDecoration: "none",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              <AlertCircle size={10} style={{ color: "var(--warn)", flexShrink: 0 }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                {t.from_name || t.from_email}: {t.subject}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}