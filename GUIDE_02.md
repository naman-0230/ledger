# Daybook: Architecture & Custom Logic Guide

> **Purpose:** This document captures every non-obvious architectural decision, custom mechanism, and "gotcha" in the Daybook codebase. If you hand this project to a new developer or AI assistant, providing this file will prevent hours of misdiagnosis.

---

## 1. Vault PIN System

The Vault PIN is a **second layer of authentication** that protects sensitive items (documents, insurance policies, warranties) even after the user has logged into Daybook. It is deliberately designed to be **volatile** — it should never survive a page reload.

### How It Works

| Layer | Mechanism | Location |
|-------|-----------|----------|
| **PIN Storage** | Argon2id hash stored in `auth_user.vault_pin_hash` | PostgreSQL |
| **Unlock Token** | Short-lived JWT (`scope: "vault"`, 10 min expiry) | JS closure variable in memory |
| **Session Token** | Standard JWT (`uid`, 30 day expiry) | `localStorage` key `pulse_auth_token` |

### State Location

The vault unlock token is stored in a **JavaScript closure variable** inside `frontend/src/lib/vaultLock.js`:

```javascript
let memToken = null;   // ← Lives only in RAM
let tokenExp = 0;      // ← Expires after 10 minutes
```

It is deliberately **NOT** in `localStorage` or `sessionStorage`. This means:

- Opening a new tab → vault is locked.
- Refreshing the page (F5) → vault is locked.
- Closing and reopening the browser → vault is locked.

### Auto-Lock Triggers

| Trigger | Mechanism | File |
|---------|-----------|------|
| Page refresh / navigation | Closure variable is destroyed | Browser runtime |
| Tab hidden for > 3 minutes | `visibilitychange` event listener | `vaultLock.js` (bottom of file) |
| Token expiry (10 min) | `Date.now() > tokenExp` check in `getVaultToken()` | `vaultLock.js` |
| Manual lock | User clicks the 🔒 Lock button in `VaultView` header | `VaultView.jsx` → `clearVaultToken()` |

### Lockout Mechanism

- 5 incorrect PIN attempts → vault locks for 15 minutes (server-side).
- Tracked via `auth_user.vault_pin_attempts` and `auth_user.vault_pin_locked_until`.
- Enforced in `backend/src/utils/vaultPin.js` → `bumpAttempt()`.

### Manual SQL Override (Emergency)

If you lock yourself out during testing, run this in your Supabase/PostgreSQL SQL editor:

```sql
UPDATE auth_user
SET vault_pin_attempts = 0,
    vault_pin_locked_until = NULL;
```

### Critical: 401 Isolation

The vault unlock endpoint (`POST /vault-pin/unlock`) returns 401 on a wrong PIN. This must **not** trigger a full Daybook logout. See Section 9 for how this is handled.

---

## 2. Dark Mode Anti-Flash

### The Problem

React takes 50–200ms to hydrate. If dark mode is read from React state (`useState`), the browser paints a white screen first, then snaps to dark — a jarring flash.

### The Fix

A raw `<script>` tag inside `frontend/index.html` runs before React loads. It reads `localStorage` and applies the `.dark` class to `<html>` and `<body>` immediately:

```html
<!-- Inside <head> of index.html, BEFORE the React bundle -->
<script>
  (function() {
    const theme = localStorage.getItem("daybook-theme");
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
      document.body.classList.add("dark");
    }
  })();
</script>
```

### Maintenance Warning

⚠️ If you ever change the `localStorage` key (currently `"daybook-theme"`) in `LifeHub.jsx` or Settings, you must also update this raw script in `index.html`. Otherwise the anti-flash will break and the white flash will return.

The React-side theme toggle is in `src/pages/LifeHub.jsx`:

```javascript
const LS_THEME_KEY = "daybook-theme";
const [dark, setDark] = useState(() => lsGet(LS_THEME_KEY) === "dark");
```

---

## 3. PWA & Web Push Notifications

### Service Worker Architecture

| Component | File | Responsibility |
|-----------|------|-----------------|
| PWA manifest | `frontend/public/manifest.json` | App name, icons, display mode |
| Vite PWA plugin | `frontend/vite.config.js` | Precaching, offline fallback |
| Push handler | `frontend/public/sw-push.js` | Receives push payloads, shows notification banners |
| Push subscription | `frontend/src/components/shared/PushNotifier.jsx` | Requests permission, sends subscription to backend |
| Backend scheduler | `backend/src/services/daybookPushScheduler.js` | Sends periodic push notifications |

