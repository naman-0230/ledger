import express from "express";
import {
  pushFinanceToDaybook,
  pushSubscriptionToDaybook,
  pushTravelToDaybook,
  addSenderAsPerson,
} from "../services/daybookPushers.js";

const router = express.Router();

// ─── POST /pulse/push/finance/:emailId ──────────────────────────
router.post("/finance/:emailId", async (req, res) => {
  try {
    const result = await pushFinanceToDaybook(
      parseInt(req.params.emailId, 10),
      req.body?.override || null
    );
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/push/subscription/:emailId ──────────────────────────
router.post("/subscription/:emailId", async (req, res) => {
  try {
    const result = await pushSubscriptionToDaybook(
      parseInt(req.params.emailId, 10),
      req.body?.override || null
    );
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/push/travel/:emailId ──────────────────────────
router.post("/travel/:emailId", async (req, res) => {
  try {
    const result = await pushTravelToDaybook(
      parseInt(req.params.emailId, 10),
      req.body?.override || null
    );
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /pulse/push/person/:emailId ──────────────────────────
router.post("/person/:emailId", async (req, res) => {
  try {
    const result = await addSenderAsPerson(parseInt(req.params.emailId, 10));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;