import express from "express";
import { pool } from "../db/connection.js";
import { sendPush } from "../services/pushService.js";

const router = express.Router();

// GET /pulse/push/vapid-public — get the public key
router.get("/vapid-public", (req, res) => {
  const key = process.env.VAPID_PUBLIC_KEY;
  if (!key) return res.status(500).json({ error: "VAPID not configured" });
  res.json({ publicKey: key });
});

// POST /pulse/push/subscribe — save a new subscription
router.post("/subscribe", async (req, res) => {
  try {
    const { endpoint, keys, deviceLabel } = req.body;
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return res.status(400).json({ error: "Invalid subscription" });
    }

    await pool.query(
      `INSERT INTO pulse_push_subs (endpoint, p256dh_key, auth_key, device_label, is_active)
       VALUES ($1, $2, $3, $4, TRUE)
       ON CONFLICT (endpoint) DO UPDATE
         SET is_active = TRUE,
             p256dh_key = EXCLUDED.p256dh_key,
             auth_key = EXCLUDED.auth_key,
             device_label = EXCLUDED.device_label,
             last_used_at = NOW()`,
      [endpoint, keys.p256dh, keys.auth, deviceLabel || null]
    );

    res.json({ subscribed: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST /pulse/push/unsubscribe — remove a subscription
router.post("/unsubscribe", async (req, res) => {
  try {
    const { endpoint } = req.body;
    if (!endpoint) return res.status(400).json({ error: "endpoint required" });

    await pool.query(
      `UPDATE pulse_push_subs SET is_active = FALSE WHERE endpoint = $1`,
      [endpoint]
    );
    res.json({ unsubscribed: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /pulse/push/test — send test notification
router.post("/test", async (req, res) => {
  try {
    const result = await sendPush({
      triggerType: "test",
      title: "🎉 Pulse notifications work!",
      body: "You'll receive alerts for urgent emails, digests, and more.",
      url: "/",
      tag: "test",
      bypassChecks: true,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /pulse/push/subs — list active subscriptions
router.get("/subs", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, device_label, created_at, last_used_at
       FROM pulse_push_subs WHERE is_active = TRUE
       ORDER BY last_used_at DESC`
    );
    res.json({ subscriptions: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /pulse/push/subs/:id — remove specific subscription
router.delete("/subs/:id", async (req, res) => {
  try {
    await pool.query(
      `UPDATE pulse_push_subs SET is_active = FALSE WHERE id = $1`,
      [req.params.id]
    );
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /pulse/push/log — recent notification history
router.get("/log", async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    const result = await pool.query(
      `SELECT id, trigger_type, title, body, sent_to_count, errors, created_at
       FROM pulse_notification_log
       ORDER BY created_at DESC
       LIMIT $1`,
      [parseInt(limit, 10)]
    );
    res.json({ log: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;