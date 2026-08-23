import {
  Activity,
  ArrowLeft,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Calendar,
  Check,
  Compass,
  Database,
  Download,
  Dumbbell,
  Eye,
  Heart,
  Home,
  Key,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Monitor,
  Moon,
  Music,
  Palette,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  Trash2,
  Upload,
  User,
  UsersRound,
  WalletCards,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../components/shared/Button";
import Dropdown from "../components/shared/Dropdown";
import { useSettings, useUpdateSetting } from "../hooks/useSettings";
import { personal } from "../lib/personal";
import { CURRENCIES } from "../lib/constants";
import { lsGet, lsSet } from "../lib/utils";
import ConfirmDialog from "../components/shared/ConfirmDialog";
import { usePushSubscription } from "../hooks/usePushSubscription";
import { getToken } from "../lib/authApi.js";
import { setVaultPin, vaultStatus } from "../lib/vaultLock";

const API_URL = import.meta.env.VITE_API_URL;

// ─── Nav sections ─────────────

const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "ai", label: "AI", icon: Bot },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "home-tiles", label: "Home Page", icon: LayoutDashboard },
  { id: "section-defaults", label: "Section Defaults", icon: Target },
  { id: "data", label: "Data & Privacy", icon: Database },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "app", label: "App", icon: Smartphone },
];

// ─── Component ─────────────

