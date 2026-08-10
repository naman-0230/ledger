import express from "express";
import { getPulseSummary } from "../services/pulseSummary.js";

const router = express.Router();

// ─── GET /pulse/summary ──────────────────────────
// Compact summary for Daybook home widget
router.get("/", async (req, res) => {
  try {
    const summary = await getPulseSummary();
    res.json(summary);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;