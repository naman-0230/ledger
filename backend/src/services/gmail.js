import { google } from "googleapis";
import { pool } from "../db/connection.js";
import { cleanEmailBody } from "../utils/emailCleaner.js";
import { classifySender } from "../utils/senderClassifier.js";
import { detectLanguage } from "../utils/languageDetect.js";
import { upsertThreadFromEmail } from "./threadService.js";
import { encrypt, decrypt, isEncrypted } from "../utils/encryption.js";


const SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/userinfo.email",
];

/**
 * Create a fresh OAuth2 client
 */
export function createOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

/**
 * Get the URL to send user to for Gmail authorization
 */
export function getAuthUrl() {
  const oauth2Client = createOAuthClient();
  return oauth2Client.generateAuthUrl({
    access_type: "offline",       // needed for refresh_token
    prompt: "consent",             // always show consent (ensures refresh_token)
    scope: SCOPES,
  });
}

/**
 * Exchange authorization code for tokens
 */
export async function exchangeCodeForTokens(code) {
  const oauth2Client = createOAuthClient();
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
}

/**
 * Get email address from tokens (calls Google userinfo)
 */
export async function getEmailFromTokens(tokens) {
  const oauth2Client = createOAuthClient();
  oauth2Client.setCredentials(tokens);
  const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
  const { data } = await oauth2.userinfo.get();
  return data.email;
}

/**
 * Get authenticated Gmail client for a specific account
 * Automatically refreshes token if expired
 */
export async function getGmailClient(accountId) {
  const result = await pool.query(
    `SELECT * FROM pulse_accounts WHERE id = $1 AND is_active = TRUE`,
    [accountId]
  );

  if (result.rows.length === 0) {
    throw new Error("Account not found or inactive");
  }

  const account = result.rows[0];
  const oauth2Client = createOAuthClient();

  // Decrypt tokens if encrypted, else use as-is (migration compatibility)
  const accessToken = isEncrypted(account.access_token)
    ? decrypt(account.access_token)
    : account.access_token;
  const refreshToken = isEncrypted(account.refresh_token)
    ? decrypt(account.refresh_token)
    : account.refresh_token;

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: new Date(account.token_expires_at).getTime(),
  });

  // Auto-refresh if needed
  oauth2Client.on("tokens", async (tokens) => {
    if (tokens.access_token) {
      const expiresAt = new Date(
        tokens.expiry_date || Date.now() + 3600 * 1000
      );
      // Encrypt the new access token before storing
      const encryptedToken = encrypt(tokens.access_token);
      await pool.query(
        `UPDATE pulse_accounts
         SET access_token = $1, token_expires_at = $2
         WHERE id = $3`,
        [encryptedToken, expiresAt, accountId]
      );
    }
  });

  return google.gmail({ version: "v1", auth: oauth2Client });
}

/**
 * List recent messages for an account
 * @param {number} accountId
 * @param {object} options - { maxResults, query, pageToken }
 */
export async function listMessages(accountId, options = {}) {
  const {
    maxResults = 20,
    query = "",
    pageToken = null,
    labelIds = null, // null = all
  } = options;

  const gmail = await getGmailClient(accountId);

  const params = {
    userId: "me",
    maxResults,
  };
  if (labelIds) params.labelIds = labelIds;
  if (query) params.q = query;
  if (pageToken) params.pageToken = pageToken;

  const { data } = await gmail.users.messages.list(params);
  return {
    messages: data.messages || [],
    nextPageToken: data.nextPageToken,
    resultSizeEstimate: data.resultSizeEstimate,
  };
}

/**
 * Get full message details
 */
export async function getMessage(accountId, messageId) {
  const gmail = await getGmailClient(accountId);
  const { data } = await gmail.users.messages.get({
    userId: "me",
    id: messageId,
    format: "full",
  });
  return data;
}

/**
 * Parse a Gmail API message into clean fields
 */
