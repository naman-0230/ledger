import { ChevronDown, ChevronRight, Loader2, RefreshCw, Send, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import AiSuggestionCard from "./AiSuggestionCard";

const API_URL = import.meta.env.VITE_API_URL;

/**
 * Inline AI panel embedded within detail pages.
 *
 * Props:
 * - section: "grow" | "hobbies" | "travel"
 * - contextType: "skill" | "knowledge" | "vocabulary" | "cooking" | "flashcard" | "hobby" | "trip"
 * - itemId: number (optional — null for section-level chats)
 * - title: display title for the panel header
 * - suggestions: [{ label, icon?, prompt }] — quick-action buttons
 * - tone: CSS tone for styling (default "violet")
 */
export default function AiInlinePanel({
  section,
  contextType,
  itemId = null,
  title = "AI Coach",
  suggestions = [],
  tone = "violet",
}) {
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState([]); // local display state
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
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
      } catch {
        // Silent — start fresh
      }
      setHistoryLoaded(true);
    }

    loadHistory();
  }, [expanded, historyLoaded, section, contextType, itemId]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text = null) {
    const messageText = text ?? input.trim();
    if (!messageText || loading) return;

    setInput("");
    setError(null);

    // Optimistic add user message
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
      // Remove the optimistic user message on error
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
    } catch {
      // Silent
    }
  }

  const hasMessages = messages.length > 0;

  return (
    <section className={`ai-inline-panel ai-tone-${tone}`}>
      {/* ─── Header (always visible) ─── */}
      <button
        className="ai-panel-header"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="ai-panel-header-left">
          <Sparkles size={14} className="ai-panel-icon" />
          <span className="ai-panel-title">{title}</span>
          {hasMessages && !expanded && (
            <em className="ai-panel-badge">
              {messages.length} messages
            </em>
          )}
        </div>
        {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>

      {/* ─── Expanded content ─── */}
      {expanded && (
        <div className="ai-panel-body">
          {/* Quick-action suggestions */}
          {suggestions.length > 0 && messages.length === 0 && (
            <div className="ai-suggestions">
              <small className="ai-suggestions-label">Quick actions</small>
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
            </div>
          )}

          {/* Message history */}
          {hasMessages && (
            <div className="ai-messages">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`ai-message ai-message-${msg.role}`}
                >
                  <div className="ai-message-content">
                    {msg.content.split("\n").map((line, j) => (
                      <p key={j}>{line}</p>
                    ))}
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

          {/* Error */}
          {error && (
            <div className="ai-panel-error">
              <span>⚠️ {error}</span>
              <button onClick={() => setError(null)}>Dismiss</button>
            </div>
          )}

          {/* Input bar */}
          <div className="ai-input-bar">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Ask anything about this item…"
              disabled={loading}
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

          {/* Footer actions */}
          {hasMessages && (
            <div className="ai-panel-footer">
              <button
                className="ai-clear-btn"
                onClick={clearConversation}
                title="Clear conversation history"
              >
                <Trash2 size={11} /> Clear history
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}