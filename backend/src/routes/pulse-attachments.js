import express from "express";
import { pool } from "../db/connection.js";
import { getGmailClient } from "../services/gmail.js";

const router = express.Router();

/**
 * Download an attachment from Gmail and stream to client
 * GET /pulse/attachments/:attachmentId/download
 */
router.get("/:attachmentId/download", async (req, res) => {
  try {
    const { attachmentId } = req.params;

    // Get attachment metadata + email info
    const result = await pool.query(
      `SELECT a.*, e.account_id, e.gmail_id
       FROM pulse_attachments a
       JOIN pulse_emails e ON e.id = a.email_id
       WHERE a.id = $1`,
      [attachmentId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Attachment not found" });
    }

    const att = result.rows[0];
    const gmail = await getGmailClient(att.account_id);

    // Fetch attachment data from Gmail
    const gmailData = await gmail.users.messages.attachments.get({
      userId: "me",
      messageId: att.gmail_id,
      id: att.gmail_attachment_id,
    });

    const rawData = gmailData.data?.data;
    if (!rawData) {
      return res.status(500).json({ error: "Attachment data missing from Gmail" });
    }

    // Gmail returns base64url-encoded data; convert to buffer
    const buffer = Buffer.from(rawData, "base64");

    // Set headers so browser downloads with correct filename
    const safeName = (att.filename || "attachment").replace(/[^\w.\- ]/g, "_");
    res.setHeader("Content-Type", att.mime_type || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    res.setHeader("Content-Length", buffer.length);

    res.end(buffer);
  } catch (err) {
    console.error("Attachment download error:", err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Get metadata only (already stored in DB, but this is a clean endpoint)
 */
router.get("/:attachmentId", async (req, res) => {
  try {
    const { attachmentId } = req.params;
    const result = await pool.query(
      `SELECT id, email_id, filename, mime_type, size_bytes
       FROM pulse_attachments WHERE id = $1`,
      [attachmentId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Not found" });
    }
    res.json({ attachment: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;