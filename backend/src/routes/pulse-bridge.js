import express from "express";
import {
  pushEmailToDaybook,
  pushAllProcessedToDaybook,
  createTaskFromEmail,
  createEventFromEmail,
} from "../services/daybookBridge.js";

const router = express.Router();

// ─── POST /pulse/bridge/push/:emailId ──────────────────────────
// Push extracted tasks + events from one email into Daybook
router.post("/push/:emailId", async (req, res) => {
  try {
    const result = await pushEmailToDaybook(parseInt(req.params.emailId, 10));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/bridge/push-all ──────────────────────────
router.post("/push-all", async (req, res) => {
  try {
    const { limit = 50 } = req.body;
    const result = await pushAllProcessedToDaybook({ limit });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/bridge/task ──────────────────────────
// Manually create a task from an email
router.post("/task", async (req, res) => {
  try {
    const { emailId, task } = req.body;
    if (!emailId || !task) {
      return res.status(400).json({ error: "emailId and task required" });
    }
    const result = await createTaskFromEmail(emailId, task);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/bridge/event ──────────────────────────
// Manually create an event from an email
router.post("/event", async (req, res) => {
  try {
    const { emailId, event } = req.body;
    if (!emailId || !event) {
      return res.status(400).json({ error: "emailId and event required" });
    }
    const result = await createEventFromEmail(emailId, event);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;