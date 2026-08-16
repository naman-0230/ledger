import express from "express";
import { pool } from "../db/connection.js";
import {
  startWatch,
  stopWatch,
  startAllWatches,
  fetchNewMessagesSinceHistory,
} from "../services/gmailWatch.js";
import { parseGmailMessage, getMessage } from "../services/gmail.js";
import { processEmail } from "../services/emailProcessor.js";

const router = express.Router();

const WEBHOOK_SECRET = process.env.PUBSUB_WEBHOOK_SECRET;

/**
 * POST /pulse/pubsub/webhook
 * Called by Google Pub/Sub when a Gmail account gets a new message
 */
router.post("/webhook", async (req, res) => {
  // Verify secret token (also accept in header, safer than URL)
  const providedToken = req.headers["x-webhook-token"] || req.query.token;
  if (!WEBHOOK_SECRET || providedToken !== WEBHOOK_SECRET) {
    const { logSecurityEvent } = await import("../services/securityLog.js");
    await logSecurityEvent({
      eventType: "webhook_unauthorized",
      severity: "warn",
      req,
      details: { path: req.path },
    });
    return res.status(401).json({ error: "Unauthorized" });
  }

  // ACK immediately (Google gives us 60s but faster is better)
  res.status(204).send();

  try {
    // Pub/Sub sends: { message: { data: base64_encoded_json, ... }, subscription: ... }
    const msgData = req.body?.message?.data;
    if (!msgData) {
      console.warn("[pubsub] No message data");
      return;
    }

    // Decode
    const decoded = Buffer.from(msgData, "base64").toString("utf-8");
    const payload = JSON.parse(decoded);
    // Payload shape: { emailAddress: "you@gmail.com", historyId: 12345 }
    const { emailAddress, historyId } = payload;

    console.log(`[pubsub] Received notification for ${emailAddress}, historyId ${historyId}`);

    // Log event
    const logResult = await pool.query(
      `INSERT INTO pulse_pubsub_events (email_address, history_id)
       VALUES ($1, $2) RETURNING id`,
      [emailAddress, historyId]
    );
    const eventId = logResult.rows[0].id;

    // Find the account
    const accResult = await pool.query(
      `SELECT id, watch_history_id FROM pulse_accounts
       WHERE email_address = $1 AND is_active = TRUE`,
      [emailAddress]
    );

    if (accResult.rows.length === 0) {
      console.warn(`[pubsub] Account ${emailAddress} not found or inactive`);
      return;
    }

    const account = accResult.rows[0];
    const lastKnownHistory = account.watch_history_id;

    if (!lastKnownHistory) {
      console.warn(`[pubsub] No prior history ID for ${emailAddress}, storing latest`);
      await pool.query(
        `UPDATE pulse_accounts SET watch_history_id = $1 WHERE id = $2`,
        [historyId, account.id]
      );
      return;
    }

    // Fetch new messages
    const { newMessageIds } = await fetchNewMessagesSinceHistory(
      account.id,
      lastKnownHistory
    );

    let processedCount = 0;
    for (const gmailId of newMessageIds) {
      try {
        // Fetch full message
        const msg = await getMessage(account.id, gmailId);
        const parsed = parseGmailMessage(msg);

        // Skip if already stored
        const existing = await pool.query(
          `SELECT id FROM pulse_emails WHERE account_id = $1 AND gmail_id = $2`,
          [account.id, gmailId]
        );
        if (existing.rows.length > 0) continue;

        // Dedup by message-id header
        if (parsed.messageIdHeader) {
          const dup = await pool.query(
            `SELECT id FROM pulse_emails WHERE message_id_header = $1 LIMIT 1`,
            [parsed.messageIdHeader]
          );
          if (dup.rows.length > 0) continue;
        }

        // Store
        const { cleanEmailBody } = await import("../utils/emailCleaner.js");
        const { classifySender } = await import("../utils/senderClassifier.js");
        const { detectLanguage } = await import("../utils/languageDetect.js");

        const bodyCleaned = cleanEmailBody({
          bodyText: parsed.bodyText,
          bodyHtml: parsed.bodyHtml,
          subject: parsed.subject,
        });
        const detectedLanguage = detectLanguage(bodyCleaned || parsed.bodyText || "");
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
            account.id,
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

        // Attachments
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

        // Thread aggregation
        try {
          const { upsertThreadFromEmail } = await import("../services/threadService.js");
          await upsertThreadFromEmail(emailDbId);
        } catch (err) {
          console.error(`Thread upsert failed for ${emailDbId}:`, err.message);
        }

        // Process with AI immediately
        try {
          await processEmail(emailDbId);
          processedCount++;

          // Fire notification if urgent
          try {
            const { notifyNewEmails } = await import("../services/notificationTriggers.js");
            await notifyNewEmails([emailDbId]);
          } catch (err) {
            console.error(`Notify failed for ${emailDbId}:`, err.message);
          }
        } catch (err) {
          console.error(`Process failed for ${emailDbId}:`, err.message);
        }
      } catch (err) {
        console.error(`Message ingest failed for ${gmailId}:`, err.message);
      }
    }

    // Update event log
    await pool.query(
      `UPDATE pulse_pubsub_events
       SET processed = TRUE, new_message_count = $1
       WHERE id = $2`,
      [processedCount, eventId]
    );

    console.log(`[pubsub] Processed ${processedCount} new emails from ${emailAddress}`);
  } catch (err) {
    console.error("[pubsub] Webhook processing error:", err);
    // Response already sent, just log
  }
});

/**
 * POST /pulse/pubsub/watch/start-all — manually start watches
 */
router.post("/watch/start-all", async (req, res) => {
  try {
    const results = await startAllWatches();
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /pulse/pubsub/watch/start/:accountId — start watch for one account
 */
router.post("/watch/start/:accountId", async (req, res) => {
  try {
    const result = await startWatch(parseInt(req.params.accountId, 10));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /pulse/pubsub/watch/stop/:accountId
 */
router.post("/watch/stop/:accountId", async (req, res) => {
  try {
    const result = await stopWatch(parseInt(req.params.accountId, 10));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /pulse/pubsub/status — see all account watch statuses
 */
router.get("/status", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email_address, watch_active, watch_expiration,
              watch_last_renewed, watch_last_error
       FROM pulse_accounts
       WHERE is_active = TRUE
       ORDER BY id`
    );
    res.json({ accounts: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /pulse/pubsub/events — recent webhook events (debugging)
 */
router.get("/events", async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    const result = await pool.query(
      `SELECT * FROM pulse_pubsub_events
       ORDER BY received_at DESC LIMIT $1`,
      [parseInt(limit, 10)]
    );
    res.json({ events: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;