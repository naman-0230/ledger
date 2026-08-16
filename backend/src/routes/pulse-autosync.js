import express from "express";
import {
  runAutoSync,
  startAutoSync,
  stopAutoSync,
  getAutoSyncStatus,
  setInterval as setAutoSyncInterval,
} from "../services/autoSync.js";

const router = express.Router();

// ─── GET /pulse/autosync/status ──────────────────────────
router.get("/status", (req, res) => {
  res.json(getAutoSyncStatus());
});

// ─── POST /pulse/autosync/run ──────────────────────────
// Trigger a run immediately (doesn't affect schedule)
router.post("/run", async (req, res) => {
  try {
    const result = await runAutoSync();
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/autosync/start ──────────────────────────
router.post("/start", async (req, res) => {
  try {
    const { intervalMinutes } = req.body;
    await startAutoSync(intervalMinutes);
    res.json({ status: "started", ...getAutoSyncStatus() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/autosync/stop ──────────────────────────
router.post("/stop", (req, res) => {
  stopAutoSync();
  res.json({ status: "stopped", ...getAutoSyncStatus() });
});

// ─── PATCH /pulse/autosync/interval ──────────────────────────
router.patch("/interval", async (req, res) => {
  try {
    const { intervalMinutes } = req.body;
    await setAutoSyncInterval(intervalMinutes);
    res.json({ status: "updated", ...getAutoSyncStatus() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;