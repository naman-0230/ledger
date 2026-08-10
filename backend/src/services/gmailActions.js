import { getGmailClient } from "./gmail.js";
import { pool } from "../db/connection.js";

/**
 * Modify Gmail labels (mark read/unread, archive, star)
 * https://developers.google.com/gmail/api/reference/rest/v1/users.messages/modify
 */
async function modifyLabels(accountId, gmailId, addLabels = [], removeLabels = []) {
  const gmail = await getGmailClient(accountId);
  return gmail.users.messages.modify({
    userId: "me",
    id: gmailId,
    requestBody: {
      addLabelIds: addLabels,
      removeLabelIds: removeLabels,
    },
  });
}

/**
 * Mark a single email as read (both in Gmail and DB)
 */
export async function markEmailRead(emailDbId) {
  const email = await pool.query(
    `SELECT id, account_id, gmail_id, is_read FROM pulse_emails WHERE id = $1`,
    [emailDbId]
  );
  if (email.rows.length === 0) throw new Error("Email not found");
  const e = email.rows[0];
  if (e.is_read) return { alreadyRead: true };

  try {
    await modifyLabels(e.account_id, e.gmail_id, [], ["UNREAD"]);
  } catch (err) {
    console.error(`Gmail mark-read failed for email ${emailDbId}:`, err.message);
    // Continue with DB update anyway — Gmail sync will heal later
  }

  await pool.query(
    `UPDATE pulse_emails SET is_read = TRUE WHERE id = $1`,
    [emailDbId]
  );

  return { success: true };
}

/**
 * Mark all emails in a thread as read
 */
export async function markThreadRead(pulseThreadId) {
  const emails = await pool.query(
    `SELECT id FROM pulse_emails WHERE pulse_thread_id = $1 AND is_read = FALSE`,
    [pulseThreadId]
  );

  let marked = 0;
  for (const row of emails.rows) {
    try {
      await markEmailRead(row.id);
      marked++;
    } catch (err) {
      console.error(`Failed to mark email ${row.id}:`, err.message);
    }
  }

  // Update thread unread_count
  await pool.query(
    `UPDATE pulse_threads
     SET unread_count = (
       SELECT COUNT(*) FROM pulse_emails
       WHERE pulse_thread_id = $1 AND is_read = FALSE
     )
     WHERE id = $1`,
    [pulseThreadId]
  );

  return { marked };
}

/**
 * Mark thread as unread (marks latest email as unread)
 */
export async function markThreadUnread(pulseThreadId) {
  const latest = await pool.query(
    `SELECT id, account_id, gmail_id FROM pulse_emails
     WHERE pulse_thread_id = $1 ORDER BY received_at DESC LIMIT 1`,
    [pulseThreadId]
  );
  if (latest.rows.length === 0) throw new Error("Thread has no emails");

  const e = latest.rows[0];
  try {
    await modifyLabels(e.account_id, e.gmail_id, ["UNREAD"], []);
  } catch (err) {
    console.error(err.message);
  }

  await pool.query(`UPDATE pulse_emails SET is_read = FALSE WHERE id = $1`, [e.id]);
  await pool.query(
    `UPDATE pulse_threads SET unread_count = unread_count + 1 WHERE id = $1`,
    [pulseThreadId]
  );

  return { success: true };
}

/**
 * Archive a thread (all emails in it)
 */
export async function archiveThread(pulseThreadId) {
  const emails = await pool.query(
    `SELECT id, account_id, gmail_id FROM pulse_emails WHERE pulse_thread_id = $1`,
    [pulseThreadId]
  );

  for (const e of emails.rows) {
    try {
      await modifyLabels(e.account_id, e.gmail_id, [], ["INBOX"]);
    } catch (err) {
      console.error(`Gmail archive failed for ${e.id}:`, err.message);
    }
  }

  await pool.query(
    `UPDATE pulse_emails SET is_archived = TRUE WHERE pulse_thread_id = $1`,
    [pulseThreadId]
  );
  await pool.query(
    `UPDATE pulse_threads SET is_archived = TRUE WHERE id = $1`,
    [pulseThreadId]
  );

  return { archived: emails.rows.length };
}

/**
 * Unarchive a thread
 */
