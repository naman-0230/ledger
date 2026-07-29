
📱 Real Missing Features
Things that would genuinely change how you use it:

PWA (Progressive Web App) support — 1 hour of work → install Daybook as an "app" on your phone home screen, works offline. Massively increases how often you'll open it. This is probably the single highest ROI thing you could add.
(already searched on arena)


Command palette — press ⌘K for search now, but expand it: type "add task groceries" and it creates one. Type "go finance" and jumps there. Type "export" and downloads backup. Basically a keyboard-driven interface for power use.

How password storage works in what I proposed
The master password
Not stored anywhere directly
You type it → app runs it through Argon2 (a slow, secure hashing function) → produces a hash
The hash gets stored in your Postgres database (never the actual password)
Next time you type your password, we hash it again and compare hashes
This is the same technique banks, Google, and 1Password use
The individual secrets (each password/PIN/note)
Encrypted before saving using AES-256-GCM (military-grade)
The encryption key is derived from your master password on-the-fly
Stored in Postgres as unreadable ciphertext like aG9BJ2kL9m...
Only decryptable when you're actively unlocked (master password entered)
Auto-locks after 5 minutes of inactivity → key wiped from memory
What this means practically
If someone opens your Postgres DB directly → they see hashes and ciphertext. Useless without your master password.
If someone steals your .env.local → doesn't help, secrets aren't there.
If your backup JSON leaks → secrets are still encrypted inside it.
If someone shoulder-surfs while you're unlocked → they see everything. That's you leaving your session open.
⚠️ Now the honest brutal truth
Should you use this instead of a real password manager?
No. You should not.

Here's why:

1. Sync problem
Your Daybook lives on one computer running Postgres locally
Your passwords need to be on your phone, your work laptop, your tablet
Bitwarden syncs across every device for free. Daybook can't (unless you deploy it, which is more attack surface)
2. Recovery problem
Lose your master password in Daybook → passwords are gone forever, permanently, no recovery
Lose your Bitwarden master password → same result, but Bitwarden has emergency access, family sharing, printed emergency sheets, biometric unlock, etc.
3. Attack surface problem
A real password manager has a security team, gets audited, publishes transparency reports, has bug bounties
Daybook has me and you
I can write correct crypto code (I will), but I can't provide the operational security a dedicated tool does
4. Auto-fill problem
Bitwarden auto-fills passwords in your browser + phone apps
Daybook can't. You'll copy-paste every time. You'll get frustrated in a week.
5. Breach notification problem
Bitwarden tells you when a saved password appears in a data breach
Daybook can't (it would need an integration with HaveIBeenPwned)
6. The "single-app-life" problem
Storing your Daybook password inside Daybook is a chicken-and-egg
Storing your Gmail password inside an app you access through Gmail-linked accounts is fragile
🎯 What I actually recommend
Use a real password manager for actual passwords:
Bitwarden — free, open source, works everywhere, sync included, actually secure
1Password — $3/mo, best UX, family sharing
Proton Pass — free tier, from the Swiss privacy company
Use Daybook's "Secrets" section for stuff a password manager is overkill for:
Wifi passwords — the café you stayed at, the airbnb, your neighbor's, home network
Software license keys — Adobe, Sublime, apps you paid for
Recovery codes — 2FA backup codes for accounts (though these arguably belong in password manager too)
PIN reminders — the safe code, the garage door, the ATM PIN hint
API keys for personal projects — dev keys you use in code
Non-critical usernames/handles — old accounts, forum handles, gamer tags
Server details — SSH ports, VPS IPs, docker configs
Passwords for accounts that don't have real value — old accounts, throwaway signups
Secret notes — the location where you hid something, an emergency phone number, a will's location












///////////////////////////////
Notes / things to be aware of
Fonts — Your CSS uses var(--font-sans) and var(--font-serif-custom). In Next.js those came from next/font. We'll need to load them differently in Vite. When we get to layout.tsx, I'll tell you how (probably via <link> in index.html or @import from Google Fonts).

accent-custom variable — Same thing, comes from Next.js theming. We'll handle when we get there.

.dark class — Your dark mode is toggled via a class on some parent element. We'll wire that up in App.jsx later.

 Backend implication (for later)
The DEFAULT_NEWS_FEEDS list will be fetched by the backend, not the frontend. Browsers cannot fetch RSS feeds directly due to CORS. When we build the Express backend, we'll:

Move DEFAULT_NEWS_FEEDS there (or read it via API)
Backend parses RSS and returns clean JSON to frontend
For now, keeping it in frontend is fine — we're not touching functionality yet.


📝 Note about /focus-bg.jpg
Your config references photoUrl: "/focus-bg.jpg". In Vite, files in the public/ folder are served from /. So if you use the photo focus card mode, place the image at:

text

frontend/public/focus-bg.jpg
Currently it's set to mode: "quotes" so the photo isn't used — no problem yet.

🔴 Backend note
When we build the Express backend:

