import { ChevronDown, ChevronRight, Loader2, Send, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import AiSuggestionCard from "./AiSuggestionCard";

const API_URL = import.meta.env.VITE_API_URL;

// ─── Lightweight markdown-ish renderer ─────────────
// Handles: **bold**, *italic*, `code`, ```code blocks```, • bullets, numbered lists, line breaks
function renderAiText(text) {
  if (!text) return null;

  const blocks = text.split(/\n\n+/);

  return blocks.map((block, bi) => {
    // Code block
    if (block.startsWith("```")) {
      const code = block.replace(/^```\w*\n?/, "").replace(/```$/, "");
      return (
        <pre key={bi} className="ai-code-block">
          <code>{code}</code>
        </pre>
      );
    }

    // Check if it's a list block (all lines start with • or - or number.)
    const lines = block.split("\n");
    const isBulletList = lines.every(
      (l) => /^[\s]*[•\-–]\s/.test(l) || l.trim() === "",
    );
    const isNumberedList = lines.every(
      (l) => /^[\s]*\d+[.)]\s/.test(l) || l.trim() === "",
    );

    if (isBulletList) {
      return (
        <ul key={bi} className="ai-bullet-list">
          {lines
            .filter((l) => l.trim())
            .map((l, li) => (
              <li key={li}>{renderInline(l.replace(/^[\s]*[•\-–]\s*/, ""))}</li>
            ))}
        </ul>
      );
    }

    if (isNumberedList) {
      return (
        <ol key={bi} className="ai-numbered-list">
          {lines
            .filter((l) => l.trim())
            .map((l, li) => (
              <li key={li}>
                {renderInline(l.replace(/^[\s]*\d+[.)]\s*/, ""))}
              </li>
            ))}
        </ol>
      );
    }

    // Regular paragraph — render inline formatting per line
    return (
      <div key={bi} className="ai-paragraph">
        {lines.map((line, li) => (
          <p key={li}>{renderInline(line)}</p>
        ))}
      </div>
    );
  });
}

