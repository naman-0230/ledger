import express from "express";
import { computeDaybookNotifications } from "../services/daybookNotifications.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const { notifications, mode, maxBell } = await computeDaybookNotifications();

    if (mode === "off") {
      return res.json({ notifications: [], fetchedAt: new Date().toISOString() });
    }

    const finalNotifications = mode === "urgent-only"
      ? notifications.filter((n) => n.urgency === "urgent")
      : notifications;

    res.json({
      notifications: finalNotifications.slice(0, maxBell),
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Notifications failed:", err);
    res.status(500).json({ error: "Could not compute notifications." });
  }
});

export default router;