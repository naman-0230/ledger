# Pulse + Daybook — Recovery & Operations Guide

> Save this file somewhere safe. It contains procedures you'll need if things go wrong.

---

## Table of Contents

1. [Lost Phone (TOTP Recovery)](#1-lost-phone-totp-recovery)
2. [Forgot Master Password](#2-forgot-master-password)
3. [Locked Out Completely](#3-locked-out-completely)
4. [Gmail OAuth Tokens Expired](#4-gmail-oauth-tokens-expired)
5. [Railway Backend Down](#5-railway-backend-down)
6. [Supabase Issues](#6-supabase-issues)
7. [Groq Model Deprecated](#7-groq-model-deprecated)
8. [Gmail Watch Subscriptions Expired](#8-gmail-watch-subscriptions-expired)
9. [Encryption Key Lost](#9-encryption-key-lost)
10. [Rate Limiting Issues](#10-rate-limiting-issues)
11. [Common Maintenance Tasks](#11-common-maintenance-tasks)
12. [Upgrading to Semantic Search (Future)](#12-upgrading-to-semantic-search-future)
13. [Environment Variables Reference](#13-environment-variables-reference)

---

## 1. Lost Phone (TOTP Recovery)

If you lose the phone with Google Authenticator:

### If you saved the TOTP secret (backup code)

1. Install Google Authenticator on new phone
2. Add account manually → paste the saved TOTP secret
3. Login normally with password + new TOTP code

### If you did NOT save the TOTP secret

You need direct database access to reset auth.

1. Open Supabase SQL Editor
2. Run:
   ```sql
   -- Delete existing auth (forces re-setup)
   DELETE FROM auth_sessions;
   DELETE FROM auth_user;
   ```
3. You also need the `SETUP_TOKEN` from Railway env vars
4. Open Pulse → it will show the Setup screen
5. Set new password + scan new QR code
6. **THIS TIME: save the TOTP secret somewhere safe**

### Prevention

- Screenshot the QR code during setup
- Copy the text secret and save in a password manager
- Store in an encrypted note or physical paper in a safe place

---

## 2. Forgot Master Password

There is NO password recovery mechanism. The password is bcrypt-hashed and unrecoverable.

### Reset procedure

1. Open Supabase SQL Editor
2. Run:
   ```sql
   DELETE FROM auth_sessions;
   DELETE FROM auth_user;
   ```
3. Open Pulse → Setup screen appears
4. Set new password
5. Scan QR for TOTP
6. All existing sessions are invalidated

### Notes

- Your email data, settings, rules, topics are NOT affected
- Only the auth credentials are reset
- You need to log in again on all devices

---

## 3. Locked Out Completely

If both password AND TOTP are lost AND you can't access Supabase:

### Option A: Supabase Dashboard Access

1. Go to https://supabase.com/dashboard
2. Log in with your Supabase account
3. Select your project → SQL Editor
4. Follow steps from Section 1 or 2 above

### Option B: Emergency Backend Override

1. Go to Railway Dashboard
2. Set env var: `DEV_BYPASS_AUTH=true`
3. Wait for redeploy (~30 seconds)
4. Access Pulse → no login required
5. Go to Supabase → delete auth_user table contents
6. Remove `DEV_BYPASS_AUTH` from Railway (or set to false)
7. Open Pulse → Setup screen
8. Set new credentials

**⚠️ WARNING:** While DEV_BYPASS_AUTH=true, ANYONE with your Railway URL can access everything. Keep it on for minimum time possible. Railway ignores this in NODE_ENV=production, so you may also need to temporarily set NODE_ENV=development.

### Option C: If you can't access Railway either

You need to recover your Railway account first (email-based recovery via railway.app).

---

## 4. Gmail OAuth Tokens Expired

Symptoms: sync returns `invalid_grant` for some or all accounts.

### Cause

- Google OAuth tokens in "Testing" mode expire every 7 days
- Password changes on Gmail invalidate tokens
- Manually revoking app access invalidates tokens

### Fix

1. Open Pulse → Accounts page
2. Disconnect the broken account(s)
3. Click "Connect Gmail" → re-authorize
4. Sync should work again

### If ALL accounts are broken

```sql
-- Check which are broken
SELECT id, email_address, is_active FROM pulse_accounts;
```

Disconnect + reconnect each from the Pulse UI.

### Prevention

- Publish your Google Cloud OAuth app (OAuth consent screen → Publish App)
- This changes token lifetime from 7 days to indefinite
- You already did this — tokens shouldn't expire unless you change Gmail passwords

---

## 5. Railway Backend Down

### Check status

1. Go to https://railway.app → your project
2. Check Deployments tab → is latest deploy green?
3. Check Logs → any crash errors?

### Common causes

- Out of Railway free tier hours (500 hours/month)
- Build failure on latest push
- Memory/CPU limits exceeded
- Missing env variable after change

### Quick fix

- If build failed: check error, fix code, push again
- If out of hours: wait for month reset, or upgrade plan
- If env var missing: add it in Railway Variables tab

### While backend is down

- Pulse shows "offline" banner (if PWA installed)
- Cached data still viewable
- No sync, no AI, no notifications
- Daybook (if using Railway) also down

---

## 6. Supabase Issues

### Database connection failed

Check `DATABASE_URL` in Railway env. Must be the Session pooler URL:
```
postgresql://postgres.xxx:PASSWORD@aws-0-region.pooler.supabase.com:5432/postgres
```

NOT the direct URL (uses IPv6, Railway can't reach it):
```
postgresql://postgres:PASSWORD@db.xxx.supabase.co:5432/postgres  ← WRONG
```

### Row Level Security locked you out

If RLS policies block your backend:
```sql
-- Temporarily disable RLS on problematic table
ALTER TABLE pulse_emails DISABLE ROW LEVEL SECURITY;
```
Fix the policy, then re-enable.

### Database full (free tier limit)

Supabase free tier: 500MB storage.
```sql
-- Check size
SELECT pg_size_pretty(pg_database_size('postgres'));
```
If near limit, enable data retention (delete old emails) or upgrade.

---

## 7. Groq Model Deprecated

Groq periodically deprecates models.

### How to check

Visit https://console.groq.com/docs/models for current model list.

### How to switch

1. Railway → Variables
2. Change `AI_MODEL` and/or `AI_MODEL_FAST` to new model names
3. Railway auto-redeploys

### Current models (as of setup)

```
AI_MODEL=llama-3.3-70b-versatile       (or whatever is current)
AI_MODEL_FAST=openai/gpt-oss-20b       (or whatever is current)
```

### If Groq is down entirely

Pulse's cost control system handles this:
- Email sync still works (Gmail API independent)
- AI processing queues as "pending"
- When Groq returns, pending emails get processed

---

## 8. Gmail Watch Subscriptions Expired

Gmail Pub/Sub watches expire every 7 days. Auto-sync renews them automatically.

### If watches stop working

```
POST https://your-railway-url/pulse/pubsub/watch/start-all
Headers: Authorization: Bearer YOUR_TOKEN
```

### Check current watch status

```
GET https://your-railway-url/pulse/pubsub/status
```

### If Pub/Sub topic was deleted

1. Go to Google Cloud Console → Pub/Sub
2. Recreate topic: `gmail-notifications`
3. Recreate push subscription pointing to your webhook URL
4. Grant `gmail-api-push@system.gserviceaccount.com` Publisher role
5. Restart watches via the endpoint above

---

## 9. Encryption Key Lost

If `ENCRYPTION_KEY` env var is lost or changed:

### Impact

- All encrypted OAuth tokens become unreadable
- Gmail sync fails for all accounts
- Must reconnect all Gmail accounts

### Recovery

1. Set a NEW `ENCRYPTION_KEY` in Railway (64 hex chars)
2. Disconnect all accounts from Pulse Accounts page
3. Reconnect each Gmail account (new tokens encrypted with new key)

### Prevention

- Save `ENCRYPTION_KEY` in a password manager
- Never change it unless compromised

---

## 10. Rate Limiting Issues

If you see "Too many requests" errors:

### Quick fix

Wait 60 seconds. Rate limits reset every minute.

### Permanent fix

Adjust limits in `backend/src/middleware/rateLimit.js`:
- `readLimiter`: 300/min (adjust higher if needed)
- `writeLimiter`: 120/min
- `aiLimiter`: 40/min

### If rate limited by Groq

Check Settings → AI Usage. If near daily limit:
- Enable Budget Mode (uses cheaper model)
- Wait for daily reset (UTC midnight)

---

## 11. Common Maintenance Tasks

### Process pending emails manually

```
POST https://your-railway-url/pulse/process/pending
Body: { "limit": 50 }
```

### Refresh sender stats

```
POST https://your-railway-url/pulse/memory/refresh-stats
```

### Re-classify all emails (after updating classifier)

```
POST https://your-railway-url/pulse/process/reclassify
Body: { "limit": 500 }
```

### Backfill thread aggregation

```
POST https://your-railway-url/pulse/threads/backfill
Body: { "limit": 1000 }
```

### Force-generate a digest

```
GET https://your-railway-url/pulse/digest/evening?force=true
GET https://your-railway-url/pulse/digest/weekly?force=true
```

### Export data backup

(See backup feature in Pulse Settings → Danger zone, once 12e is deployed)

### Check security log

```sql
SELECT event_type, severity, ip_address, created_at
FROM pulse_security_log
ORDER BY created_at DESC LIMIT 20;
```

---

## 12. Upgrading to Semantic Search (Future)

Current search uses Postgres full-text search (free, keyword-based).

To upgrade to semantic (AI-powered) search:

### What you need

1. **OpenAI API key** — sign up at https://platform.openai.com
   - Add $5 credit (lasts 1+ year at your usage)
   - Model: `text-embedding-3-small` ($0.02 per 1M tokens)

2. **Enable pgvector in Supabase:**
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```

3. **Add embedding column:**
   ```sql
   ALTER TABLE pulse_emails ADD COLUMN embedding vector(1536);
   CREATE INDEX ON pulse_emails USING ivfflat (embedding vector_cosine_ops);
   ```

4. **Backend changes needed:**
   - Install: `npm install openai`
   - Create embedding service that calls OpenAI on each new email
   - Store 1536-dimensional vector in `embedding` column
   - Search: embed user query → find nearest vectors via pgvector
   - Replace `plainto_tsquery` with vector similarity search

5. **Add env vars:**
   ```
   OPENAI_API_KEY=sk-...
   EMBEDDING_MODEL=text-embedding-3-small
   ```

6. **Backfill existing emails:**
   - Process ~500 tokens per email
   - 500 emails × 500 tokens = 250K tokens = $0.005

### Cost estimate

- Backfill: ~$0.01 one-time
- Per new email: ~$0.00001 (negligible)
- Per search query: ~$0.000002
- Monthly total: under $0.10

### When to upgrade

- When keyword search doesn't find what you need
- When you want queries like "emails where someone promised something"
- When your mailbox grows past 5000+ emails

### What to tell another AI assistant

> "I have a Pulse email assistant using Postgres full-text search (tsvector).
> I want to upgrade to semantic search using pgvector + OpenAI embeddings.
> My pulse_emails table already has subject, body_text, body_cleaned, ai_summary.
> I need: embedding generation on email process, vector storage, cosine similarity search endpoint.
> Backend is Express.js, DB is Supabase Postgres with pgvector enabled.
> Search service is in backend/src/services/searchService.js.
> Current search uses plainto_tsquery — I want to add vector search alongside it."

---

## 13. Environment Variables Reference

### Railway (Backend)

| Variable | Purpose | Example |
|---|---|---|
| `DATABASE_URL` | Supabase Postgres connection | `postgresql://postgres.xxx:pass@...` |
| `NODE_ENV` | Environment mode | `production` |
| `JWT_SECRET` | Signs auth tokens (64 hex chars) | `a1b2c3...` |
| `SESSION_DAYS` | Token expiry | `30` |
| `AUTH_APP_NAME` | TOTP app label | `DaybookPulse` |
| `SETUP_TOKEN` | Protects first-time setup | `any-random-string` |
| `ENCRYPTION_KEY` | Encrypts OAuth tokens (64 hex) | `d4e5f6...` |
| `GROQ_API_KEY` | AI processing | `gsk_...` |
| `AI_PROVIDER` | AI provider | `groq` |
| `AI_MODEL` | Main model | `llama-3.3-70b-versatile` |
| `AI_MODEL_FAST` | Fast/cheap model | `openai/gpt-oss-20b` |
| `GOOGLE_CLIENT_ID` | OAuth client | `123...apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | OAuth secret | `GOCSPX-...` |
| `GOOGLE_REDIRECT_URI` | OAuth callback URL | `https://your-railway-url/pulse/auth/callback` |
| `GOOGLE_CLOUD_PROJECT_ID` | GCP project | `pulse-daybook` |
| `PUBSUB_TOPIC_NAME` | Gmail notifications topic | `gmail-notifications` |
| `PUBSUB_WEBHOOK_SECRET` | Webhook auth token | `random-hex-string` |
| `VAPID_PUBLIC_KEY` | Push notification public key | `BEl6X...` |
| `VAPID_PRIVATE_KEY` | Push notification private key | `aBcD1...` |
| `VAPID_SUBJECT` | Push notification contact | `mailto:you@email.com` |
| `AUTO_SYNC_ENABLED` | Enable background sync | `true` |
| `PULSE_URL` | Pulse frontend URL (CORS) | `https://pulse-xxx.vercel.app` |

### Vercel — Pulse

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend URL (no trailing slash) |
| `VITE_APP_NAME` | App display name |
| `VITE_VAPID_PUBLIC_KEY` | Push notification key |
| `VITE_DAYBOOK_URL` | Daybook URL for prefill redirects |

### Vercel — Daybook (if deployed)

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend URL |
| `VITE_PULSE_URL` | Pulse URL for widget links |

---

## Important Contacts / Links

- **Railway Dashboard:** https://railway.app
- **Supabase Dashboard:** https://supabase.com/dashboard
- **Google Cloud Console:** https://console.cloud.google.com
- **Groq Console:** https://console.groq.com
- **Vercel Dashboard:** https://vercel.com

---

*Last updated: August 2026*
*Keep this file safe. Print a copy if paranoid.*