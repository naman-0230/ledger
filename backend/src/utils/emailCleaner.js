/**
 * Email body cleaner
 * Strips signatures, quoted replies, footers, boilerplate
 * Result: much cleaner text for AI to process
 */

// Signature markers (English + common)
const SIGNATURE_PATTERNS = [
  /^--\s*$/im,                          // Standard "-- " signature delimiter
  /^_{3,}$/im,                          // Underscore separator
  /^Sent from my (iPhone|iPad|Samsung|Android|mobile)/im,
  /^Get Outlook for/im,
  /^Sent from Mail for Windows/im,
  /^Sent from ProtonMail/im,
];

// Quoted reply markers
const QUOTED_REPLY_PATTERNS = [
  /^On .{5,100} wrote:\s*$/im,          // "On Jan 15, 2025, John wrote:"
  /^From:\s+.+\nSent:\s+.+/im,          // Outlook forward header
  /^-{5,}\s*Original Message\s*-{5,}/im,
  /^-{5,}\s*Forwarded message\s*-{5,}/im,
  /^>\s+/gm,                            // Quoted lines starting with >
];

// Legal/boilerplate footer markers
const FOOTER_PATTERNS = [
  /This (email|e-mail|message) (and any attachments )?is (confidential|intended)/i,
  /If you (are not|have received) (the )?intended recipient/i,
  /Please (consider|think of) the environment before printing/i,
  /Unsubscribe\s*[|\-·•]\s*/i,
  /You (are receiving|received) this (email|message) because/i,
  /©\s*\d{4}/,                          // Copyright line
];

// Marketing/tracking noise
const NOISE_PATTERNS = [
  /\[image:\s*[^\]]+\]/gi,              // [image: logo]
  /\[cid:[^\]]+\]/gi,                   // Embedded image references
  /<https?:\/\/[^>]+>/g,                // Bare <url> tags
  /^\s*[-=]{5,}\s*$/gm,                 // Divider lines
  /^\s*_{5,}\s*$/gm,
];

/**
 * Remove HTML tags but keep basic structure as newlines
 */
function htmlToText(html) {
  if (!html) return "";
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

/**
 * Cut everything after a signature/quoted-reply marker
 */
function cutAtMarker(text, patterns) {
  let earliest = text.length;
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match.index !== undefined && match.index < earliest) {
      earliest = match.index;
    }
  }
  return text.substring(0, earliest);
}

/**
 * Remove noise patterns
 */
function stripNoise(text) {
  let cleaned = text;
  for (const pattern of NOISE_PATTERNS) {
    cleaned = cleaned.replace(pattern, "");
  }
  return cleaned;
}

/**
 * Collapse excessive whitespace
 */
function normalizeWhitespace(text) {
  return text
    .replace(/[\t ]+/g, " ")             // Tabs and multiple spaces → single space
    .replace(/\n{3,}/g, "\n\n")          // Multiple newlines → double newline max
    .replace(/^\s+|\s+$/g, "")           // Trim start/end
    .split("\n")
    .map((line) => line.trim())
    .filter((line, i, arr) => {
      // Remove consecutive empty lines
      if (line === "" && arr[i - 1] === "") return false;
      return true;
    })
    .join("\n");
}

/**
 * Main cleaner: takes raw email body, returns cleaned version
 */
export function cleanEmailBody({ bodyText, bodyHtml, subject = "" }) {
  // Prefer plain text, fall back to HTML
  let text = bodyText;
  if (!text || text.length < 20) {
    text = htmlToText(bodyHtml || "");
  }

  if (!text) return "";

  // Cut at quoted reply markers first (removes the entire history chain)
  text = cutAtMarker(text, QUOTED_REPLY_PATTERNS);

  // Cut at signature markers
  text = cutAtMarker(text, SIGNATURE_PATTERNS);

  // Cut at legal footer (usually just remove the footer, not everything after)
  for (const pattern of FOOTER_PATTERNS) {
    const match = text.match(pattern);
    if (match && match.index !== undefined) {
      // Only cut if footer is in the last 30% of email
      if (match.index > text.length * 0.7) {
        text = text.substring(0, match.index);
      }
    }
  }

  // Strip noise patterns
  text = stripNoise(text);

  // Normalize whitespace
  text = normalizeWhitespace(text);

  return text;
}

/**
 * Estimate token savings
 */
export function tokenEstimate(text) {
  return Math.ceil((text || "").length / 4);
}