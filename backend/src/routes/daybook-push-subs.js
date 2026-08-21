import express from "express";
import { pool } from "../db/connection.js";
import { sendPush } from "../services/pushService.js";

const router = express.Router();
const APP = "daybook";

router.get("/vapid-public", (req, res) => {
  const key = process.env.VAPID_PUBLIC_KEY;
  if (!key) return res.status(500).json({ error: "VAPID not configured" });
  res.json({ publicKey: key });
});

router.post("/subscribe", async (req, res) => {
  try {
    const { endpoint, keys, deviceLabel } = req.body;
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return res.status(400).json({ error: "Invalid subscription" });
    }

    await pool.query(
      `INSERT INTO pulse_push_subs (endpoint, p256dh_key, auth_key, device_label, is_active, app)
       VALUES ($1, $2, $3, $4, TRUE, $5)
       ON CONFLICT (endpoint) DO UPDATE
         SET is_active = TRUE,
             p256dh_key = EXCLUDED.p256dh_key,
             auth_key = EXCLUDED.auth_key,
             device_label = EXCLUDED.device_label,
             app = EXCLUDED.app,
             last_used_at = NOW()`,
      [endpoint, keys.p256dh, keys.auth, deviceLabel || null, APP]
    );

    res.json({ subscribed: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post("/unsubscribe", async (req, res) => {
  try {
    const { endpoint } = req.body;
    if (!endpoint) return res.status(400).json({ error: "endpoint required" });

    await pool.query(
      `UPDATE pulse_push_subs SET is_active = FALSE WHERE endpoint = $1 AND app = $2`,
      [endpoint, APP]
    );
    res.json({ unsubscribed: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/test", async (req, res) => {
  try {
    const result = await sendPush({
      triggerType: "test",
      title: "🎉 Daybook notifications work!",
      body: "You'll receive alerts for birthdays, renewals, overdue tasks, and more.",
      url: "/",
      tag: "test",
      bypassChecks: true,
      app: APP,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/subs", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, device_label, created_at, last_used_at
       FROM pulse_push_subs WHERE is_active = TRUE AND app = $1
       ORDER BY last_used_at DESC`,
      [APP]
    );
    res.json({ subscriptions: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/subs/:id", async (req, res) => {
  try {
    await pool.query(
      `UPDATE pulse_push_subs SET is_active = FALSE WHERE id = $1 AND app = $2`,
      [req.params.id, APP]
    );
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/log", async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    const result = await pool.query(
      `SELECT id, trigger_type, title, body, sent_to_count, errors, created_at
       FROM pulse_notification_log
       WHERE app = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [APP, parseInt(limit, 10)]
    );
    res.json({ log: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;