### iOS Limitations

On iPhones, Web Push notifications do not work in standard Safari. The user must:

1. Open Daybook in Safari.
2. Tap **Share → Add to Home Screen**.
3. Open the installed PWA version.
4. Grant notification permission from the installed app.

Only the installed PWA has permission to request Push Notifications from Apple.

### Security Note

⚠️ The backend sends JSON payloads through Apple/Google push relay servers. Never include sensitive Vault data (PINs, document contents, financial details) in the push notification body. Keep payloads generic (e.g., "You have 3 items expiring this week").

---

## 4. Frontend "Magic" Calculations

Several features are calculated entirely on the frontend at render time. There are no backend cron jobs or database columns for these. A new developer might search the DB schema and get confused.

### Habit Streaks

- No streak column exists in the database.
- Calculated dynamically by `habitStreak(habitId, checkins)` in `frontend/src/lib/utils.js`.
- Algorithm: walks backward from today's date through the `habit_checkins` array, counting consecutive days with a check-in.
- Streak celebration (confetti + toast) is triggered in `LifeHub.jsx` by comparing `previousStreaks.current` against the new streak on each checkins data change.

### Recent Activity Batching

- On the Home Page, "Added Canvas tote bag +13 more" is calculated in `RecentActivityTile.jsx`.
- Items are grouped together if they were created in the same section within 120,000 milliseconds (2 minutes) of each other.
- This prevents the home feed from being flooded when importing backups or bulk-adding items.

### Overdue Status

- No `is_overdue` column exists.
- Overdue = `dateDistance(dueDate) < 0` (calculated in `frontend/src/lib/utils.js`).
- The `dateDistance` function returns the number of days between today and the given date. Negative = past due.

### Expiration Status (Vault)

- Items are classified as `expired`, `expiring` (≤60 days), `active`, or `no-expiry`.
- Calculated by `getExpirationStatus(item)` in `VaultView.jsx`.
- The 60-day threshold is configurable via `EXPIRING_THRESHOLD_DAYS` constant at the top of `VaultView.jsx`.

---

## 5. Security & Idle Logout

### Idle Auto-Logout Timer

- **Location:** `useEffect` inside `src/pages/LifeHub.jsx` (placed right after the Theme useEffect).
- **Timeout:** 30 minutes of no mouse movement, keystrokes, scrolling, or touch.
- **Action:** Removes `pulse_auth_token` from `localStorage` and redirects to `/`.
- **Tracked events:** `mousedown`, `mousemove`, `keypress`, `scroll`, `touchstart`.

```javascript
// Inside LifeHub.jsx
useEffect(() => {
    const IDLE_TIMEOUT_MINUTES = 30;
    let idleTimer;
    function resetIdleTimer() {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
            localStorage.removeItem("pulse_auth_token");
            window.location.href = "/";
        }, IDLE_TIMEOUT_MINUTES * 60 * 1000);
    }
    const events = ["mousedown", "mousemove", "keypress", "scroll", "touchstart"];
    events.forEach(e => document.addEventListener(e, resetIdleTimer, { passive: true }));
    resetIdleTimer();
    return () => {
        if (idleTimer) clearTimeout(idleTimer);
        events.forEach(e => document.removeEventListener(e, resetIdleTimer));
    };
}, []);
```

### Backend Kill Switches

If your AI API keys are leaking or Pulse is being abused, you can instantly disable entire route groups via Railway Environment Variables — no code deploy required.

| Env Variable | Effect | HTTP Response |
|--------------|--------|----------------|
| `DISABLE_AI=true` | Blocks `/ai/*` and `/ai/daybook/*` | 503 Service Unavailable |
| `DISABLE_PULSE=true` | Blocks all `/pulse/*` routes (except `/pulse/auth` and `/pulse/settings`) | 503 Service Unavailable |

**Implementation:** `backend/src/index.js` — the `aiKillSwitch` and `pulseKillSwitch` middleware functions are inserted before the AI and Pulse routers.

**To re-enable:** Simply remove the env variable or set it to `false`, then restart the Railway service.

---

## 6. Attachment Upload Strictness

### Limits