export default function SettingsPage() {

  const [confirmDialog, setConfirmDialog] = useState(null);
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

  // ─── Scroll-based nav tracking ─────
  useEffect(() => {
    const sectionEls = SECTIONS.map((s) =>
      document.getElementById(`settings-${s.id}`),
    ).filter(Boolean);

    if (sectionEls.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        // Find the most visible section
        let bestEntry = null;
        let bestRatio = 0;

        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestEntry = entry;
          }
        }

        if (bestEntry) {
          const id = bestEntry.target.id.replace("settings-", "");
          setActiveSection(id);

          // Smoothly center active pill on mobile horizontal scrollbar
          const navContainer = document.querySelector(".settings-nav");
          const navLink = document.querySelector(
            `.settings-nav-link[data-section="${id}"]`,
          );

          if (navContainer && navLink && window.innerWidth <= 768) {
            const targetLeft =
              navLink.offsetLeft -
              navContainer.clientWidth / 2 +
              navLink.clientWidth / 2;

            navContainer.scrollTo({
              left: targetLeft,
              behavior: "smooth",
            });
          }
        }
      },
      {
        rootMargin: "-100px 0px -60% 0px",
        threshold: [0, 0.25, 0.5],
      },
    );

    for (const el of sectionEls) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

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

  function revokeSession(sessionId) {
    setConfirmDialog({
      title: "Revoke this session?",
      message: "This device will be logged out immediately. You'll need to log in again from that device.",
      confirmLabel: "Revoke session",
      danger: true,
      onConfirm: async () => {
        try {
          await fetch(`${API_URL}/auth/sessions/${sessionId}`, {
            method: "DELETE",
          });
          setSessions((prev) => prev.filter((s) => s.id !== sessionId));
          setConfirmDialog(null);
        } catch {
          setConfirmDialog(null);
        }
      },
    });
  }

  function clearAiHistory() {
    setConfirmDialog({
      title: "Clear all AI conversation history?",
      message: "Every AI conversation across all sections will be permanently deleted. This cannot be undone.",
      confirmLabel: "Clear all history",
      danger: true,
      onConfirm: async () => {
        try {
          await fetch(`${API_URL}/ai/daybook/conversation`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ section: "all", contextType: "all" }),
          });
          setConfirmDialog(null);
          setSavedRecently(true);
          setTimeout(() => setSavedRecently(false), 1500);
        } catch {
          setConfirmDialog(null);
        }
      },
    });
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
              data-section={s.id}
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
                <DebouncedInput
                className="settings-input"
                value={getSetting("profile_name", personal.name)}
                onChange={(v) => saveSetting("profile_name", v)}
                placeholder="Your name"
              />
              </SettingRow>

              <SettingRow
                label="Role / subtitle"
                description="Shown below your name in the sidebar"
              >
              <DebouncedInput
                className="settings-input"
                value={getSetting("profile_role", personal.role)}
                onChange={(v) => saveSetting("profile_role", v)}
                placeholder="e.g. Personal space"
              />
              </SettingRow>

              <SettingRow
                label="Avatar"
                description="Upload a photo or paste a direct image URL"
              >
                <div className="settings-avatar-upload">
                  {/* Preview */}
                  <div className="settings-avatar-preview">
                    {getSetting("profile_avatar_url", null) ? (
                      <img
                        src={getSetting("profile_avatar_url", "")}
                        alt="Avatar"
                        onError={(e) => {
                          e.target.style.display = "none";
                        }}
                      />
                    ) : (
                      <span>{getSetting("profile_name", personal.name).slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>

                  <div className="settings-avatar-controls">
                    {/* File upload */}
                    <label className="settings-upload-btn">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 500 * 1024) {
                            alert("Image must be under 500KB");
                            return;
                          }

                          // Convert to base64
                          const reader = new FileReader();
                          reader.onload = () => {
                            saveSetting("profile_avatar_url", reader.result);
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                      Upload photo
                    </label>

                    {/* URL input (alternative) */}
                    <DebouncedInput
                      className="settings-input"
                      type="url"
                      value={getSetting("profile_avatar_url", "") || ""}
                      onChange={(v) => saveSetting("profile_avatar_url", v || null)}
                      placeholder="Or paste a direct image URL"
                    />

                    {/* Clear button */}
                    {getSetting("profile_avatar_url", null) && (
                      <button
                        className="settings-avatar-clear"
                        onClick={() => saveSetting("profile_avatar_url", null)}
                      >
                        Remove avatar
                      </button>
                    )}
                  </div>
                </div>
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
              <DebouncedTextarea
                className="settings-textarea"
                rows={2}
                value={getSetting("home_headline", personal.homeHeadline)}
                onChange={(v) => saveSetting("home_headline", v)}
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
               NOTIFICATIONS & NUDGES
             ═══════════════════════════════════════════ */}
          <section id="settings-notifications" className="settings-section">
            <div className="settings-section-header">
              <Bell size={16} />
              <div>
                <h2>Notifications & Nudges</h2>
                <p>Control what appears in the bell, banner, and home page nudges</p>
              </div>
            </div>

            {/* ── General ── */}
            <div className="settings-card">
              <h3>General</h3>
              <SettingRow
                label="Push notifications"
                description="Get notified on this device even when Daybook isn't open in a tab"
              >
                <PushNotificationControl />
              </SettingRow>

              <SettingRow
                label="Send a test notification"
                description="Fires a real push to all your subscribed devices right now"
              >
                <TestPushButton />
              </SettingRow>

              <SettingRow label="Notification mode" description="How aggressively notifications surface">
                <Dropdown
                  options={[
                    { value: "all", label: "All notifications" },
                    { value: "urgent-only", label: "Urgent only" },
                    { value: "off", label: "Off (silent)" },
                  ]}
                  value={getSetting("notif_mode", "all")}
                  onChange={(v) => saveSetting("notif_mode", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="Max notifications in bell" description="How many to show in the dropdown">
                <Dropdown
                  options={[
                    { value: 10, label: "10" },
                    { value: 15, label: "15" },
                    { value: 25, label: "25 (default)" },
                    { value: 50, label: "50" },
                  ]}
                  value={getSetting("notif_max_bell", 25)}
                  onChange={(v) => saveSetting("notif_max_bell", v)}
                  size="sm"
                />
              </SettingRow>
            </div>

            {/* ── Plan ── */}
            <div className="settings-card">
              <h3>
                <Target size={12} style={{ verticalAlign: "middle", marginRight: 6 }} />
                Plan — Tasks, Habits, Goals
              </h3>

              <SettingRow label="Task overdue notifications" description="Alert when tasks pass their due date">
                <SettingsToggle
                  checked={getSetting("notif_task_overdue", true)}
                  onChange={(v) => saveSetting("notif_task_overdue", v)}
                />
              </SettingRow>

              <SettingRow label="Goal review reminders" description="Remind when a goal's review date arrives">
                <SettingsToggle
                  checked={getSetting("notif_goal_review", true)}
                  onChange={(v) => saveSetting("notif_goal_review", v)}
                />
              </SettingRow>

              <SettingRow label="Habit reminders" description="Time-based habit nudges (morning/evening)">
                <SettingsToggle
                  checked={getSetting("notif_habit_reminders", true)}
                  onChange={(v) => saveSetting("notif_habit_reminders", v)}
                />
              </SettingRow>

              <SettingRow label="Streak celebration threshold" description="Minimum streak length to trigger confetti">
                <Dropdown
                  options={[
                    { value: 3, label: "3 days" },
                    { value: 5, label: "5 days" },
                    { value: 7, label: "7 days" },
                    { value: 14, label: "14 days" },
                    { value: 0, label: "Off" },
                  ]}
                  value={getSetting("notif_streak_threshold", 3)}
                  onChange={(v) => saveSetting("notif_streak_threshold", v)}
                  size="sm"
                />
              </SettingRow>
            </div>

            {/* ── Grow ── */}
            <div className="settings-card">
              <h3>
                <Sparkles size={12} style={{ verticalAlign: "middle", marginRight: 6 }} />
                Grow — Skills, Vocab, Flashcards, Knowledge
              </h3>

              <SettingRow label="Review session nudge on Home" description="Show 'N cards due for review' tile">
                <SettingsToggle
                  checked={getSetting("notif_review_nudge", true)}
                  onChange={(v) => saveSetting("notif_review_nudge", v)}
                />
              </SettingRow>

              <SettingRow label="Max cards per review session" description="Limit to prevent burnout">
                <Dropdown
                  options={[
                    { value: 20, label: "20 cards" },
                    { value: 30, label: "30 cards" },
                    { value: 50, label: "50 cards (default)" },
                    { value: 100, label: "100 cards" },
                    { value: 0, label: "No limit" },
                  ]}
                  value={getSetting("review_max_cards", 50)}
                  onChange={(v) => saveSetting("review_max_cards", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="Word of the day on Grow page" description="Show the AI word suggestion card">
                <SettingsToggle
                  checked={getSetting("notif_wod_enabled", true)}
                  onChange={(v) => saveSetting("notif_wod_enabled", v)}
                />
              </SettingRow>

              <SettingRow label="Skill staleness threshold" description="Days without practice before a skill is flagged as stale">
                <Dropdown
                  options={[
                    { value: 14, label: "14 days" },
                    { value: 21, label: "21 days" },
                    { value: 30, label: "30 days (default)" },
                    { value: 60, label: "60 days" },
                    { value: 0, label: "Off" },
                  ]}
                  value={getSetting("grow_stale_days", 30)}
                  onChange={(v) => saveSetting("grow_stale_days", v)}
                  size="sm"
                />
              </SettingRow>
            </div>

            {/* ── Hobbies ── */}
            <div className="settings-card">
              <h3>
                <Heart size={12} style={{ verticalAlign: "middle", marginRight: 6 }} />
                Hobbies
              </h3>

              <SettingRow label="Hobby staleness threshold" description="Days without practice before flagged">
                <Dropdown
                  options={[
                    { value: 14, label: "14 days" },
                    { value: 21, label: "21 days" },
                    { value: 30, label: "30 days (default)" },
                    { value: 60, label: "60 days" },
                    { value: 0, label: "Off" },
                  ]}
                  value={getSetting("hobby_stale_days", 30)}
                  onChange={(v) => saveSetting("hobby_stale_days", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="Recurring session reminders" description="Calendar events for recurring hobby sessions">
                <SettingsToggle
                  checked={getSetting("notif_hobby_recurring", true)}
                  onChange={(v) => saveSetting("notif_hobby_recurring", v)}
                />
              </SettingRow>

              <SettingRow label="Consistency indicator" description="Show frequency goal vs actual comparison on hobby cards">
                <SettingsToggle
                  checked={getSetting("hobby_consistency_enabled", true)}
                  onChange={(v) => saveSetting("hobby_consistency_enabled", v)}
                />
              </SettingRow>
            </div>

            {/* ── Media ── */}
            <div className="settings-card">
              <h3>
                <BookOpen size={12} style={{ verticalAlign: "middle", marginRight: 6 }} />
                Media Log
              </h3>

              <SettingRow label="Upcoming releases check" description="Auto-fetch new episodes for tracked series">
                <SettingsToggle
                  checked={getSetting("notif_media_releases", true)}
                  onChange={(v) => saveSetting("notif_media_releases", v)}
                />
              </SettingRow>

              <SettingRow label="New season notification window" description="Days before a release to start showing alerts">
                <Dropdown
                  options={[
                    { value: 3, label: "3 days" },
                    { value: 7, label: "7 days (default)" },
                    { value: 14, label: "14 days" },
                    { value: 30, label: "30 days" },
                  ]}
                  value={getSetting("media_release_window_days", 7)}
                  onChange={(v) => saveSetting("media_release_window_days", v)}
                  size="sm"
                />
              </SettingRow>
            </div>

            {/* ── People ── */}
            <div className="settings-card">
              <h3>
                <UsersRound size={12} style={{ verticalAlign: "middle", marginRight: 6 }} />
                People
              </h3>

              <SettingRow label="Birthday notifications" description="Alert when someone's birthday is approaching">
                <SettingsToggle
                  checked={getSetting("notif_birthday", true)}
                  onChange={(v) => saveSetting("notif_birthday", v)}
                />
              </SettingRow>

              <SettingRow label="Birthday alert window (bell)" description="Days before birthday to show in notification bell">
                <Dropdown
                  options={[
                    { value: 1, label: "1 day" },
                    { value: 3, label: "3 days (default)" },
                    { value: 5, label: "5 days" },
                    { value: 7, label: "7 days" },
                  ]}
                  value={getSetting("birthday_bell_days", 3)}
                  onChange={(v) => saveSetting("birthday_bell_days", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="Birthday Home tile window" description="Days before birthday to show on Home page">
                <Dropdown
                  options={[
                    { value: 3, label: "3 days" },
                    { value: 7, label: "7 days (default)" },
                    { value: 14, label: "14 days" },
                    { value: 30, label: "30 days" },
                  ]}
                  value={getSetting("birthday_home_days", 7)}
                  onChange={(v) => saveSetting("birthday_home_days", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="Anniversary notifications" description="Alert for upcoming anniversaries">
                <SettingsToggle
                  checked={getSetting("notif_anniversary", true)}
                  onChange={(v) => saveSetting("notif_anniversary", v)}
                />
              </SettingRow>

              <SettingRow label="Important date notifications" description="Alert for custom important dates (with calendar flag)">
                <SettingsToggle
                  checked={getSetting("notif_important_dates", true)}
                  onChange={(v) => saveSetting("notif_important_dates", v)}
                />
              </SettingRow>

              <SettingRow label="Reach-out nudges" description="Show 'time to reach out' for stale contacts">
                <SettingsToggle
                  checked={getSetting("notif_reach_out", true)}
                  onChange={(v) => saveSetting("notif_reach_out", v)}
                />
              </SettingRow>

              <SettingRow label="Default stale contact threshold" description="Days without contact before nudging (overridden per person if they have a frequency goal)">
                <Dropdown
                  options={[
                    { value: 14, label: "14 days" },
                    { value: 21, label: "21 days" },
                    { value: 30, label: "30 days (default)" },
                    { value: 45, label: "45 days" },
                    { value: 60, label: "60 days" },
                  ]}
                  value={getSetting("people_stale_days", 30)}
                  onChange={(v) => saveSetting("people_stale_days", v)}
                  size="sm"
                />
              </SettingRow>
            </div>

            {/* ── Finance ── */}
            <div className="settings-card">
              <h3>
                <WalletCards size={12} style={{ verticalAlign: "middle", marginRight: 6 }} />
                Finance
              </h3>

              <SettingRow label="Budget over-threshold alert" description="Notify when spending exceeds this % of budget">
                <Dropdown
                  options={[
                    { value: 80, label: "80%" },
                    { value: 90, label: "90% (default)" },
                    { value: 95, label: "95%" },
                    { value: 100, label: "100% (only on overspend)" },
                  ]}
                  value={getSetting("finance_budget_alert_pct", 90)}
                  onChange={(v) => saveSetting("finance_budget_alert_pct", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="Subscription renewal window" description="Days before renewal to show notification">
                <Dropdown
                  options={[
                    { value: 3, label: "3 days" },
                    { value: 5, label: "5 days" },
                    { value: 7, label: "7 days (default)" },
                    { value: 14, label: "14 days" },
                  ]}
                  value={getSetting("finance_sub_window_days", 7)}
                  onChange={(v) => saveSetting("finance_sub_window_days", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="IOU unsettled threshold" description="Days before an IOU gets flagged as overdue">
                <Dropdown
                  options={[
                    { value: 7, label: "7 days" },
                    { value: 14, label: "14 days (default)" },
                    { value: 30, label: "30 days" },
                    { value: 60, label: "60 days" },
                  ]}
                  value={getSetting("finance_iou_threshold_days", 14)}
                  onChange={(v) => saveSetting("finance_iou_threshold_days", v)}
                  size="sm"
                />
              </SettingRow>
            </div>

            {/* ── Wishlist ── */}
            <div className="settings-card">
              <h3>
                <ShoppingBag size={12} style={{ verticalAlign: "middle", marginRight: 6 }} />
                Wishlist
              </h3>

              <SettingRow label="Impulse control threshold" description="Days on wishlist before 'sitting too long' nudge">
                <Dropdown
                  options={[
                    { value: 14, label: "14 days" },
                    { value: 21, label: "21 days" },
                    { value: 30, label: "30 days (default)" },
                    { value: 60, label: "60 days" },
                    { value: 0, label: "Off" },
                  ]}
                  value={getSetting("wishlist_impulse_days", 30)}
                  onChange={(v) => saveSetting("wishlist_impulse_days", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="Skincare expiration warning" description="Days before expiration to start warning">
                <Dropdown
                  options={[
                    { value: 14, label: "14 days" },
                    { value: 30, label: "30 days (default)" },
                    { value: 60, label: "60 days" },
                    { value: 90, label: "90 days" },
                  ]}
                  value={getSetting("wishlist_expiry_warn_days", 30)}
                  onChange={(v) => saveSetting("wishlist_expiry_warn_days", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="Revisit date reminders" description="Notify when a wishlist item's revisit date arrives">
                <SettingsToggle
                  checked={getSetting("notif_wishlist_revisit", true)}
                  onChange={(v) => saveSetting("notif_wishlist_revisit", v)}
                />
              </SettingRow>
            </div>

            {/* ── Travel ── */}
            <div className="settings-card">
              <h3>
                <Compass size={12} style={{ verticalAlign: "middle", marginRight: 6 }} />
                Travel
              </h3>

              <SettingRow label="Upcoming trip notification window" description="Days before departure to start alerting">
                <Dropdown
                  options={[
                    { value: 3, label: "3 days" },
                    { value: 5, label: "5 days" },
                    { value: 7, label: "7 days (default)" },
                    { value: 14, label: "14 days" },
                    { value: 30, label: "30 days" },
                  ]}
                  value={getSetting("travel_trip_window_days", 7)}
                  onChange={(v) => saveSetting("travel_trip_window_days", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="Document expiration alerts" description="Alert for expiring travel documents (passport, visa)">
                <SettingsToggle
                  checked={getSetting("notif_travel_doc_expiry", true)}
                  onChange={(v) => saveSetting("notif_travel_doc_expiry", v)}
                />
              </SettingRow>

              <SettingRow label="Post-trip reflection nudge" description="Remind to add reflection after trip ends">
                <SettingsToggle
                  checked={getSetting("notif_travel_reflect", true)}
                  onChange={(v) => saveSetting("notif_travel_reflect", v)}
                />
              </SettingRow>

              <SettingRow label="Planning nudge" description="Alert when booked trip is missing packing/docs">
                <SettingsToggle
                  checked={getSetting("notif_travel_planning", true)}
                  onChange={(v) => saveSetting("notif_travel_planning", v)}
                />
              </SettingRow>
            </div>

            {/* ── Vault ── */}
            <div className="settings-card">
              <h3>
                <KeyRound size={12} style={{ verticalAlign: "middle", marginRight: 6 }} />
                Vault
              </h3>

              <SettingRow label="Document expiration alerts" description="Notify for expiring vault documents">
                <SettingsToggle
                  checked={getSetting("notif_vault_doc_expiry", true)}
                  onChange={(v) => saveSetting("notif_vault_doc_expiry", v)}
                />
              </SettingRow>

              <SettingRow label="Warranty expiration alerts" description="Notify for expiring warranties">
                <SettingsToggle
                  checked={getSetting("notif_vault_warranty", true)}
                  onChange={(v) => saveSetting("notif_vault_warranty", v)}
                />
              </SettingRow>

              <SettingRow label="Insurance renewal alerts" description="Notify for upcoming insurance renewals">
                <SettingsToggle
                  checked={getSetting("notif_vault_insurance", true)}
                  onChange={(v) => saveSetting("notif_vault_insurance", v)}
                />
              </SettingRow>

              <SettingRow label="Vault expiration Home tile" description="Show expiring documents/warranties on Home page">
                <SettingsToggle
                  checked={getSetting("home_vault_expiry_tile", true)}
                  onChange={(v) => saveSetting("home_vault_expiry_tile", v)}
                />
              </SettingRow>
            </div>
          </section>

          {/* ═══════════════════════════════════════════
               HOME PAGE TILES
             ═══════════════════════════════════════════ */}
          <section id="settings-home-tiles" className="settings-section">
            <div className="settings-section-header">
              <LayoutDashboard size={16} />
              <div>
                <h2>Home Page</h2>
                <p>Show or hide tiles on your home dashboard</p>
              </div>
            </div>

            <div className="settings-card">
              <h3>Top area</h3>

              <SettingRow label="Momentum tile" description="Today's stats (tasks done, habits checked, items created)">
                <SettingsToggle
                  checked={getSetting("home_momentum", true)}
                  onChange={(v) => saveSetting("home_momentum", v)}
                />
              </SettingRow>

              <SettingRow label="Goal review tile" description="Goals due for review">
                <SettingsToggle
                  checked={getSetting("home_goal_review", true)}
                  onChange={(v) => saveSetting("home_goal_review", v)}
                />
              </SettingRow>

              <SettingRow label="Someday review tile" description="Quarterly prompt to revisit someday items">
                <SettingsToggle
                  checked={getSetting("home_someday_review", true)}
                  onChange={(v) => saveSetting("home_someday_review", v)}
                />
              </SettingRow>

              <SettingRow label="Area balance tile" description="This week's activity by life area">
                <SettingsToggle
                  checked={getSetting("home_area_balance", true)}
                  onChange={(v) => saveSetting("home_area_balance", v)}
                />
              </SettingRow>

              <SettingRow label="Habit time block tile" description="Morning/evening habit reminders">
                <SettingsToggle
                  checked={getSetting("home_habit_block", true)}
                  onChange={(v) => saveSetting("home_habit_block", v)}
                />
              </SettingRow>

              <SettingRow label="Reflection prompt tile" description="Saturday weekly reflection nudge">
                <SettingsToggle
                  checked={getSetting("home_reflection_prompt", true)}
                  onChange={(v) => saveSetting("home_reflection_prompt", v)}
                />
              </SettingRow>

              <SettingRow label="Manifesto tile" description="Daily rotating principle from your manifesto">
                <SettingsToggle
                  checked={getSetting("home_manifesto", true)}
                  onChange={(v) => saveSetting("home_manifesto", v)}
                />
              </SettingRow>
            </div>

            <div className="settings-card">
              <h3>Digests</h3>

              <SettingRow label="Weekly digest" description="Weekly recap tile">
                <SettingsToggle
                  checked={getSetting("home_weekly_digest", true)}
                  onChange={(v) => saveSetting("home_weekly_digest", v)}
                />
              </SettingRow>

              <SettingRow label="Monthly digest" description="Monthly recap (1st-7th of each month)">
                <SettingsToggle
                  checked={getSetting("home_monthly_digest", true)}
                  onChange={(v) => saveSetting("home_monthly_digest", v)}
                />
              </SettingRow>

              <SettingRow label="Yearly digest" description="Year-in-review (January only)">
                <SettingsToggle
                  checked={getSetting("home_yearly_digest", true)}
                  onChange={(v) => saveSetting("home_yearly_digest", v)}
                />
              </SettingRow>
            </div>

            <div className="settings-card">
              <h3>Nudge tiles</h3>

              <SettingRow label="Upcoming trip tile" description="Shows nearest upcoming trip with countdown">
                <SettingsToggle
                  checked={getSetting("home_upcoming_trip", true)}
                  onChange={(v) => saveSetting("home_upcoming_trip", v)}
                />
              </SettingRow>

              <SettingRow label="Upcoming birthday tile" description="Birthday within 7 days">
                <SettingsToggle
                  checked={getSetting("home_birthday_tile", true)}
                  onChange={(v) => saveSetting("home_birthday_tile", v)}
                />
              </SettingRow>

              <SettingRow label="Daily review tile" description="Vocab/flashcard review session prompt">
                <SettingsToggle
                  checked={getSetting("home_review_tile", true)}
                  onChange={(v) => saveSetting("home_review_tile", v)}
                />
              </SettingRow>

              <SettingRow label="Currently consuming tile" description="Media you're currently watching/reading">
                <SettingsToggle
                  checked={getSetting("home_consuming_tile", true)}
                  onChange={(v) => saveSetting("home_consuming_tile", v)}
                />
              </SettingRow>

              <SettingRow label="Currently learning tile" description="Skills and hobbies you're actively working on">
                <SettingsToggle
                  checked={getSetting("home_learning_tile", true)}
                  onChange={(v) => saveSetting("home_learning_tile", v)}
                />
              </SettingRow>

              <SettingRow label="Reach-out tile" description="People you haven't contacted recently">
                <SettingsToggle
                  checked={getSetting("home_reachout_tile", true)}
                  onChange={(v) => saveSetting("home_reachout_tile", v)}
                />
              </SettingRow>

              <SettingRow label="Wishlist nudges tile" description="Items sitting too long, revisit-due, expiring skincare">
                <SettingsToggle
                  checked={getSetting("home_wishlist_nudge", true)}
                  onChange={(v) => saveSetting("home_wishlist_nudge", v)}
                />
              </SettingRow>

              <SettingRow label="Vault expiration tile" description="Expiring documents, warranties, insurance">
                <SettingsToggle
                  checked={getSetting("home_vault_tile", true)}
                  onChange={(v) => saveSetting("home_vault_tile", v)}
                />
              </SettingRow>
            </div>
          </section>

          {/* ═══════════════════════════════════════════
               SECTION DEFAULTS
             ═══════════════════════════════════════════ */}
          <section id="settings-section-defaults" className="settings-section">
            <div className="settings-section-header">
              <Target size={16} />
              <div>
                <h2>Section Defaults</h2>
                <p>Default values used across sections when creating new items</p>
              </div>
            </div>

            <div className="settings-card">
              <h3>Finance</h3>

              <SettingRow label="Default transaction currency" description="Pre-selected currency for new transactions">
                <Dropdown
                  options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                  value={getSetting("default_currency", "INR")}
                  onChange={(v) => saveSetting("default_currency", v)}
                  size="sm"
                />
              </SettingRow>
            </div>

            <div className="settings-card">
              <h3>Grow</h3>

              <SettingRow label="Default vocab language" description="Pre-selected language for new vocabulary words">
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
                  value={getSetting("default_vocab_language", "english")}
                  onChange={(v) => saveSetting("default_vocab_language", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="Default flashcard deck" description="Pre-filled deck name for new flashcards">
              <DebouncedInput
                className="settings-input"
                value={getSetting("default_flashcard_deck", "")}
                onChange={(v) => saveSetting("default_flashcard_deck", v)}
                placeholder="Leave empty for no default"
              />
              </SettingRow>
            </div>

            <div className="settings-card">
              <h3>People</h3>

              <SettingRow label="Default contact frequency goal" description="Pre-selected reach-out frequency for new people">
                <Dropdown
                  options={[
                    { value: "", label: "No default" },
                    { value: "weekly", label: "Weekly" },
                    { value: "monthly", label: "Monthly" },
                    { value: "quarterly", label: "Quarterly" },
                    { value: "yearly", label: "Yearly" },
                  ]}
                  value={getSetting("default_people_frequency", "")}
                  onChange={(v) => saveSetting("default_people_frequency", v)}
                  size="sm"
                />
              </SettingRow>

              <SettingRow label="People view birthday window" description="Days before birthday to show in 'Birthday soon' section">
                <Dropdown
                  options={[
                    { value: 7, label: "7 days" },
                    { value: 15, label: "15 days (default)" },
                    { value: 30, label: "30 days" },
                    { value: 60, label: "60 days" },
                  ]}
                  value={getSetting("people_birthday_window", 15)}
                  onChange={(v) => saveSetting("people_birthday_window", v)}
                  size="sm"
                />
              </SettingRow>
            </div>

            <div className="settings-card">
              <h3>Travel</h3>

              <SettingRow label="Post-trip reflection window" description="Days after trip ends before the reflection nudge fires">
                <Dropdown
                  options={[
                    { value: 3, label: "3 days" },
                    { value: 7, label: "7 days" },
                    { value: 14, label: "14 days (default)" },
                    { value: 30, label: "30 days" },
                  ]}
                  value={getSetting("travel_reflect_window_days", 14)}
                  onChange={(v) => saveSetting("travel_reflect_window_days", v)}
                  size="sm"
                />
              </SettingRow>
            </div>

            <div className="settings-card">
              <h3>Wishlist</h3>

              <SettingRow label="Received → Finance prompt" description="Prompt to create a finance expense when marking a wishlist item as received">
                <SettingsToggle
                  checked={getSetting("wishlist_received_finance_prompt", true)}
                  onChange={(v) => saveSetting("wishlist_received_finance_prompt", v)}
                />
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
                      setConfirmDialog({
                        title: "Backup failed",
                        message: "Could not download your backup. Please try again.",
                        confirmLabel: "OK",
                        onConfirm: () => setConfirmDialog(null),
                      });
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
              <h3>Vault security</h3>
              <VaultPinSetting />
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
                      setConfirmDialog({
                        title: "Already installed",
                        message: "Daybook is already running as an installed app on this device.",
                        confirmLabel: "OK",
                        onConfirm: () => setConfirmDialog(null),
                      });
                    } else {
                      setConfirmDialog({
                        title: "Install Daybook",
                        message: "Use your browser menu → 'Install Daybook' or 'Add to Home Screen' to install as an app.",
                        confirmLabel: "Got it",
                        onConfirm: () => setConfirmDialog(null),
                      });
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

      {/* Confirm dialog */}
      {confirmDialog && (
        <ConfirmDialog
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmLabel={confirmDialog.confirmLabel}
          danger={confirmDialog.danger}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog(null)}
        />
      )}
    </main>
  );
}


// ─── Vault PIN Setting ───────────────────────────────────────────────────

function VaultPinSetting() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [hasPin, setHasPin] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    vaultStatus().then((s) => setHasPin(s.hasPin));
  }, []);

  async function save(e) {
    e.preventDefault();
    setMsg(null);
    if (next !== confirm) return setMsg("PINs don't match");
    if (!/^\d{4,8}$/.test(next)) return setMsg("Use 4–8 digits");
    try {
      await setVaultPin(next, hasPin ? current : null);
      setMsg("Saved");
      setHasPin(true);
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      setMsg(err.message);
    }
  }

  return (
    <form className="settings-row" onSubmit={save}>
      <div className="settings-row-label">
        <strong>Vault PIN</strong>
        <small>4–8 digits. Required to open Vault. Auto-locks after inactivity.</small>
      </div>
      <div className="settings-row-control" style={{ display: "grid", gap: 8 }}>
        {hasPin && (
          <input
            type="password"
            inputMode="numeric"
            placeholder="Current PIN"
            value={current}
            onChange={(e) => setCurrent(e.target.value.replace(/\D/g, ""))}
            className="settings-input"
          />
        )}
        <input
          type="password"
          inputMode="numeric"
          placeholder="New PIN"
          value={next}
          onChange={(e) => setNext(e.target.value.replace(/\D/g, ""))}
          className="settings-input"
        />
        <input
          type="password"
          inputMode="numeric"
          placeholder="Confirm new PIN"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ""))}
          className="settings-input"
        />
        <button type="submit" className="settings-action-btn">
          {hasPin ? "Change PIN" : "Set PIN"}
        </button>
        {msg && (
          <small style={{ color: msg === "Saved" ? "var(--success, #30a46c)" : "var(--danger, #e5484d)" }}>
            {msg}
          </small>
        )}
      </div>
    </form>
  );
}


// ─── Debounced text input — saves 500ms after last keystroke ─────────────

function DebouncedInput({ value: initialValue, onChange, ...props }) {
  const [localValue, setLocalValue] = useState(initialValue ?? "");
  const timeoutRef = useRef(null);

  // Sync with external value when it changes (e.g., after initial load)
  useEffect(() => {
    setLocalValue(initialValue ?? "");
  }, [initialValue]);

  function handleChange(e) {
    const newValue = e.target.value;
    setLocalValue(newValue);

    // Clear previous timeout
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    // Save after 500ms of no typing
    timeoutRef.current = setTimeout(() => {
      onChange(newValue);
    }, 500);
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return <input {...props} value={localValue} onChange={handleChange} />;
}

function DebouncedTextarea({ value: initialValue, onChange, ...props }) {
  const [localValue, setLocalValue] = useState(initialValue ?? "");
  const timeoutRef = useRef(null);

  useEffect(() => {
    setLocalValue(initialValue ?? "");
  }, [initialValue]);

  function handleChange(e) {
    const newValue = e.target.value;
    setLocalValue(newValue);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      onChange(newValue);
    }, 500);
  }

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return <textarea {...props} value={localValue} onChange={handleChange} />;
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

// ─── Push notification control ─────────────

function PushNotificationControl() {
  const { supported, subscribed, loading, error, subscribe, unsubscribe } =
    usePushSubscription();

  if (!supported) {
    return <span className="detail-muted">Not supported on this browser</span>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
      <button
        className={subscribed ? "settings-danger-btn" : "settings-action-btn"}
        onClick={subscribed ? unsubscribe : subscribe}
        disabled={loading}
      >
        {loading ? (
          <Loader2 size={12} className="spin" />
        ) : subscribed ? (
          <>Disable</>
        ) : (
          <>Enable</>
        )}
      </button>
      {error && <small style={{ color: "var(--danger, #e5484d)" }}>{error}</small>}
    </div>
  );
}

// ─── Test push button ─────────────

function TestPushButton() {
  const [status, setStatus] = useState(null); // null | "sending" | "sent" | "error"
  const [detail, setDetail] = useState("");

  async function sendTest() {
    setStatus("sending");
    setDetail("");
    try {
      const token = getToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL || "http://localhost:4000"}/daybook/push/test`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `Status ${res.status}`);

      if (data.sent > 0) {
        setStatus("sent");
        setDetail(`Sent to ${data.sent} device${data.sent === 1 ? "" : "s"}${data.errors ? `, ${data.errors} failed` : ""}`);
      } else {
        setStatus("error");
        setDetail(data.skipped ? `Skipped: ${data.skipped}` : "No devices subscribed");
      }
    } catch (err) {
      setStatus("error");
      setDetail(err.message);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
      <button className="settings-action-btn" onClick={sendTest} disabled={status === "sending"}>
        {status === "sending" ? <Loader2 size={12} className="spin" /> : "Send test"}
      </button>
      {status === "sent" && <small style={{ color: "var(--success, #30a46c)" }}>{detail}</small>}
      {status === "error" && <small style={{ color: "var(--danger, #e5484d)" }}>{detail}</small>}
    </div>
  );
}