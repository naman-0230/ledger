import express from "express";
import {
  markEmailRead,
  markThreadRead,
  markThreadUnread,
  archiveThread,
  unarchiveThread,
  toggleStar,
  snoozeThread,
  unsnoozeThread,
  sendReply,
} from "../services/gmailActions.js";
import { runTimeMaintenance } from "../services/timeDecay.js";

const router = express.Router();

// ─── POST /pulse/actions/thread/:id/read ──────────────────────────
router.post("/thread/:id/read", async (req, res) => {
  try {
    const result = await markThreadRead(parseInt(req.params.id, 10));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/actions/thread/:id/unread ──────────────────────────
router.post("/thread/:id/unread", async (req, res) => {
  try {
    const result = await markThreadUnread(parseInt(req.params.id, 10));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/actions/thread/:id/archive ──────────────────────────
router.post("/thread/:id/archive", async (req, res) => {
  try {
    const result = await archiveThread(parseInt(req.params.id, 10));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post("/thread/:id/unarchive", async (req, res) => {
  try {
    const result = await unarchiveThread(parseInt(req.params.id, 10));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/actions/thread/:id/star ──────────────────────────
router.post("/thread/:id/star", async (req, res) => {
  try {
    const { star = true } = req.body;
    const result = await toggleStar(parseInt(req.params.id, 10), star);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/actions/thread/:id/snooze ──────────────────────────
router.post("/thread/:id/snooze", async (req, res) => {
  try {
    const { snoozedUntil } = req.body;
    if (!snoozedUntil) return res.status(400).json({ error: "snoozedUntil required" });
    const result = await snoozeThread(parseInt(req.params.id, 10), snoozedUntil);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post("/thread/:id/unsnooze", async (req, res) => {
  try {
    const result = await unsnoozeThread(parseInt(req.params.id, 10));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/actions/email/:id/reply ──────────────────────────
router.post("/email/:id/reply", async (req, res) => {
  try {
    const { body } = req.body;
    if (!body || !body.trim()) {
      return res.status(400).json({ error: "Reply body required" });
    }
    const result = await sendReply(parseInt(req.params.id, 10), body);
    res.json(result);
  } catch (err) {
    console.error("Send reply error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/actions/email/:id/read ──────────────────────────
router.post("/email/:id/read", async (req, res) => {
  try {
    const result = await markEmailRead(parseInt(req.params.id, 10));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/actions/maintenance ──────────────────────────
// Manual trigger for time decay + snooze resurface
router.post("/maintenance", async (req, res) => {
  try {
    const result = await runTimeMaintenance();
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;