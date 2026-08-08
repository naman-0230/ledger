/**
 * Sender classifier — refined
 * Distinguishes:
 *   - True marketing/promo (skip AI, low priority)
 *   - Automated but potentially important (keep AI, don't badge as automated)
 *   - Real personal/business (full AI)
 */

// STRONG signals: skip AI entirely
const SKIP_AI_LOCAL_PATTERNS = [
  /^newsletter[-_.]?/i,
  /^marketing[-_.]?/i,
  /^promo[-_.]?/i,
  /^promotions?[-_.]?/i,
  /^offers?[-_.]?/i,
  /^deals?[-_.]?/i,
  /^campaigns?[-_.]?/i,
  /^digest[-_.]?/i,
];

const SKIP_AI_DOMAIN_PATTERNS = [
  // Marketing service providers (transactional or bulk)
  /mailchimp\.com$/i,
  /mailchi\.mp$/i,
  /sendgrid\.net$/i,
  /amazonses\.com$/i,
  /mailgun\.org$/i,
  /sendinblue\.com$/i,
  /brevo\.com$/i,
  /convertkit\.com$/i,
  /klaviyo\.com$/i,
  /sparkpostmail\.com$/i,
  /postmarkapp\.com$/i,
  // Subdomain patterns — narrower to avoid false positives
  /^(mkt|marketing|promo|deals|offers|news|newsletter)\./i,
  /^email\.[^.]+\.(com|net|org|in|co)$/i,  // email.brand.com specifically
];

// SOFT signals: automated but may be important
const AUTOMATED_LOCAL_PATTERNS = [
  /^no-?reply/i,
  /^do-?not-?reply/i,
  /^notifications?[-_.]?/i,
  /^alerts?[-_.]?/i,
  /^automated[-_.]?/i,
  /^system[-_.]?/i,
  /^mailer[-_.]?/i,
  /^postmaster/i,
  /^bounces?[-_.]?/i,
  /^robot[-_.]?/i,
];

// Subject patterns indicating clearly promotional
const PROMOTIONAL_SUBJECT_PATTERNS = [
  /% off/i,
  /^\d+% off/i,
  /flash sale/i,
  /limited time offer/i,
  /free shipping/i,
  /shop now/i,
  /new arrival/i,
  /save up to/i,
  /don'?t miss/i,
  /last chance/i,
  /ends (tonight|today|soon)/i,
  /\b(sale|clearance)\b/i,
  /\bdeals?\b.*[!👉🛍️🎁💝🔥⚡✨🎉]/i,
  /\b(gifts?|fits?|outfit)\b.*[👉🛍️🎁💝]/i,
  /\bnew (deals?|drops?|arrivals?|collection)\b/i,
  /\b(one-?stop|all-?in-?one)\b.*\b(shop|gift|deal|fit)/i,
  /^(fw:?|fwd:?)\s.*[🛍️🎁💝👉]/i,
  // Emoji-heavy subjects (3+ emojis usually promotional)
  /(?:[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{27BF}]|[\u{1F680}-\u{1F6FF}]){3,}/u,
  // Rakhi, Diwali, festival-related shopping
  /\b(rakhi|diwali|holi|christmas|eid|valentine)\b.*\b(gift|shop|deal|offer|sale)/i,
];

/**
 * Classify a sender.
 */
export function classifySender({ fromEmail, fromName, subject, labels = [] }) {
  const email = (fromEmail || "").toLowerCase();
  const [localPart = "", domain = ""] = email.split("@");
  const subjectLower = (subject || "").toLowerCase();

  const result = {
    isAutomated: false,
    reason: null,
    suggestedPriority: "normal",
    shouldSkipAI: false,
  };

  // ────────────────────────────────────────────
  // STRONGEST: Gmail Promotions category = definitely marketing
  // ────────────────────────────────────────────
  if (labels.includes("CATEGORY_PROMOTIONS")) {
    result.isAutomated = true;
    result.reason = "gmail_promotions";
    result.suggestedPriority = "promotional";
    result.shouldSkipAI = true;
    return result;
  }

  // ────────────────────────────────────────────
  // STRONG: Social/Forums = auto, skip AI (usually low value)
  // ────────────────────────────────────────────
  if (labels.includes("CATEGORY_SOCIAL")) {
    result.isAutomated = true;
    result.reason = "gmail_social";
    result.suggestedPriority = "low";
    result.shouldSkipAI = true;
    return result;
  }

  if (labels.includes("CATEGORY_FORUMS")) {
    result.isAutomated = true;
    result.reason = "gmail_forums";
    result.suggestedPriority = "low";
    result.shouldSkipAI = false; // forums might have useful content
    return result;
  }

  // ────────────────────────────────────────────
  // Skip-AI by sender local-part
  // ────────────────────────────────────────────
  for (const pattern of SKIP_AI_LOCAL_PATTERNS) {
    if (pattern.test(localPart)) {
      result.isAutomated = true;
      result.reason = `sender_type:${localPart.split(/[-_.]/)[0]}`;
      result.suggestedPriority = "promotional";
      result.shouldSkipAI = true;
      return result;
    }
  }

  // Skip-AI by domain
  for (const pattern of SKIP_AI_DOMAIN_PATTERNS) {
    if (pattern.test(domain)) {
      result.isAutomated = true;
      result.reason = "marketing_service";
      result.suggestedPriority = "promotional";
      result.shouldSkipAI = true;
      return result;
    }
  }

  // Skip-AI by clearly promotional subject
  for (const pattern of PROMOTIONAL_SUBJECT_PATTERNS) {
    if (pattern.test(subjectLower)) {
      result.isAutomated = true;
      result.reason = "promotional_subject";
      result.suggestedPriority = "promotional";
      result.shouldSkipAI = true;
      return result;
    }
  }

  // ────────────────────────────────────────────
  // SOFT AUTOMATED: keep AI, but don't badge
  // (noreply@, notifications@, alerts@ etc.
  //  These are often important — bank alerts, order updates, etc.)
  // ────────────────────────────────────────────
  for (const pattern of AUTOMATED_LOCAL_PATTERNS) {
    if (pattern.test(localPart)) {
      // AI still processes it, but flag as automated for UI reference
      result.isAutomated = false; // don't badge as "bot" — could be important
      result.reason = null;
      result.suggestedPriority = "normal";
      result.shouldSkipAI = false;
      return result;
    }
  }

  // ────────────────────────────────────────────
  // Gmail Updates category — very broad, treat as normal
  // Let AI decide priority based on content
  // ────────────────────────────────────────────
  if (labels.includes("CATEGORY_UPDATES")) {
    // Don't mark as automated. AI will classify properly.
    result.isAutomated = false;
    result.reason = null;
    result.suggestedPriority = "normal";
    result.shouldSkipAI = false;
    return result;
  }

  // Default: personal/business email, full AI treatment
  return result;
}

/**
 * Generate a fast auto-summary for skipped emails
 */
export function generateAutoSummary({ fromName, fromEmail, subject, reason }) {
  const sender = fromName || fromEmail || "Unknown sender";
  const s = subject || "(no subject)";

  const reasonText = {
    gmail_promotions: "Promotional email",
    gmail_social: "Social notification",
    gmail_forums: "Forum/list message",
    marketing_service: "Marketing email",
    promotional_subject: "Promotional offer",
  }[reason] || "Automated message";

  // Try to include reason type
  let prefix = reasonText;
  if (reason?.startsWith("sender_type:")) {
    prefix = `Newsletter/marketing`;
  }

  return `${prefix} from ${sender}: ${s.slice(0, 100)}`;
}