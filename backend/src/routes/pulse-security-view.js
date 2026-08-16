import express from "express";
import { getRecentEvents, getSecurityStats } from "../services/securityLog.js";

const router = express.Router();

// GET /pulse/security/events — recent security events
router.get("/events", async (req, res) => {
  try {
    const { limit = 50, severity, event_type } = req.query;
    const events = await getRecentEvents({
      limit: parseInt(limit, 10),
      severity: severity || null,
      eventType: event_type || null,
    });
    res.json({ events });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /pulse/security/stats — summary counts
router.get("/stats", async (req, res) => {
  try {
    const { hours = 24 } = req.query;
    const stats = await getSecurityStats({ hours: parseInt(hours, 10) });
    res.json({ stats, periodHours: parseInt(hours, 10) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;