export async function unarchiveThread(pulseThreadId) {
  const emails = await pool.query(
    `SELECT id, account_id, gmail_id FROM pulse_emails WHERE pulse_thread_id = $1`,
    [pulseThreadId]
  );

  for (const e of emails.rows) {
    try {
      await modifyLabels(e.account_id, e.gmail_id, ["INBOX"], []);
    } catch (err) {
      console.error(err.message);
    }
  }

  await pool.query(
    `UPDATE pulse_emails SET is_archived = FALSE WHERE pulse_thread_id = $1`,
    [pulseThreadId]
  );
  await pool.query(
    `UPDATE pulse_threads SET is_archived = FALSE WHERE id = $1`,
    [pulseThreadId]
  );

  return { unarchived: emails.rows.length };
}

/**
 * Star / unstar a thread
 */
export async function toggleStar(pulseThreadId, star) {
  const emails = await pool.query(
    `SELECT id, account_id, gmail_id FROM pulse_emails WHERE pulse_thread_id = $1`,
    [pulseThreadId]
  );

  for (const e of emails.rows) {
    try {
      if (star) {
        await modifyLabels(e.account_id, e.gmail_id, ["STARRED"], []);
      } else {
        await modifyLabels(e.account_id, e.gmail_id, [], ["STARRED"]);
      }
    } catch (err) {
      console.error(err.message);
    }
  }

  await pool.query(
    `UPDATE pulse_emails SET is_starred = $1 WHERE pulse_thread_id = $2`,
    [star, pulseThreadId]
  );
  await pool.query(
    `UPDATE pulse_threads SET is_starred = $1 WHERE id = $2`,
    [star, pulseThreadId]
  );

  return { starred: star };
}

/**
 * Snooze a thread until a specific time
 */
export async function snoozeThread(pulseThreadId, snoozedUntil) {
  const until = new Date(snoozedUntil);
  if (isNaN(until.getTime()) || until <= new Date()) {
    throw new Error("Snooze time must be in the future");
  }

  await pool.query(
    `UPDATE pulse_threads
     SET is_snoozed = TRUE, snoozed_until = $1
     WHERE id = $2`,
    [until, pulseThreadId]
  );
  await pool.query(
    `UPDATE pulse_emails
     SET is_snoozed = TRUE, snoozed_until = $1
     WHERE pulse_thread_id = $2`,
    [until, pulseThreadId]
  );

  return { snoozedUntil: until };
}

/**
 * Unsnooze immediately
 */
export async function unsnoozeThread(pulseThreadId) {
  await pool.query(
    `UPDATE pulse_threads
     SET is_snoozed = FALSE, snoozed_until = NULL, resurfaced_at = NOW()
     WHERE id = $1`,
    [pulseThreadId]
  );
  await pool.query(
    `UPDATE pulse_emails
     SET is_snoozed = FALSE, snoozed_until = NULL, resurfaced_at = NOW()
     WHERE pulse_thread_id = $1`,
    [pulseThreadId]
  );
  return { unsnoozed: true };
}

/**
 * Send a reply via Gmail API
 * Sends from the account the original email was received on
 * Includes quoted original in the body
 */