| Constraint | Value | Location |
|------------|-------|----------|
| Max file size | 2 MB per file | `MAX_BYTES = 2 * 1024 * 1024` |
| Max attachments per item | 5 | `MAX_ATTACHMENTS = 5` |
| Storage | Base64 dataUrl inside `hub_items.attachments` JSONB column | PostgreSQL |

### MIME Validation (Two-Layer)

The backend does not trust the declared `mimeType` field alone. It performs two checks in `backend/src/routes/attachments.js`:

1. **Whitelist check:** Is the declared `mimeType` in `ALLOWED_MIME_PATTERNS`?
2. **Content verification:** Does the actual `dataUrl` string start with the correct Base64 prefix for that MIME type?

```javascript
const ALLOWED_MIME_PATTERNS = {
  "image/jpeg": /^data:image\/jpeg;base64,/i,
  "image/png":  /^data:image\/png;base64,/i,
  "image/webp": /^data:image\/webp;base64,/i,
  "image/gif":  /^data:image\/gif;base64,/i,
  "application/pdf": /^data:application\/pdf;base64,/i,
};

// Layer 1: Is the MIME type allowed?
const pattern = ALLOWED_MIME_PATTERNS[mimeType];
if (!pattern) return res.status(400).json({ error: "Unsupported file type." });

// Layer 2: Does the dataUrl actually match the declared MIME?
if (!pattern.test(dataUrl)) return res.status(400).json({ error: "File content does not match declared MIME type." });
```

This prevents an attacker from declaring `mimeType: "image/jpeg"` while sending `data:text/html;base64,...` containing malicious JavaScript.

### Blocked Formats

- `.svg` files are intentionally blocked. SVGs can contain embedded `<script>` tags, making them the #1 vector for stored XSS attacks via image uploads.
- If you need to allow a new format (e.g., PDF), add the exact Base64 regex to `ALLOWED_MIME_PATTERNS`.

---

## 7. CORS Configuration

### Current Implementation

The CORS configuration in `backend/src/index.js` uses an explicit allowlist of origins:

```javascript
const allowedOrigins = [
  "http://localhost:5173",       // Vite dev server
  "http://localhost:3000",       // Alternative dev port
  process.env.PULSE_URL,         // Pulse production URL
  process.env.DAYBOOK_URL,       // Daybook production URL
].filter(Boolean);
```

Requests from origins not in this list are blocked and logged as security events (`cors_blocked`).

### How to Add Preview Deployments

If you use Vercel Preview Deployments or Railway Preview branches, you need to add those origins. Options:

**Option A — Add specific preview URLs to Railway env:**

```
DAYBOOK_URL=https://daybook-git-feature-xyz.vercel.app
```

**Option B — Add a regex matcher (if you need wildcard preview support):**

```javascript
// Add this inside the cors origin callback, before the block:
if (/\.vercel\.app$/.test(origin)) return cb(null, true);
if (/\.up\.railway\.app$/.test(origin)) return cb(null, true);
```

⚠️ Be cautious with wildcard regex patterns. They should only match your own deployment domains, not arbitrary third-party origins.

### Credentials

`credentials: true` is set, which means the browser will send cookies and Authorization headers with cross-origin requests. This is required because Daybook uses Bearer tokens in the Authorization header.

---

## 8. Mobile Breakpoints (The Magic Numbers)

These are the critical CSS breakpoints used throughout `global.css` and component stylesheets:

| Breakpoint | Trigger | What Changes |
|------------|---------|----------------|
| `max-width: 860px` | Tablet / small laptop | Home page collapses from 2-column grid to single vertical stack. Sidebar becomes an overlay. |
| `max-width: 768px` | Standard mobile | Calendar Week view switches to horizontal scroll. Forms and dropdowns switch to `flex-wrap: wrap`. Modal widths go to 100%. |
| `max-width: 620px` | Compact mobile (iPhone SE, etc.) | Topbar Search shrinks to icon-only. Notification Bell repositions. Font sizes reduce slightly. |

### Maintenance Note

If you redesign the layout or add new responsive components, always test at all three breakpoints. The sidebar overlay behavior (`.sidebar-open` class + `.sidebar-backdrop` div) is controlled in `LifeHub.jsx` and styled in `global.css`.

---

## 9. The Global 401 Interceptor (⚠️ Critical)

Daybook has two layers of 401 handling. Both must be aware of vault PIN routes to prevent a wrong PIN from logging you out of the entire app.

