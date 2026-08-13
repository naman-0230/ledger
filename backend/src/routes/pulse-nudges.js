import express from "express";
import { generateNudges } from "../services/digestGenerators/nudges.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const nudges = await generateNudges();
    res.json({ nudges });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;