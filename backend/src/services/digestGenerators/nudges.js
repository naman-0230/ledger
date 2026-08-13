import { pool } from "../../db/connection.js";

/**
 * Generate in-app nudges based on current state
 * Returns array of nudges to display
 */
export async function generateNudges() {
  const nudges = [];

   // Load active dismissals
  const dismissedResult = await pool.query(
    `SELECT nudge_id FROM pulse_nudge_dismissals
     WHERE reappear_after IS NULL OR reappear_after > NOW()`
  );
  const dismissed = new Set(dismissedResult.rows.map((r) => r.nudge_id));

  // Nudge 1: Urgent emails older than 2 hours, unread
  const oldUrgent = await pool.query(
    `SELECT COUNT(*) as count FROM pulse_emails
     WHERE ai_priority = 'urgent'
       AND is_read = FALSE
       AND is_archived = FALSE
       AND is_snoozed = FALSE
       AND received_at < NOW() - INTERVAL '2 hours'`
  );
  if (parseInt(oldUrgent.rows[0].count, 10) > 0 && !dismissed.has("old_urgent")) {
    nudges.push({
      id: "old_urgent",
      severity: "warn",
      message: `${oldUrgent.rows[0].count} urgent email${oldUrgent.rows[0].count === 1 ? "" : "s"} unread for over 2 hours`,
      action: "View urgent",
      url: "/inbox?priority=urgent",
    });
  }

  // Nudge 2: Bills due within 3 days
  const upcomingBills = await pool.query(
    `SELECT COUNT(*) as count FROM pulse_emails
     WHERE (extracted_amounts->'finance'->>'due_date')::DATE BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '3 days'
       AND cardinality(linked_finance_ids) = 0
       AND is_archived = FALSE`
  );
  if (parseInt(upcomingBills.rows[0].count, 10) > 0 && !dismissed.has("upcoming_bills")) {
    nudges.push({
      id: "upcoming_bills",
      severity: "info",
      message: `${upcomingBills.rows[0].count} bill${upcomingBills.rows[0].count === 1 ? "" : "s"} due within 3 days`,
      action: "Review finance",
      url: "/inbox?category=finance",
    });
  }

  // Nudge 3: Draft replies waiting
  const draftedReplies = await pool.query(
    `SELECT COUNT(*) as count FROM pulse_emails
     WHERE ai_reply_draft IS NOT NULL
       AND ai_reply_draft != ''
       AND replied_at IS NULL
       AND is_archived = FALSE
       AND ai_priority IN ('urgent', 'high')`
  );
  if (parseInt(draftedReplies.rows[0].count, 10) > 0 && !dismissed.has("drafted_replies")) {
    nudges.push({
      id: "drafted_replies",
      severity: "info",
      message: `${draftedReplies.rows[0].count} priority email${draftedReplies.rows[0].count === 1 ? "" : "s"} with AI-drafted replies waiting`,
      action: "Review",
      url: "/inbox?priority=urgent",
    });
  }

  // Nudge 4: Snoozed items that just resurfaced (< 6 hours)
  const resurfaced = await pool.query(
    `SELECT COUNT(*) as count FROM pulse_threads
     WHERE resurfaced_at IS NOT NULL
       AND resurfaced_at > NOW() - INTERVAL '6 hours'`
  );
  if (parseInt(resurfaced.rows[0].count, 10) > 0 && !dismissed.has("resurfaced")) {
    nudges.push({
      id: "resurfaced",
      severity: "info",
      message: `${resurfaced.rows[0].count} snoozed thread${resurfaced.rows[0].count === 1 ? "" : "s"} just came back`,
      action: "See them",
      url: "/inbox",
    });
  }

  // Nudge 5: Many pending processing
  const pending = await pool.query(
    `SELECT COUNT(*) as count FROM pulse_emails
     WHERE ai_processed_at IS NULL`
  );
  if (parseInt(pending.rows[0].count, 10) >= 10 && !dismissed.has("many_pending")) {
    nudges.push({
      id: "many_pending",
      severity: "info",
      message: `${pending.rows[0].count} emails waiting to be processed`,
      action: "Process now",
      url: null, // dashboard already has a button for this
    });
  }

  return nudges;
}