### Layer 1: Global `window.fetch` Override (Primary)

**File:** `frontend/src/main.jsx` (very top of the file, before all imports)

This is a monkey-patch of the browser's native `fetch()` function. It intercepts every network request in the app:

```javascript
const _fetch = window.fetch;
window.fetch = async function (input, init = {}) {
  const url = typeof input === "string" ? input : (input && input.url ? input.url : "");
  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";
  const isBackendCall = url && (url.startsWith(API_URL) || url.startsWith("/"));

  // Auto-attach Bearer token to all backend calls
  if (isBackendCall) {
    const token = localStorage.getItem("pulse_auth_token");
    if (token) {
      init.headers = { ...(init.headers || {}), Authorization: `Bearer ${token}` };
    }
  }

  const res = await _fetch(input, init);

  // Auto-logout on 401 — EXCEPT for vault PIN routes
  const isVaultRoute =
    typeof url === "string" &&
    (url.includes("/vault-pin") ||
     url.includes("/vault/unlock") ||
     url.includes("/vault/verify") ||
     url.includes("/vault/status"));

  if (res.status === 401 && !isVaultRoute && localStorage.getItem("pulse_auth_token")) {
    localStorage.removeItem("pulse_auth_token");
    if (!window.__DAYBOOK_AUTH_RELOAD_GUARD) {
      window.__DAYBOOK_AUTH_RELOAD_GUARD = true;
      window.location.reload();
    }
  }

  return res;
};
```

**Why this matters:** Without the `isVaultRoute` exception, typing the wrong Vault PIN would trigger `localStorage.removeItem("pulse_auth_token")` and `window.location.reload()`, kicking you to the Daybook login screen.

### Layer 2: `apiFetch` Wrapper (Secondary)

**File:** `frontend/src/lib/authapi.js`

This is the application-level fetch wrapper used by `authApi` calls (login, logout, status, setup). It has its own 401 check:

```javascript
if (res.status === 401) {
  const isVaultRoute =
    typeof path === "string" &&
    (path.includes("/vault-pin") ||
     path.includes("/vault/unlock") ||
     path.includes("/vault/verify") ||
     path.includes("/vault/status"));

  if (!isVaultRoute) {
    setToken(null);
    if (!window.location.pathname.includes("/login") && !window.location.pathname.includes("/setup")) {
      window.location.href = "/";
    }
  }
}
```

### Layer 3: Vault's Own Fetch (Isolated)

**File:** `frontend/src/lib/vaultLock.js`

The vault uses its own `vaultFetch()` function that calls the native `fetch()` directly (bypassing `apiFetch`). It handles 401 errors internally by throwing typed errors (`wrong_pin`, `locked`, `session`) that the `VaultPinModal` catches and displays inline.

### Maintenance Rule

⚠️ If you add any new PIN-protected or vault-related routes to the backend, you must add the new path pattern to the `isVaultRoute` check in **both** `main.jsx` and `authapi.js`. Otherwise, a 401 from that route will trigger a full logout.

---

## Appendix A: File Map (Key Files)

| Purpose | Frontend | Backend |
|---------|----------|---------|
| Auth login/logout | `src/lib/authapi.js` | `src/routes/auth.js` |
| Auth middleware | — | `src/middleware/auth.js` |
| Vault PIN logic | `src/lib/vaultLock.js` | `src/utils/vaultPin.js` |
| Vault PIN routes | `src/components/vault/VaultPinModal.jsx` | `src/routes/vault-pin.js` |
| Vault view | `src/components/views/VaultView.jsx` | — |
| Vault middleware | — | `src/middleware/requireVaultUnlock.js` |
| Global 401 interceptor | `src/main.jsx` (top of file) | — |
| TOTP encryption | — | `src/utils/encryption.js` |
| Rate limiting | — | `src/middleware/rateLimit.js` |
| Security logging | — | `src/services/securityLog.js` |
| Idle logout | `src/pages/LifeHub.jsx` | — |
| Kill switches | — | `src/index.js` |
| Attachments | — | `src/routes/attachments.js` |
| Dark mode anti-flash | `index.html` (raw `<script>`) | — |
| Theme toggle | `src/pages/LifeHub.jsx` | — |
| Habit streaks | `src/lib/utils.js` → `habitStreak()` | — |
| Push notifications | `public/sw-push.js` | `src/services/daybookPushScheduler.js` |

