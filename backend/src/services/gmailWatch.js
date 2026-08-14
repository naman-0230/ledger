import { getGmailClient } from "./gmail.js";
import { pool } from "../db/connection.js";

const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT_ID;
const TOPIC_NAME = process.env.PUBSUB_TOPIC_NAME || "gmail-notifications";
const TOPIC_FULL = `projects/${PROJECT_ID}/topics/${TOPIC_NAME}`;

/**
 * Start watching a Gmail account for new messages
 * Gmail sends push to our Pub/Sub topic when new mail arrives
 */
export async function startWatch(accountId) {
  const acc = await pool.query(
    `SELECT id, email_address FROM pulse_accounts WHERE id = $1`,
    [accountId]
  );
  if (acc.rows.length === 0) throw new Error("Account not found");
  const account = acc.rows[0];

  const gmail = await getGmailClient(accountId);

  try {
    const response = await gmail.users.watch({
      userId: "me",
      requestBody: {
        topicName: TOPIC_FULL,
        labelIds: ["INBOX"],
        labelFilterBehavior: "INCLUDE",
      },
    });

    const historyId = response.data.historyId;
    const expiration = new Date(parseInt(response.data.expiration, 10));

    await pool.query(
      `UPDATE pulse_accounts
       SET watch_active = TRUE,
           watch_expiration = $1,
           watch_history_id = $2,
           watch_last_renewed = NOW(),
           watch_last_error = NULL
       WHERE id = $3`,
      [expiration, historyId, accountId]
    );

    console.log(
      `👀 Watch started for ${account.email_address} — expires ${expiration.toISOString()}`
    );

    return { started: true, historyId, expiration };
  } catch (err) {
    await pool.query(
      `UPDATE pulse_accounts
       SET watch_active = FALSE,
           watch_last_error = $1
       WHERE id = $2`,
      [err.message, accountId]
    );
    throw err;
  }
}

/**
 * Stop watching an account
 */
export async function stopWatch(accountId) {
  const gmail = await getGmailClient(accountId);
  try {
    await gmail.users.stop({ userId: "me" });
  } catch (err) {
    console.error(`Watch stop failed for ${accountId}:`, err.message);
  }

  await pool.query(
    `UPDATE pulse_accounts
     SET watch_active = FALSE,
         watch_expiration = NULL,
         watch_history_id = NULL
     WHERE id = $1`,
    [accountId]
  );

  return { stopped: true };
}

/**
 * Start watches for all active accounts
 */
export async function startAllWatches() {
  const accounts = await pool.query(
    `SELECT id, email_address FROM pulse_accounts WHERE is_active = TRUE`
  );

  const results = [];
  for (const acc of accounts.rows) {
    try {
      const r = await startWatch(acc.id);
      results.push({ email: acc.email_address, ...r });
    } catch (err) {
      results.push({ email: acc.email_address, error: err.message });
    }
  }
  return results;
}

/**
 * Renew watches that are about to expire (within 24 hours)
 * Called from auto-sync
 */
export async function renewExpiringWatches() {
  const soon = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const expiring = await pool.query(
    `SELECT id, email_address FROM pulse_accounts
     WHERE is_active = TRUE
       AND (watch_active = FALSE OR watch_expiration < $1)`,
    [soon]
  );

  if (expiring.rows.length === 0) return { renewed: 0 };

  let renewed = 0;
  for (const acc of expiring.rows) {
    try {
      await startWatch(acc.id);
      renewed++;
    } catch (err) {
      console.error(`Renew failed for ${acc.email_address}:`, err.message);
    }
  }

  console.log(`🔁 Renewed ${renewed} Gmail watches`);
  return { renewed };
}

/**
 * Fetch new messages via Gmail history API since last known history ID
 * Called when Pub/Sub webhook fires
 */
export async function fetchNewMessagesSinceHistory(accountId, startHistoryId) {
  const gmail = await getGmailClient(accountId);

  try {
    const response = await gmail.users.history.list({
      userId: "me",
      startHistoryId,
      historyTypes: ["messageAdded"],
      labelId: "INBOX",
    });

    const messagesAdded = [];
    for (const record of response.data.history || []) {
      for (const msg of record.messagesAdded || []) {
        if (msg.message?.id) {
          messagesAdded.push(msg.message.id);
        }
      }
    }

    // Deduplicate
    const uniqueIds = [...new Set(messagesAdded)];

    // Update stored history ID to newest
    if (response.data.historyId) {
      await pool.query(
        `UPDATE pulse_accounts SET watch_history_id = $1 WHERE id = $2`,
        [response.data.historyId, accountId]
      );
    }

    return { newMessageIds: uniqueIds };
  } catch (err) {
    // If history ID is too old, Gmail returns 404 → need fresh watch
    if (err.status === 404 || err.code === 404) {
      console.warn(`History too old for account ${accountId}, restarting watch`);
      await startWatch(accountId);
      return { newMessageIds: [], reset: true };
    }
    throw err;
  }
}