export function parseGmailMessage(msg) {
  const headers = msg.payload?.headers || [];
  const getHeader = (name) =>
    headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ||
    "";

  const from = getHeader("From");
  const subject = getHeader("Subject");
  const date = getHeader("Date");
  const to = getHeader("To");
  const cc = getHeader("Cc");
  const messageIdHeader = getHeader("Message-ID");

  // Parse "Name <email@x.com>" format
  const fromMatch = from.match(/^(.*?)\s*<(.+?)>$/);
  const fromName = fromMatch ? fromMatch[1].replace(/"/g, "").trim() : "";
  const fromEmail = fromMatch ? fromMatch[2].trim() : from.trim();

  const toEmails = to
    .split(",")
    .map((e) => {
      const m = e.match(/<(.+?)>/);
      return (m ? m[1] : e).trim();
    })
    .filter(Boolean);

  const ccEmails = cc
    .split(",")
    .map((e) => {
      const m = e.match(/<(.+?)>/);
      return (m ? m[1] : e).trim();
    })
    .filter(Boolean);

  // Extract body text
  const { bodyText, bodyHtml, attachments } = extractBody(msg.payload);

  return {
    gmailId: msg.id,
    threadId: msg.threadId,
    messageIdHeader,
    fromEmail,
    fromName,
    toEmails,
    ccEmails,
    subject,
    snippet: msg.snippet || "",
    bodyText,
    bodyHtml,
    receivedAt: new Date(parseInt(msg.internalDate, 10)),
    labels: msg.labelIds || [],
    isRead: !(msg.labelIds || []).includes("UNREAD"),
    isStarred: (msg.labelIds || []).includes("STARRED"),
    hasAttachments: attachments.length > 0,
    attachments,
  };
}

/**
 * Recursively extract body text/html and attachments from message payload
 */
function extractBody(payload) {
  let bodyText = "";
  let bodyHtml = "";
  const attachments = [];

  function walk(part) {
    if (!part) return;

    const mimeType = part.mimeType || "";
    const filename = part.filename || "";
    const body = part.body || {};

    // Attachment
    if (filename && body.attachmentId) {
      attachments.push({
        gmailAttachmentId: body.attachmentId,
        filename,
        mimeType,
        sizeBytes: body.size || 0,
      });
    }
    // Plain text body
    else if (mimeType === "text/plain" && body.data) {
      bodyText += Buffer.from(body.data, "base64").toString("utf-8");
    }
    // HTML body
    else if (mimeType === "text/html" && body.data) {
      bodyHtml += Buffer.from(body.data, "base64").toString("utf-8");
    }

    // Recurse into parts
    if (part.parts && part.parts.length > 0) {
      part.parts.forEach(walk);
    }
  }

  walk(payload);
  return { bodyText: bodyText.trim(), bodyHtml: bodyHtml.trim(), attachments };
}

/**
 * Fetch and store new emails for an account
 * Returns count of new emails stored
 */
export async function syncAccountEmails(accountId, maxResults = 20) {
  // Sync both INBOX and SENT (so our own replies appear in threads)
  const inbox = await listMessages(accountId, {
    maxResults,
    labelIds: ["INBOX"],
  });
  const sent = await listMessages(accountId, {
    maxResults: 10, // fewer sent items each time
    labelIds: ["SENT"],
  });

  // Merge — dedupe by gmail id
  const allMessages = [...inbox.messages];
  for (const s of sent.messages) {
    if (!allMessages.find((m) => m.id === s.id)) {
      allMessages.push(s);
    }
  }

  const list = { messages: allMessages };
  let newCount = 0;

  for (const { id: gmailId } of list.messages) {
    // Skip if already stored in this account
    const existing = await pool.query(
      `SELECT id FROM pulse_emails WHERE account_id = $1 AND gmail_id = $2`,
      [accountId, gmailId]
    );
    if (existing.rows.length > 0) continue;

    try {
      const msg = await getMessage(accountId, gmailId);
      const parsed = parseGmailMessage(msg);

      // Dedup: skip if same Message-ID header exists in any account
      if (parsed.messageIdHeader) {
        const dupCheck = await pool.query(
          `SELECT id FROM pulse_emails WHERE message_id_header = $1 LIMIT 1`,
          [parsed.messageIdHeader]
        );
        if (dupCheck.rows.length > 0) {
          console.log(`⏭️  Skipping duplicate: ${parsed.subject}`);
          continue;
        }
      }

      // Clean body for AI
      const bodyCleaned = cleanEmailBody({
        bodyText: parsed.bodyText,
        bodyHtml: parsed.bodyHtml,
        subject: parsed.subject,
      });

      // Detect language
      const detectedLanguage = detectLanguage(
        bodyCleaned || parsed.bodyText || parsed.snippet
      );

      // Classify sender (automated vs human)
      const classification = classifySender({
        fromEmail: parsed.fromEmail,
        fromName: parsed.fromName,
        subject: parsed.subject,
        labels: parsed.labels,
      });

      const insertResult = await pool.query(
        `INSERT INTO pulse_emails (
          account_id, gmail_id, thread_id, message_id_header,
          from_email, from_name, to_emails, cc_emails,
          subject, snippet, body_text, body_html, body_cleaned,
          received_at, labels, is_read, is_starred, has_attachments,
          is_automated, automated_reason, detected_language,
          skipped_ai, skip_reason
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
          $14, $15, $16, $17, $18, $19, $20, $21, $22, $23
        ) RETURNING id`,
        [
          accountId,
          parsed.gmailId,
          parsed.threadId,
          parsed.messageIdHeader,
          parsed.fromEmail,
          parsed.fromName,
          parsed.toEmails,
          parsed.ccEmails,
          parsed.subject,
          parsed.snippet,
          parsed.bodyText,
          parsed.bodyHtml,
          bodyCleaned,
          parsed.receivedAt,
          parsed.labels,
          parsed.isRead,
          parsed.isStarred,
          parsed.hasAttachments,
          classification.isAutomated,
          classification.reason,
          detectedLanguage,
          classification.shouldSkipAI,
          classification.shouldSkipAI ? classification.reason : null,
        ]
      );

      const emailDbId = insertResult.rows[0].id;

      // Store attachment metadata
      for (const att of parsed.attachments) {
        await pool.query(
          `INSERT INTO pulse_attachments (
            email_id, gmail_attachment_id, filename, mime_type, size_bytes
          ) VALUES ($1, $2, $3, $4, $5)`,
          [
            emailDbId,
            att.gmailAttachmentId,
            att.filename,
            att.mimeType,
            att.sizeBytes,
          ]
        );
      }

      newCount++;
            // Upsert thread aggregation for this email
      try {
        await upsertThreadFromEmail(emailDbId);
      } catch (err) {
        console.error(`Thread upsert failed for email ${emailDbId}:`, err.message);
      }
    } catch (err) {
      console.error(`Failed to sync email ${gmailId}:`, err.message);
    }
  }

  // Update last synced
  await pool.query(
    `UPDATE pulse_accounts SET last_synced_at = NOW() WHERE id = $1`,
    [accountId]
  );

  return { newCount, totalChecked: list.messages.length };
}