---

## Appendix B: Environment Variables Reference

| Variable | Required | Default | Purpose |
|----------|----------|---------|---------|
| `JWT_SECRET` | ✅ Yes | — | Signs all JWT tokens (auth + vault unlock) |
| `ENCRYPTION_KEY` | ✅ Yes | — | 64 hex chars (32 bytes) for AES-256-GCM TOTP encryption |
| `DATABASE_URL` | ✅ Yes | — | PostgreSQL connection string |
| `VITE_API_URL` | ✅ Yes (frontend) | `http://localhost:4000` | Backend API URL |
| `SESSION_DAYS` | No | 30 | Auth session duration in days |
| `VAULT_UNLOCK_MINUTES` | No | 10 | Vault unlock token duration |
| `DISABLE_AI` | No | false | Kill switch: set to `"true"` to disable AI routes |
| `DISABLE_PULSE` | No | false | Kill switch: set to `"true"` to disable Pulse routes |
| `AUTO_SYNC_ENABLED` | No | true | Enable/disable Pulse email auto-sync |
| `DAYBOOK_PUSH_ENABLED` | No | true | Enable/disable push notification scheduler |
| `SETUP_TOKEN` | No | — | Optional token required for initial auth setup |
| `DAYBOOK_URL` | No | — | Production frontend URL (for CORS) |
| `PULSE_URL` | No | — | Production Pulse URL (for CORS) |

---

## Appendix C: General Best Practices *(supplemental — adapt to your actual setup)*

> Everything below this line was **not** in the original source document. It's generic, framework-agnostic guidance worth filling in with project-specific detail as the codebase evolves — treat it as a scaffold, not as documented fact about Daybook.

### C.1 Suggested Sections to Fill In Over Time

- **Database schema & migrations** — how migrations are run (e.g. Prisma/Knex/raw SQL), naming conventions, and rollback procedure.
- **Testing strategy** — what's covered by unit vs. integration vs. e2e tests, and how to run each locally (`npm test`, `npm run test:e2e`, etc.).
- **CI/CD pipeline** — what triggers a deploy, which checks gate a merge, and how staging differs from production.
- **Logging & observability** — where logs go (stdout, a log aggregator, Railway logs), log levels used, and how to correlate a frontend error with a backend request (e.g. request IDs).
- **Backup & disaster recovery** — how/when the database is backed up, and the exact restore procedure.
- **Third-party service dependencies** — a table of external services (email provider, push relay, AI provider, storage) with what breaks if each goes down.
- **Known technical debt** — a running list of "should fix eventually" items so they aren't rediscovered from scratch each time.

### C.2 General Security Hygiene Checklist

- Rotate `JWT_SECRET` and `ENCRYPTION_KEY` on a defined schedule or immediately after any suspected leak; invalidate existing sessions when you do.
- Rate-limit auth and vault-unlock endpoints separately from general API traffic — brute-force protection on one shouldn't be assumed to cover the other.
- Log security-relevant events (`cors_blocked`, failed vault attempts, kill-switch toggles) with enough context to investigate later, but never log secrets, tokens, or vault contents.
- Keep dependency versions current; run `npm audit` (or equivalent) as part of CI, not just manually.
- Any new endpoint that touches sensitive data should be reviewed against the same two-layer validation pattern used for attachments (declared type + actual content).

### C.3 Onboarding Checklist for a New Developer or AI Assistant

1. Read this document in full before touching auth, vault, or the 401 interceptor.
2. Set up local `.env` using Appendix B as the reference; confirm the app boots with `DISABLE_AI` and `DISABLE_PULSE` unset.
3. Trigger each auto-lock condition for the vault manually (refresh, 3-minute tab hide, manual lock) to see the behavior firsthand.
4. Test at all three mobile breakpoints (860px, 768px, 620px) before shipping any layout change.
5. Before adding a new vault or PIN-protected route, update the `isVaultRoute` check in **both** `main.jsx` and `authapi.js` in the same commit.

### C.4 Documentation Maintenance

Treat this file as a living document:

- Any time a "magic number," env var, or non-obvious mechanism is added, add it here in the same pull request — not as a follow-up.
- When a mechanism described here is deprecated or replaced, delete the section rather than leaving it to rot; stale architecture docs are worse than no docs.
- Keep Appendix A (File Map) in sync whenever a listed file is renamed or moved.
