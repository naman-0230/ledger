import {
  Activity,
  ArrowLeft,
  Bot,
  Check,
  Database,
  Download,
  Eye,
  Key,
  Loader2,
  Monitor,
  Moon,
  Palette,
  Shield,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../components/shared/Button";
import Dropdown from "../components/shared/Dropdown";
import { useSettings, useUpdateSetting } from "../hooks/useSettings";
import { personal } from "../lib/personal";
import { CURRENCIES } from "../lib/constants";
import { lsGet, lsSet } from "../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

// ─── Nav sections ─────────────

const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "ai", label: "AI", icon: Bot },
  { id: "data", label: "Data & Privacy", icon: Database },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "app", label: "App", icon: Smartphone },
];

// ─── Component ─────────────

export default function SettingsPage() {
  const { data: settings = {}, isLoading } = useSettings();
  const updateSetting = useUpdateSetting();
  const [activeSection, setActiveSection] = useState("profile");
  const [savedRecently, setSavedRecently] = useState(false);

  // AI usage state
  const [aiState, setAiState] = useState(null);
  const [aiLoading, setAiLoading] = useState(true);

  // Security state
  const [sessions, setSessions] = useState([]);
  const [securityLog, setSecurityLog] = useState([]);
  const [secLoading, setSecLoading] = useState(true);

  useEffect(() => {
    // Load AI usage
    fetch(`${API_URL}/ai/daybook/usage/state`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setAiState(data);
        setAiLoading(false);
      })
      .catch(() => setAiLoading(false));

    // Load sessions
    fetch(`${API_URL}/auth/sessions`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setSessions(data.sessions ?? []);
        setSecLoading(false);
      })
      .catch(() => setSecLoading(false));
  }, []);

  async function saveSetting(key, value) {
    await updateSetting.mutateAsync({ key, value });
    setSavedRecently(true);
    setTimeout(() => setSavedRecently(false), 1500);
  }

  function getSetting(key, defaultValue) {
    const val = settings[key];
    return val !== undefined && val !== null ? val : defaultValue;
  }

  function scrollToSection(id) {
    setActiveSection(id);
    const el = document.getElementById(`settings-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function revokeSession(sessionId) {
    try {
      await fetch(`${API_URL}/auth/sessions/${sessionId}`, {
        method: "DELETE",
      });
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch {}
  }

  async function clearAiHistory() {
    if (!confirm("Clear ALL AI conversation history? This cannot be undone.")) return;
    try {
      // Delete all daybook_ai_conversations
      await fetch(`${API_URL}/ai/daybook/conversation`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: "all", contextType: "all" }),
      });
      alert("AI conversation history cleared.");
    } catch {
      alert("Failed to clear.");
    }
  }

  if (isLoading) {
    return (
      <main className="settings-shell">
        <div className="settings-loading">
          <Loader2 size={20} className="spin" />
          <span>Loading settings…</span>
        </div>
      </main>
    );
  }

  return (
    <main className="settings-shell">
      <header className="settings-header">
        <Link to="/" className="detail-back">
          <ArrowLeft size={15} /> Back to hub
        </Link>
        <div className="settings-title-row">
          <h1>Settings</h1>
          <p className="settings-subtitle">
            Configure how Daybook works for you
          </p>
        </div>
      </header>

      <div className="settings-layout">
        {/* ─── Left nav ─── */}
        <aside className="settings-nav">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              className={`settings-nav-link ${activeSection === s.id ? "is-active" : ""}`}
              onClick={() => scrollToSection(s.id)}
            >
              <s.icon size={13} />
              {s.label}
            </button>
          ))}
        </aside>

        {/* ─── Content ─── */}
        <div className="settings-content">
          {/* ═══════════════════════════════════════════
               PROFILE
             ═══════════════════════════════════════════ */}
          <section id="settings-profile" className="settings-section">
            <div className="settings-section-header">
              <User size={16} />
              <div>
                <h2>Profile</h2>
                <p>Your identity in Daybook</p>
              </div>
            </div>

            <div className="settings-card">
              <SettingRow
                label="Name"
                description="Shown in greetings and the sidebar"
              >
                <input
                  className="settings-input"
                  value={getSetting("profile_name", personal.name)}
                  onChange={(e) => saveSetting("profile_name", e.target.value)}
                  placeholder="Your name"
                />
              </SettingRow>

              <SettingRow
                label="Role / subtitle"
                description="Shown below your name in the sidebar"
              >
                <input
                  className="settings-input"
                  value={getSetting("profile_role", personal.role)}
                  onChange={(e) => saveSetting("profile_role", e.target.value)}
                  placeholder="e.g. Personal space"
                />
              </SettingRow>

              <SettingRow
                label="Avatar URL"
                description="Photo URL for your profile picture"
              >
                <input
                  className="settings-input"
                  type="url"
                  value={getSetting("profile_avatar_url", "") || ""}
                  onChange={(e) =>
                    saveSetting("profile_avatar_url", e.target.value || null)
                  }
                  placeholder="https://... (leave empty for letter avatar)"
                />
              </SettingRow>
            </div>
          </section>

          {/* ═══════════════════════════════════════════
               APPEARANCE
             ═══════════════════════════════════════════ */}
          <section id="settings-appearance" className="settings-section">
            <div className="settings-section-header">
              <Palette size={16} />
              <div>
                <h2>Appearance</h2>
                <p>Theme and visual preferences</p>
              </div>
            </div>

            <div className="settings-card">
              <SettingRow
                label="Theme"
                description="Light or dark mode"
              >
                <div className="settings-theme-toggle">
                  <button
                    className={`settings-theme-btn ${!document.documentElement.classList.contains("dark") ? "is-active" : ""}`}
                    onClick={() => {
                      document.documentElement.classList.remove("dark");
                      lsSet("daybook-theme", "light");
                      saveSetting("theme", "light");
                    }}
                  >
                    <Sun size={14} /> Light
                  </button>
                  <button
                    className={`settings-theme-btn ${document.documentElement.classList.contains("dark") ? "is-active" : ""}`}
                    onClick={() => {
                      document.documentElement.classList.add("dark");
                      lsSet("daybook-theme", "dark");
                      saveSetting("theme", "dark");
                    }}
                  >
                    <Moon size={14} /> Dark
                  </button>
                </div>
              </SettingRow>

              <SettingRow
                label="Home headline"
                description="The welcome text on your home page. Use \n for line breaks, *asterisks* for italics."
              >
                <textarea
                  className="settings-textarea"
                  rows={2}
                  value={getSetting(
                    "home_headline",
                    personal.homeHeadline,
                  )}
                  onChange={(e) =>
                    saveSetting("home_headline", e.target.value)
                  }
                  placeholder="A quieter place for\n*your whole life.*"
                />
              </SettingRow>
            </div>
          </section>

          {/* ═══════════════════════════════════════════
               AI
             ═══════════════════════════════════════════ */}
          <section id="settings-ai" className="settings-section">
            <div className="settings-section-header">
              <Bot size={16} />
              <div>
                <h2>AI</h2>
                <p>Usage, limits, and preferences</p>
              </div>
            </div>

            {/* Usage dashboard */}
            <div className="settings-card">
              <h3>Today's usage</h3>
              {aiLoading ? (
                <p className="detail-muted">Loading…</p>
              ) : aiState ? (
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
                        {(aiState.usage?.total_tokens ?? 0).toLocaleString()} /{" "}
                        {(aiState.limit ?? 0).toLocaleString()} tokens
                      </span>
                    </div>
                  </div>

                  <div className="ai-usage-stats">
                    <div>
                      <b>{aiState.usage?.total_calls ?? 0}</b>
                      <small>calls</small>
                    </div>
                    <div>
                      <b>{(aiState.usage?.prompt_tokens ?? 0).toLocaleString()}</b>
                      <small>prompt</small>
                    </div>
                    <div>
                      <b>{(aiState.usage?.completion_tokens ?? 0).toLocaleString()}</b>
                      <small>completion</small>
                    </div>
                    {(aiState.usage?.errors ?? 0) > 0 && (
                      <div className="ai-usage-errors">
                        <b>{aiState.usage.errors}</b>
                        <small>errors</small>
                      </div>
                    )}
                  </div>

                  <div className={`ai-usage-status ai-usage-status-${aiState.level}`}>
                    {aiState.level === "normal" && "✅ Normal — using main model"}
                    {aiState.level === "warn" && "⚠️ 70%+ — monitoring"}
                    {aiState.level === "fallback" && "🔄 80%+ — using faster model"}
                    {aiState.level === "skip_optional" && "⏸️ 95%+ — optional calls paused"}
                    {aiState.level === "paused" && "🛑 100% — AI paused until midnight"}
                  </div>
                </div>
              ) : (
                <p className="detail-muted">AI usage unavailable</p>
              )}

              {/* 7-day history */}
              {aiState?.history?.length > 0 && (
                <div style={{ marginTop: 20 }}>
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
                              <span>{day.total_tokens.toLocaleString()} tok</span>
                              <span>{pct}%</span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            {/* AI preferences */}
            <div className="settings-card">
              <h3>Preferences</h3>

              <SettingRow
                label="AI enabled"
                description="Master switch — disable to hide all AI panels across the app"
              >
                <SettingsToggle
                  checked={getSetting("ai_enabled", true)}
                  onChange={(v) => saveSetting("ai_enabled", v)}
                />
              </SettingRow>

              <SettingRow
                label="Default model"
                description="Main = higher quality, more tokens. Fast = cheaper, lighter."
              >
                <Dropdown
                  options={[
                    { value: "main", label: "Main (high quality)" },
                    { value: "fast", label: "Fast (budget)" },
                  ]}
                  value={getSetting("ai_default_model", "main")}
                  onChange={(v) => saveSetting("ai_default_model", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow
                label="Word of the day language"
                description="Language for AI vocabulary suggestions"
              >
                <Dropdown
                  options={[
                    { value: "english", label: "English" },
                    { value: "spanish", label: "Spanish" },
                    { value: "french", label: "French" },
                    { value: "german", label: "German" },
                    { value: "japanese", label: "Japanese" },
                    { value: "hindi", label: "Hindi" },
                    { value: "korean", label: "Korean" },
                    { value: "other", label: "Other" },
                  ]}
                  value={getSetting("ai_wod_language", "english")}
                  onChange={(v) => saveSetting("ai_wod_language", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow
                label="Auto-clear conversations"
                description="Automatically clear AI conversation history older than this"
              >
                <Dropdown
                  options={[
                    { value: 0, label: "Never (keep forever)" },
                    { value: 7, label: "After 7 days" },
                    { value: 30, label: "After 30 days" },
                    { value: 90, label: "After 90 days" },
                  ]}
                  value={getSetting("ai_conversation_retention_days", 0)}
                  onChange={(v) => saveSetting("ai_conversation_retention_days", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow
                label="Clear all AI history now"
                description="Delete all saved AI conversations across all sections"
              >
                <button className="settings-danger-btn" onClick={clearAiHistory}>
                  <Trash2 size={12} /> Clear all
                </button>
              </SettingRow>
            </div>
          </section>

          {/* ═══════════════════════════════════════════
               DATA & PRIVACY
             ═══════════════════════════════════════════ */}
          <section id="settings-data" className="settings-section">
            <div className="settings-section-header">
              <Database size={16} />
              <div>
                <h2>Data & Privacy</h2>
                <p>Currency, backups, and data management</p>
              </div>
            </div>

            <div className="settings-card">
              <SettingRow
                label="Default currency"
                description="Used across Finance, Wishlist, Travel, and other monetary fields"
              >
                <Dropdown
                  options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                  value={getSetting("default_currency", "INR")}
                  onChange={(v) => saveSetting("default_currency", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow
                label="Backup reminder"
                description="Days between backup reminders on the home page"
              >
                <Dropdown
                  options={[
                    { value: 7, label: "Every 7 days" },
                    { value: 14, label: "Every 14 days" },
                    { value: 30, label: "Every 30 days" },
                    { value: 0, label: "Never remind" },
                  ]}
                  value={getSetting("backup_reminder_days", 14)}
                  onChange={(v) => saveSetting("backup_reminder_days", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow
                label="Export backup"
                description="Download all your data as a JSON file"
              >
                <button
                  className="settings-action-btn"
                  onClick={async () => {
                    try {
                      const res = await fetch(`${API_URL}/backup`);
                      if (!res.ok) throw new Error();
                      const data = await res.json();
                      const blob = new Blob(
                        [JSON.stringify(data, null, 2)],
                        { type: "application/json" },
                      );
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `daybook-backup-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                      lsSet("daybook-last-export", new Date().toISOString());
                    } catch {
                      alert("Backup failed");
                    }
                  }}
                >
                  <Download size={12} /> Export now
                </button>
              </SettingRow>
            </div>
          </section>

          {/* ═══════════════════════════════════════════
               SECURITY
             ═══════════════════════════════════════════ */}
          <section id="settings-security" className="settings-section">
            <div className="settings-section-header">
              <ShieldCheck size={16} />
              <div>
                <h2>Security</h2>
                <p>Sessions and access control</p>
              </div>
            </div>

            <div className="settings-card">
              <h3>Active sessions</h3>
              {secLoading ? (
                <p className="detail-muted">Loading…</p>
              ) : sessions.length === 0 ? (
                <p className="detail-muted">No active sessions found.</p>
              ) : (
                <div className="settings-sessions">
                  {sessions.map((s) => (
                    <div key={s.id} className="settings-session-row">
                      <div className="settings-session-info">
                        <strong>{s.device_label || "Unknown device"}</strong>
                        <small>
                          Created{" "}
                          {new Date(s.created_at).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {s.last_used_at && (
                            <>
                              {" · Last used "}
                              {new Date(s.last_used_at).toLocaleDateString(
                                undefined,
                                {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                },
                              )}
                            </>
                          )}
                        </small>
                      </div>
                      <button
                        className="settings-revoke-btn"
                        onClick={() => revokeSession(s.id)}
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* ═══════════════════════════════════════════
               APP
             ═══════════════════════════════════════════ */}
          <section id="settings-app" className="settings-section">
            <div className="settings-section-header">
              <Smartphone size={16} />
              <div>
                <h2>App</h2>
                <p>Installation and version</p>
              </div>
            </div>

            <div className="settings-card">
              <SettingRow
                label="Install as app"
                description="Add Daybook to your home screen for faster access"
              >
                <button
                  className="settings-action-btn"
                  onClick={() => {
                    if (window.matchMedia("(display-mode: standalone)").matches) {
                      alert("Already installed as an app!");
                    } else {
                      alert(
                        "Use your browser menu → 'Install Daybook' or 'Add to Home Screen'",
                      );
                    }
                  }}
                >
                  <Smartphone size={12} />{" "}
                  {window.matchMedia("(display-mode: standalone)").matches
                    ? "Installed"
                    : "Install"}
                </button>
              </SettingRow>

              <SettingRow label="Version" description="Current app version">
                <span className="settings-version">Daybook v2.0</span>
              </SettingRow>
            </div>
          </section>
        </div>
      </div>

      {/* Save indicator */}
      {savedRecently && (
        <div className="settings-save-indicator">
          <Check size={12} /> Saved
        </div>
      )}
    </main>
  );
}

// ─── Reusable setting row ─────────────

function SettingRow({ label, description, children }) {
  return (
    <div className="settings-row">
      <div className="settings-row-label">
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </div>
      <div className="settings-row-control">{children}</div>
    </div>
  );
}

// ─── Simple toggle ─────────────

function SettingsToggle({ checked, onChange }) {
  return (
    <button
      className={`settings-toggle ${checked ? "is-on" : ""}`}
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
    >
      <span className="settings-toggle-thumb" />
    </button>
  );
}