revisions will be a backend module. Every PATCH /items/:id and DELETE /items/:id route will call recordRevision() internally.
Frontend never touches revision logic directly.

for life-hub
⚠️ Major Issues Requiring Decisions
1. All 20+ fetch("/api/...") calls
These currently hit Next.js API routes that don't exist in Vite. Two options:

Option A (RECOMMENDED): Convert them all to ${import.meta.env.VITE_API_URL}/... — so the future Express backend is what they call. Frontend won't work fully until backend exists.
Option B: Keep the paths as /api/... and add a Vite proxy later. Same result eventually but requires more setup.
👉 I'll go with Option A — clean, matches your original rules.

2. Routing conflict
This component uses internal view state to switch pages (Home, Plan, Grow etc.) rather than URL routes. But it also uses next/link for /tags and /manifesto.

Two ways to handle this:

Keep the internal view switching (simplest, matches your original) and use React Router only for /tags and /manifesto
Convert everything to URL routes
👉 I'll go with the first option — matches your original UX exactly, less refactoring, safer conversion. This means LifeHub is rendered at route / in App.jsx.

3. Modal system uses ~20 imported modal components that don't exist yet
I'll keep the imports as-is. When you convert each modal file later, they'll fill in. Meanwhile, dev server will error on missing imports.

👉 Fix: I'll comment out the missing modal imports and stub them so the app runs. As you convert each modal, you'll uncomment its import.

4. Same problem with view components
Same solution — stub for now.


🔴 Backend endpoints needed (for later Express build)
Log these — we'll implement them in the backend:

text

GET    /items                          → { items: [...] }
GET    /items?archived=true            → { items: [...] }
POST   /items                          → { item: {...} }
PATCH  /items/:id                      → 200 OK
DELETE /items/:id                      → 200 OK (soft-archive)
POST   /items/bulk                     → { affected: n }
POST   /items/rollover                 → 200 OK
GET    /checkins                       → { checkins: [...] }
POST   /checkins                       → 200 OK
GET    /notifications                  → { notifications: [...] }
GET    /backup                         → full backup JSON
POST   /backup?confirmed=true          → { restoredItems, restoredCheckins, skippedDuplicates }
POST   /backup?mode=merge              → same shape

🔴 Backend endpoints needed (log for later)
text

POST   /items/:id/attachments                              → uploads one
DELETE /items/:id/attachments?attachmentId=xxx             → removes one


🔴 Backend endpoints log (running list)
Endpoint	Used by
GET /items	LifeHub
GET /items?archived=true	LifeHub
POST /items	LifeHub
PATCH /items/:id	LifeHub, TaskRow
DELETE /items/:id	LifeHub
POST /items/bulk	LifeHub (BulkBar)
POST /items/rollover	LifeHub
GET /checkins	LifeHub
POST /checkins	LifeHub
GET /notifications	LifeHub
GET /backup	LifeHub
POST /backup	LifeHub
POST /items/:id/attachments	AttachmentZone
DELETE /items/:id/attachments?attachmentId=x	AttachmentZone


🔴 Backend endpoint needed
text

POST /import/csv

🔴 Backend endpoints (running list — additions)
text

GET  /news?category=&limit=       → { headlines: [...], fetchedAt: ISO }

Backend note
This is the shared save-item hook used by ALL modals. Every modal POSTs/PATCHes via this. Backend routes:

text

POST   /items       → create
PATCH  /items/:id   → update
Already in the running list. ✅

🔴 Backend endpoints (add to running list)
text

GET  /items/:id           → { item: {...} }   (single item fetch)
POST /items/duplicate     → { item: newItem }


🔴 Backend endpoint (add to running list)
text

GET /items/history/:id    → { revisions: [...] }


🔴 Full Backend Endpoints List (for later Express build)
text

# Items
GET    /items                                     → { items: [...] }
GET    /items?archived=true                       → { items: [...] }
GET    /items/:id                                 → { item: {...} }
GET    /items/history/:id                         → { revisions: [...] }
POST   /items                                     → { item: {...} }
PATCH  /items/:id                                 → 200 OK
DELETE /items/:id                                 → 200 OK (soft-archive)
POST   /items/bulk                                → { affected: n }
POST   /items/rollover                            → 200 OK
POST   /items/duplicate                           → { item: newItem }
POST   /items/:id/attachments                     → attach one
DELETE /items/:id/attachments?attachmentId=xxx    → delete one

# Checkins
GET    /checkins                                  → { checkins: [...] }
POST   /checkins                                  → 200 OK

# Notifications
GET    /notifications                             → { notifications: [...] }

# Backup / Import
GET    /backup                                    → full backup JSON
POST   /backup?confirmed=true                     → { restoredItems, restoredCheckins, skippedDuplicates }
POST   /backup?mode=merge                         → same shape
POST   /import/csv                                → { imported, skipped }

# News
GET    /news?category=&limit=                     → { headlines: [...], fetchedAt: ISO }