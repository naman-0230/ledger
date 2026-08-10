import express from "express";
import { pool } from "../db/connection.js";

const router = express.Router();

/**
 * Called by Daybook after saving a hub_item that came from a Pulse email.
 * Updates pulse_emails.linked_*_ids so Pulse UI shows "Opened in Daybook" persistently.
 */
router.post("/", async (req, res) => {
  try {
    const { emailId, hubItemId, section, type } = req.body;

    if (!emailId || !hubItemId) {
      return res.status(400).json({ error: "emailId and hubItemId required" });
    }

    // Determine which linked_*_ids array to update based on section/type
    let column = null;
    if (section === "finance" && (type === "expense" || type === "income")) {
      column = "linked_finance_ids";
    } else if (section === "finance" && type === "subscription") {
      column = "linked_subscription_ids";
    } else if (section === "travel" && (type === "trip" || type === "itinerary")) {
      column = "linked_trip_ids";
    } else if (section === "people" && type === "person") {
      column = "linked_person_ids";
    } else if (section === "plan" && type === "task") {
      column = "linked_task_ids";
    }

    if (!column) {
      return res.json({ skipped: true, reason: "Unknown section/type combination" });
    }

    await pool.query(
      `UPDATE pulse_emails
       SET ${column} = ARRAY(
         SELECT DISTINCT unnest(array_append(${column}, $1))
       )
       WHERE id = $2`,
      [hubItemId, emailId]
    );

    res.json({ linked: true, column, emailId, hubItemId });
  } catch (err) {
    console.error("Link-back error:", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;