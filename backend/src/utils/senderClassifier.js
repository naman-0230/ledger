/**
 * Sender classifier
 * Detects automated/robotic senders where AI processing is wasteful
 */

// Local-part patterns (before @) that indicate automation
const AUTOMATED_LOCAL_PATTERNS = [
  /^no-?reply/i,
  /^do-?not-?reply/i,
  /^noreply-?/i,
  /^notifications?[-_.]?/i,
  /^alerts?[-_.]?/i,
  /^info[-_.]?/i,
  /^support[-_.]?/i,
  /^automated[-_.]?/i,
  /^automatic[-_.]?/i,
  /^system[-_.]?/i,
  /^mailer[-_.]?/i,
  /^bounces?[-_.]?/i,
  /^robot[-_.]?/i,
  /^bot[-_.]?/i,
  /^daemon[-_.]?/i,
  /^postmaster/i,
  /^newsletter[-_.]?/i,
  /^updates?[-_.]?/i,
  /^digest[-_.]?/i,
  /^announcements?[-_.]?/i,
  /^marketing[-_.]?/i,
  /^promo[-_.]?/i,
  /^offers?[-_.]?/i,
  /^deals?[-_.]?/i,
];

// Domain patterns that indicate marketing/newsletter services
const MARKETING_DOMAIN_PATTERNS = [
  /mailchimp\.com$/i,
  /sendgrid\.net$/i,
  /amazonses\.com$/i,
  /mailgun\.org$/i,
  /sendinblue\.com$/i,
  /brevo\.com$/i,
  /substack\.com$/i,
  /convertkit\.com$/i,
  /klaviyo\.com$/i,
  /hubspot\.com$/i,
];

// Subject patterns that indicate promotional content
const PROMOTIONAL_SUBJECT_PATTERNS = [
  /^\[.*promo.*\]/i,
  /% off/i,
  /^unlock/i,
  /^save \d/i,
  /free shipping/i,
  /^new arrival/i,
  /flash sale/i,
  /limited time/i,
];

/**
 * Classify a sender.
 * Returns: {
 *   isAutomated: boolean,
 *   reason: string,
 *   suggestedPriority: 'urgent'|'high'|'normal'|'low'|'promotional',
 *   shouldSkipAI: boolean
 * }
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

  // Check Gmail labels first (most reliable)
  if (labels.includes("CATEGORY_PROMOTIONS")) {
    result.isAutomated = true;
    result.reason = "gmail_promotions_label";
    result.suggestedPriority = "promotional";
    result.shouldSkipAI = true;
    return result;
  }

  if (labels.includes("CATEGORY_UPDATES")) {
    result.isAutomated = true;
    result.reason = "gmail_updates_label";
    result.suggestedPriority = "low";
    result.shouldSkipAI = false; // still process, might be useful
    return result;
  }

  if (labels.includes("CATEGORY_SOCIAL")) {
    result.isAutomated = true;
    result.reason = "gmail_social_label";
    result.suggestedPriority = "low";
    result.shouldSkipAI = true;
    return result;
  }

  if (labels.includes("CATEGORY_FORUMS")) {
    result.isAutomated = true;
    result.reason = "gmail_forums_label";
    result.suggestedPriority = "low";
    result.shouldSkipAI = false;
    return result;
  }

  // Check local part patterns
  for (const pattern of AUTOMATED_LOCAL_PATTERNS) {
    if (pattern.test(localPart)) {
      result.isAutomated = true;
      result.reason = `automated_sender:${pattern.source.slice(1, 20)}`;
      result.suggestedPriority = "low";
      // Marketing patterns → skip AI entirely
      if (/newsletter|marketing|promo|offer|deals|updates|digest/i.test(localPart)) {
        result.suggestedPriority = "promotional";
        result.shouldSkipAI = true;
      }
      return result;
    }
  }

  // Check marketing domains
  for (const pattern of MARKETING_DOMAIN_PATTERNS) {
    if (pattern.test(domain)) {
      result.isAutomated = true;
      result.reason = "marketing_service_domain";
      result.suggestedPriority = "promotional";
      result.shouldSkipAI = true;
      return result;
    }
  }

  // Check promotional subject
  for (const pattern of PROMOTIONAL_SUBJECT_PATTERNS) {
    if (pattern.test(subjectLower)) {
      result.isAutomated = true;
      result.reason = "promotional_subject";
      result.suggestedPriority = "promotional";
      result.shouldSkipAI = true;
      return result;
    }
  }

  // "Unsubscribe" in headers is a strong signal (would need header check)
  // For now, we skip this and rely on the above

  return result;
}

/**
 * Generate a fast auto-summary for skipped emails
 * (no AI call, just a template)
 */
export function generateAutoSummary({ fromName, fromEmail, subject, reason }) {
  const sender = fromName || fromEmail || "Unknown sender";
  const s = subject || "(no subject)";

  const reasonText = {
    gmail_promotions_label: "Promotional email",
    gmail_updates_label: "Automated update",
    gmail_social_label: "Social notification",
    gmail_forums_label: "Forum/list message",
    marketing_service_domain: "Marketing email",
    promotional_subject: "Promotional offer",
  }[reason] || "Automated message";

  return `${reasonText} from ${sender}: ${s.slice(0, 100)}`;
}