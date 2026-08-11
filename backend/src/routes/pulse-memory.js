import express from "express";
import { getSuggestedPeople, refreshSenderStats } from "../services/memoryService.js";

const router = express.Router();

router.get("/suggested-people", async (req, res) => {
  try {
    const { minRecentCount = 5 } = req.query;
    const people = await getSuggestedPeople({
      minRecentCount: parseInt(minRecentCount, 10),
    });
    res.json({ people });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/refresh-stats", async (req, res) => {
  try {
    await refreshSenderStats();
    res.json({ refreshed: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;