// Inline formatting: **bold**, *italic*, `code`
function renderInline(text) {
  if (!text) return null;

  const parts = [];
  let remaining = text;
  let key = 0;

  while (remaining.length > 0) {
    // Inline code
    const codeMatch = remaining.match(/^(.*?)`([^`]+)`(.*)$/s);
    if (codeMatch) {
      if (codeMatch[1]) parts.push(<span key={key++}>{renderInline(codeMatch[1])}</span>);
      parts.push(<code key={key++} className="ai-inline-code">{codeMatch[2]}</code>);
      remaining = codeMatch[3];
      continue;
    }

    // Bold
    const boldMatch = remaining.match(/^(.*?)\*\*(.+?)\*\*(.*)$/s);
    if (boldMatch) {
      if (boldMatch[1]) parts.push(<span key={key++}>{boldMatch[1]}</span>);
      parts.push(<strong key={key++}>{boldMatch[2]}</strong>);
      remaining = boldMatch[3];
      continue;
    }

    // Italic (single *)
    const italicMatch = remaining.match(/^(.*?)\*(.+?)\*(.*)$/s);
    if (italicMatch) {
      if (italicMatch[1]) parts.push(<span key={key++}>{italicMatch[1]}</span>);
      parts.push(<em key={key++}>{italicMatch[2]}</em>);
      remaining = italicMatch[3];
      continue;
    }

    // No more formatting found
    parts.push(<span key={key++}>{remaining}</span>);
    break;
  }

  return parts;
}

// ─── Component ─────────────

export default function AiInlinePanel({
  section,
  contextType,
  itemId = null,
  title = "AI Assistant",
  suggestions = [],
  tone = "violet",
  sidebar = false,
}) {
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [suggestionsCollapsed, setSuggestionsCollapsed] = useState(false);
  const messagesEndRef = useRef(null);

  // Load conversation history on first expand
  useEffect(() => {
    if (!expanded || historyLoaded) return;

    async function loadHistory() {
      try {
        const params = new URLSearchParams({
          section,
          contextType,
          ...(itemId && { itemId: String(itemId) }),
        });
        const res = await fetch(`${API_URL}/ai/daybook/conversation?${params}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setMessages(
            (data.messages ?? []).map((m) => ({
              role: m.role,
              content: m.content,
              timestamp: m.timestamp,
            })),
          );
        }
      } catch {}
      setHistoryLoaded(true);
    }

    loadHistory();
  }, [expanded, historyLoaded, section, contextType, itemId]);

    useEffect(() => {
    const container = messagesEndRef.current?.parentElement;
    if (container) {
      // Smooth animated scroll instead of instant jump
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, loading]);

  async function sendMessage(text = null) {
    const messageText = text ?? input.trim();
    if (!messageText || loading) return;

    setInput("");
    setError(null);

    const userMsg = {
      role: "user",
      content: messageText,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/ai/daybook/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: messageText,
          section,
          contextType,
          itemId: itemId || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "AI request failed");
      }

      const data = await res.json();

      const assistantMsg = {
        role: "assistant",
        content: data.reply,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err.message || "Something went wrong");
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }

  async function clearConversation() {
    try {
      await fetch(`${API_URL}/ai/daybook/conversation`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section,
          contextType,
          itemId: itemId || undefined,
        }),
      });
      setMessages([]);
      setHistoryLoaded(false);
    } catch {}
  }

  const hasMessages = messages.length > 0;

  return (
    <section className={`ai-inline-panel ai-tone-${tone} ${sidebar ? "ai-sidebar-mode" : ""} ${expanded ? "is-expanded" : ""}`}>
      <button
        className="ai-panel-header"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="ai-panel-header-left">
          <Sparkles size={14} className="ai-panel-icon" />
          <span className="ai-panel-title">{title}</span>
          {hasMessages && !expanded && (
            <em className="ai-panel-badge">
              {messages.length} msg{messages.length === 1 ? "" : "s"}
            </em>
          )}
        </div>
        {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>

      {expanded && (
        <div className="ai-panel-body">
          {/* Quick suggestions — ALWAYS visible, collapsible */}
          {suggestions.length > 0 && (
            <div className="ai-suggestions">
              <button
                className="ai-suggestions-toggle"
                onClick={() => setSuggestionsCollapsed(!suggestionsCollapsed)}
              >
                <small className="ai-suggestions-label">Quick actions</small>
                {suggestionsCollapsed ? (
                  <ChevronRight size={11} />
                ) : (
                  <ChevronDown size={11} />
                )}
              </button>
              {!suggestionsCollapsed && (
                <div className="ai-suggestions-grid">
                  {suggestions.map((s, i) => (
                    <AiSuggestionCard
                      key={i}
                      label={s.label}
                      icon={s.icon}
                      tone={tone}
                      onClick={() => sendMessage(s.prompt)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Messages */}
          {hasMessages && (
            <div className="ai-messages">
              {messages.map((msg, i) => (
                <div key={i} className={`ai-message ai-message-${msg.role}`}>
                  <div className="ai-message-content">
                    {msg.role === "assistant"
                      ? renderAiText(msg.content)
                      : <p>{msg.content}</p>}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="ai-message ai-message-assistant ai-message-loading">
                  <Loader2 size={14} className="spin" />
                  <span>Thinking…</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}

          {error && (
            <div className="ai-panel-error">
              <span>⚠️ {error}</span>
              <button onClick={() => setError(null)}>Dismiss</button>
            </div>
          )}

          {/* Input */}
          <div className="ai-input-bar">
            <textarea
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                // Auto-resize: reset height then set to scrollHeight
                e.target.style.height = "auto";
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                  // Reset height after send
                  e.target.style.height = "auto";
                }
              }}
              placeholder="Ask anything…"
              disabled={loading}
              rows={1}
            />
            <button
              className="ai-send-btn"
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
              title="Send (Enter)"
            >
              <Send size={14} />
            </button>
          </div>

          {hasMessages && (
            <div className="ai-panel-footer">
              <button className="ai-clear-btn" onClick={clearConversation}>
                <Trash2 size={11} /> Clear history
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}