export async function sendReply(emailDbId, replyBody) {
  const emailResult = await pool.query(
    `SELECT e.*, a.email_address as account_email
     FROM pulse_emails e
     JOIN pulse_accounts a ON a.id = e.account_id
     WHERE e.id = $1`,
    [emailDbId]
  );
  if (emailResult.rows.length === 0) throw new Error("Email not found");

  const email = emailResult.rows[0];
  const gmail = await getGmailClient(email.account_id);

  const toAddress = email.from_email;
  const fromAddress = email.account_email;
  const subject = email.subject?.startsWith("Re:")
    ? email.subject
    : `Re: ${email.subject || "(no subject)"}`;

  const inReplyTo = email.message_id_header;

  // Original message for quoting
  const originalDate = new Date(email.received_at).toUTCString();
  const originalFrom = email.from_name
    ? `${email.from_name} <${email.from_email}>`
    : email.from_email;

  const cleanReply = replyBody.trim();
  const cleanReplyHtml = escapeHtml(cleanReply).replace(/\n/g, "<br>");

  // Plain text version
  const originalPlain = (email.body_text || email.snippet || "")
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");

  const plainBody =
    cleanReply +
    "\n\n" +
    `On ${originalDate}, ${originalFrom} wrote:\n` +
    originalPlain;

  // HTML version — use original HTML body if available
  const originalHtml = email.body_html || `<p>${escapeHtml(email.body_text || email.snippet || "")}</p>`;
  const attributionHtml = `On ${originalDate}, ${escapeHtml(originalFrom)} wrote:`;

  const htmlBody = `<div>${cleanReplyHtml}</div>
<br>
<div class="gmail_quote">
  <div dir="ltr">${attributionHtml}</div>
  <blockquote class="gmail_quote" style="margin:0 0 0 .8ex;border-left:1px #ccc solid;padding-left:1ex">
    ${originalHtml}
  </blockquote>
</div>`;

  // Build multipart/alternative message
  const boundary = `pulse_boundary_${Date.now()}`;

  const headers = [
    `From: ${fromAddress}`,
    `To: ${toAddress}`,
    `Subject: ${subject}`,
  ];
  if (inReplyTo) {
    headers.push(`In-Reply-To: ${inReplyTo}`);
    headers.push(`References: ${inReplyTo}`);
  }
  headers.push(`MIME-Version: 1.0`);
  headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);

  const body =
    `--${boundary}\r\n` +
    `Content-Type: text/plain; charset="UTF-8"\r\n` +
    `Content-Transfer-Encoding: 7bit\r\n\r\n` +
    plainBody +
    `\r\n\r\n--${boundary}\r\n` +
    `Content-Type: text/html; charset="UTF-8"\r\n` +
    `Content-Transfer-Encoding: 7bit\r\n\r\n` +
    htmlBody +
    `\r\n\r\n--${boundary}--`;

  const rawMessage = headers.join("\r\n") + "\r\n\r\n" + body;

  const encodedMessage = Buffer.from(rawMessage, "utf-8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const sendResult = await gmail.users.messages.send({
    userId: "me",
    requestBody: {
      raw: encodedMessage,
      threadId: email.thread_id,
    },
  });

  // Mark original as replied
  await pool.query(
    `UPDATE pulse_emails
     SET replied_at = NOW(), replied_via = 'pulse'
     WHERE id = $1`,
    [emailDbId]
  );

  // Immediately sync the sent message into our DB
  try {
    const sentMessageId = sendResult.data?.id;
    if (sentMessageId) {
      await ingestSentMessage(email.account_id, sentMessageId);
    }
  } catch (err) {
    console.error("Failed to ingest sent message:", err.message);
  }

  return {
    sent: true,
    gmailMessageId: sendResult.data?.id,
    to: toAddress,
  };
}

function escapeHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Fetch a specific sent message and store it as a normal email row
 * so it appears in the thread conversation
 */
async function ingestSentMessage(accountId, gmailMessageId) {
  const { getMessage, parseGmailMessage } = await import("./gmail.js");
  const { upsertThreadFromEmail } = await import("./threadService.js");

  const msg = await getMessage(accountId, gmailMessageId);
  const parsed = parseGmailMessage(msg);

  // Skip if already stored
  const existing = await pool.query(
    `SELECT id FROM pulse_emails WHERE account_id = $1 AND gmail_id = $2`,
    [accountId, gmailMessageId]
  );
  if (existing.rows.length > 0) return;

  // Insert with minimal AI data (it's our own reply, no need to process)
  const result = await pool.query(
    `INSERT INTO pulse_emails (
      account_id, gmail_id, thread_id, message_id_header,
      from_email, from_name, to_emails, cc_emails,
      subject, snippet, body_text, body_html, body_cleaned,
      received_at, labels, is_read, is_starred, has_attachments,
      is_automated, detected_language,
      ai_summary, ai_category, ai_priority, ai_processed_at, ai_model_used
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
      $14, $15, TRUE, $16, $17, FALSE, 'en',
      $18, 'sent', 'low', NOW(), 'self-sent'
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
      parsed.bodyText, // body_cleaned = body_text for own messages
      parsed.receivedAt,
      parsed.labels,
      parsed.isStarred,
      parsed.hasAttachments,
      `You replied: ${parsed.bodyText?.slice(0, 100) || "(reply)"}`,
    ]
  );

  const newEmailId = result.rows[0].id;

  // Update thread
  await upsertThreadFromEmail(newEmailId);
}