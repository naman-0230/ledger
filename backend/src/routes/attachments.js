import express from "express";
import { pool } from "../db/connection.js";
import { parseId } from "../utils/validation.js";

const router = express.Router({ mergeParams: true });

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB per file
const MAX_ATTACHMENTS = 5;

// Strict whitelist: MimeType MUST match the exact Base64 prefix
const ALLOWED_MIME_PATTERNS = {
  "image/jpeg": /^data:image\/jpeg;base64,/i,
  "image/png": /^data:image\/png;base64,/i,
  "image/webp": /^data:image\/webp;base64,/i,
  "image/gif": /^data:image\/gif;base64,/i,
  "application/pdf": /^data:application\/pdf;base64,/i,
};

function generateId() {
  return `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ─── POST /items/:id/attachments ──────────────────────────

router.post("/", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid item id." });

  try {
    const body = req.body ?? {};
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
    const sizeBytes = Number(body.sizeBytes);
    const dataUrl = typeof body.dataUrl === "string" ? body.dataUrl : "";

    if (!name || !dataUrl) {
      return res.status(400).json({ error: "Missing file data." });
    }

    // 1. Verify MIME type is in allowed list
    const pattern = ALLOWED_MIME_PATTERNS[mimeType];
    if (!pattern) {
      return res.status(400).json({ error: "Unsupported file type." });
    }

    // 2. SECURITY FIX: Verify dataUrl header strictly matches the declared MIME
    if (!pattern.test(dataUrl)) {
      return res.status(400).json({ error: "File content does not match declared MIME type." });
    }

    // 3. Verify Size Limits
    if (!Number.isFinite(sizeBytes) || sizeBytes < 0 || sizeBytes > MAX_BYTES) {
      return res.status(400).json({ error: "File too large (max 2MB)." });
    }

    const { rows } = await pool.query(
      "SELECT attachments FROM hub_items WHERE id = $1",
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Item not found." });
    }

    const currentAttachments = rows[0].attachments ?? [];
    if (currentAttachments.length >= MAX_ATTACHMENTS) {
      return res
        .status(400)
        .json({ error: `Max ${MAX_ATTACHMENTS} attachments per item.` });
    }

    const attachment = {
      id: generateId(),
      name,
      mimeType,
      sizeBytes,
      dataUrl,
      addedAt: new Date().toISOString(),
    };

    const updated = [...currentAttachments, attachment];

    await pool.query(
      "UPDATE hub_items SET attachments = $1 WHERE id = $2",
      [JSON.stringify(updated), id],
    );

    res.json({ ok: true, attachment });
  } catch (err) {
    console.error("Attachment upload failed:", err);
    res.status(400).json({ error: "Upload failed." });
  }
});

// ─── DELETE /items/:id/attachments?attachmentId=xxx ──────────────────────────

router.delete("/", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid item id." });

  const attachmentId = req.query.attachmentId;
  if (!attachmentId || typeof attachmentId !== "string") {
    return res.status(400).json({ error: "Attachment id required." });
  }

  try {
    const { rows } = await pool.query(
      "SELECT attachments FROM hub_items WHERE id = $1",
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Item not found." });
    }

    const currentAttachments = rows[0].attachments ?? [];
    const updated = currentAttachments.filter((a) => a.id !== attachmentId);

    await pool.query(
      "UPDATE hub_items SET attachments = $1 WHERE id = $2",
      [JSON.stringify(updated), id],
    );

    res.json({ ok: true });
  } catch (err) {
    console.error("Attachment delete failed:", err);
    res.status(400).json({ error: "Delete failed." });
  }
});

export default router;