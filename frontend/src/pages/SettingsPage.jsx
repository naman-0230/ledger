import { ArrowLeft, Bot, ChevronRight, Moon, Settings2, Sun, User } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatMoney } from "../lib/utils";
import { personal } from "../lib/personal";

const API_URL = import.meta.env.VITE_API_URL;

export default function SettingsPage() {
  const [aiState, setAiState] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/ai/daybook/usage/state`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setAiState(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <main className="settings-shell">
      <header className="settings-header">
        <Link to="/" className="detail-back">
          <ArrowLeft size={15} /> Back to hub
        </Link>
        <div className="settings-title-row">
          <Settings2 size={18} />
          <h1>Settings</h1>
        </div>
      </header>

      <div className="settings-body">
        {/* ─── Profile section (placeholder) ─── */}
        <section className="settings-section">
          <h2>
            <User size={16} /> Profile
          </h2>
          <div className="settings-card">
            <div className="settings-profile">
              <div className="settings-avatar">
                {personal.avatar.kind === "image" ? (
                  <img src={personal.avatar.value} alt={personal.name} />
                ) : (
                  personal.avatar.value.slice(0, 1).toUpperCase()
                )}
              </div>
              <div>
                <strong>{personal.name}</strong>
                <small>{personal.role}</small>
              </div>
            </div>
            <p className="settings-hint">
              Edit your profile in <code>frontend/src/lib/personal.js</code>
            </p>
          </div>
        </section>

        {/* ─── AI Usage section ─── */}
        <section className="settings-section">
          <h2>
            <Bot size={16} /> AI Usage
          </h2>

          {loading ? (
            <div className="settings-card">
              <p className="detail-muted">Loading AI usage data…</p>
            </div>
          ) : aiState ? (
            <>
              {/* Today's usage */}
              <div className="settings-card">
                <h3>Today</h3>
                <div className="ai-usage-today">
                  <div className="ai-usage-progress">
                    <div className="ai-usage-progress-bar">
                      <div
                        className={`ai-usage-progress-fill ai-usage-${aiState.level}`}
                        style={{ width: `${Math.min(100, aiState.percentage)}%` }}
                      />
                    </div>
                    <div className="ai-usage-progress-labels">
                      <span>{aiState.percentage}% used</span>
                      <span>
                        {(aiState.usage.total_tokens ?? 0).toLocaleString()} /{" "}
                        {(aiState.limit ?? 0).toLocaleString()} tokens
                      </span>
                    </div>
                  </div>

                  <div className="ai-usage-stats">
                    <div>
                      <b>{aiState.usage.total_calls ?? 0}</b>
                      <small>calls today</small>
                    </div>
                    <div>
                      <b>{(aiState.usage.prompt_tokens ?? 0).toLocaleString()}</b>
                      <small>prompt tokens</small>
                    </div>
                    <div>
                      <b>{(aiState.usage.completion_tokens ?? 0).toLocaleString()}</b>
                      <small>completion tokens</small>
                    </div>
                    {aiState.usage.errors > 0 && (
                      <div className="ai-usage-errors">
                        <b>{aiState.usage.errors}</b>
                        <small>errors</small>
                      </div>
                    )}
                  </div>

                  {/* Status badge */}
                  <div className={`ai-usage-status ai-usage-status-${aiState.level}`}>
                    {aiState.level === "normal" && "✅ Normal — using main model"}
                    {aiState.level === "warn" && "⚠️ 70%+ — monitoring usage"}
                    {aiState.level === "fallback" && "🔄 80%+ — using faster model to conserve"}
                    {aiState.level === "skip_optional" && "⏸️ 95%+ — optional AI calls paused"}
                    {aiState.level === "paused" && "🛑 100% — AI paused until tomorrow"}
                  </div>
                </div>
              </div>

              {/* 7-day history */}
              {aiState.history && aiState.history.length > 0 && (
                <div className="settings-card">
                  <h3>Last 7 days</h3>
                  <div className="ai-usage-history">
                    {aiState.history
                      .slice()
                      .reverse()
                      .map((day) => {
                        const pct =
                          aiState.limit > 0
                            ? Math.round((day.total_tokens / aiState.limit) * 100)
                            : 0;
                        return (
                          <div key={day.usage_date} className="ai-usage-day">
                            <div className="ai-usage-day-label">
                              {new Date(`${day.usage_date}T12:00:00`).toLocaleDateString(
                                undefined,
                                { weekday: "short", month: "short", day: "numeric" },
                              )}
                            </div>
                            <div className="ai-usage-day-bar">
                              <div
                                className={`ai-usage-day-fill ${pct >= 80 ? "high" : pct >= 50 ? "medium" : ""}`}
                                style={{ width: `${Math.min(100, pct)}%` }}
                              />
                            </div>
                            <div className="ai-usage-day-stats">
                              <span>{day.total_calls} calls</span>
                              <span>{day.total_tokens.toLocaleString()} tokens</span>
                              <span>{pct}%</span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Thresholds info */}
              <div className="settings-card">
                <h3>Thresholds</h3>
                <div className="ai-usage-thresholds">
                  <div>
                    <span>70%</span>
                    <small>Warning level — tracking starts</small>
                  </div>
                  <div>
                    <span>80%</span>
                    <small>Auto-switch to faster model (saves tokens)</small>
                  </div>
                  <div>
                    <span>95%</span>
                    <small>Optional AI calls paused</small>
                  </div>
                  <div>
                    <span>100%</span>
                    <small>All AI paused until midnight reset</small>
                  </div>
                </div>
                <p className="settings-hint">
                  Daily limit: <strong>{(aiState.limit ?? 0).toLocaleString()} tokens</strong>.
                  Configure via <code>DAYBOOK_AI_DAILY_LIMIT</code> env var.
                </p>
              </div>
            </>
          ) : (
            <div className="settings-card">
              <p className="detail-muted">
                AI usage tracking not available. Check if <code>DAYBOOK_AI_KEY</code> is set.
              </p>
            </div>
          )}
        </section>

        {/* ─── More settings sections (future) ─── */}
        <section className="settings-section">
          <h2>More</h2>
          <div className="settings-card">
            <p className="settings-hint">
              More settings will appear here as features are added.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}