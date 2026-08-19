import { pool } from "../db/connection.js";

/**
 * Build AI context for a specific item.
 * Returns structured data the AI can use to give personalized responses.
 */
export async function buildItemContext(itemId) {
  // 1. Fetch the item itself
  const { rows: itemRows } = await pool.query(
    "SELECT * FROM hub_items WHERE id = $1",
    [itemId],
  );
  if (itemRows.length === 0) return null;

  const item = itemRows[0];
  const details = item.details ?? {};

  // 2. Fetch linked items (via item_links)
  const { rows: linkRows } = await pool.query(
    `SELECT 
       l.link_type,
       l.from_item_id,
       l.to_item_id,
       CASE WHEN l.from_item_id = $1 THEN to_i.title ELSE from_i.title END AS linked_title,
       CASE WHEN l.from_item_id = $1 THEN to_i.section ELSE from_i.section END AS linked_section,
       CASE WHEN l.from_item_id = $1 THEN to_i.type ELSE from_i.type END AS linked_type
     FROM item_links l
     LEFT JOIN hub_items from_i ON l.from_item_id = from_i.id
     LEFT JOIN hub_items to_i ON l.to_item_id = to_i.id
     WHERE l.from_item_id = $1 OR l.to_item_id = $1`,
    [itemId],
  );

  // 3. Fetch related items in same section (siblings)
  const { rows: siblingRows } = await pool.query(
    `SELECT id, title, type, status, details
     FROM hub_items
     WHERE section = $1 AND type = $2 AND id != $3 AND is_archived = FALSE
     ORDER BY updated_at DESC
     LIMIT 10`,
    [item.section, item.type, itemId],
  );

  // 4. Fetch user's goals (from plan section) that might relate
  const { rows: goalRows } = await pool.query(
    `SELECT id, title, status, details
     FROM hub_items
     WHERE section = 'plan' AND type = 'goal' AND is_archived = FALSE
     ORDER BY updated_at DESC
     LIMIT 5`,
  );

  // 5. Build the context object
  const context = {
    item: {
      id: item.id,
      title: item.title,
      section: item.section,
      type: item.type,
      status: item.status,
      note: item.note,
      tags: item.tags,
      details: sanitizeDetailsForAi(details),
      createdAt: item.created_at,
      updatedAt: item.updated_at,
    },
    linkedItems: linkRows.map((l) => ({
      title: l.linked_title,
      section: l.linked_section,
      type: l.linked_type,
      linkType: l.link_type,
    })),
    siblings: siblingRows.map((s) => ({
      id: s.id,
      title: s.title,
      status: s.status,
      progress: s.details?.progress,
      level: s.details?.level,
    })),
    goals: goalRows.map((g) => ({
      title: g.title,
      status: g.status,
      progress: g.details?.progress,
    })),
  };

  return context;
}

/**
 * Build section-level context (overview of all items in a section).
 * Used for section-wide suggestions (e.g., "what should I learn next?").
 */
export async function buildSectionContext(section, type = null) {
  const conditions = ["section = $1", "is_archived = FALSE"];
  const params = [section];
  let idx = 2;

  if (type) {
    conditions.push(`type = $${idx}`);
    params.push(type);
    idx++;
  }

  const { rows } = await pool.query(
    `SELECT id, title, type, status, details, tags, note, updated_at
     FROM hub_items
     WHERE ${conditions.join(" AND ")}
     ORDER BY updated_at DESC
     LIMIT 30`,
    params,
  );

  const items = rows.map((r) => ({
    id: r.id,
    title: r.title,
    type: r.type,
    status: r.status,
    tags: r.tags,
    progress: r.details?.progress,
    level: r.details?.level,
    category: r.details?.category,
    confidence: r.details?.confidence,
    practiceLogCount: (r.details?.practiceLog ?? []).length,
    lastPracticed: getLastPracticed(r.details),
    nextAction: r.details?.nextAction,
  }));

  // Compute section-level stats
  const stats = {
    total: items.length,
    byStatus: {},
    byType: {},
    avgProgress: 0,
  };

  let progressSum = 0;
  let progressCount = 0;

  for (const item of items) {
    stats.byStatus[item.status] = (stats.byStatus[item.status] ?? 0) + 1;
    stats.byType[item.type] = (stats.byType[item.type] ?? 0) + 1;
    if (item.progress !== undefined) {
      progressSum += Number(item.progress);
      progressCount++;
    }
  }
  stats.avgProgress = progressCount > 0 ? Math.round(progressSum / progressCount) : null;

  return { items, stats };
}

/**
 * Fetch persistent conversation history for an item or section.
 */
export async function getConversationHistory(section, itemId, contextType) {

    // Auto-cleanup: check retention setting and delete old conversations
  try {
    const retentionResult = await pool.query(
      "SELECT value FROM daybook_settings WHERE key = 'ai_conversation_retention_days'",
    );
    const retentionDays = retentionResult.rows.length > 0
      ? Number(retentionResult.rows[0].value)
      : 0;

    if (retentionDays > 0) {
      await pool.query(
        `DELETE FROM daybook_ai_conversations
         WHERE last_active < NOW() - INTERVAL '1 day' * $1`,
        [retentionDays],
      );
    }
  } catch {
    // Silent — don't break conversation loading
  }
  
  const conditions = ["section = $1", "context_type = $2"];
  const params = [section, contextType];
  let idx = 3;

  if (itemId) {
    conditions.push(`item_id = $${idx}`);
    params.push(itemId);
  } else {
    conditions.push("item_id IS NULL");
  }

  const { rows } = await pool.query(
    `SELECT id, messages, summary, last_active
     FROM daybook_ai_conversations
     WHERE ${conditions.join(" AND ")}
     ORDER BY last_active DESC
     LIMIT 1`,
    params,
  );

  if (rows.length === 0) return { id: null, messages: [], summary: null };

  const convo = rows[0];
  return {
    id: convo.id,
    messages: convo.messages ?? [],
    summary: convo.summary,
  };
}

/**
 * Save conversation (upsert).
 */
export async function saveConversation(section, itemId, contextType, messages, summary = null) {
  const conditions = ["section = $1", "context_type = $2"];
  const params = [section, contextType];
  let idx = 3;

  if (itemId) {
    conditions.push(`item_id = $${idx}`);
    params.push(itemId);
  } else {
    conditions.push("item_id IS NULL");
  }

  // Check if exists
  const existing = await pool.query(
    `SELECT id FROM daybook_ai_conversations WHERE ${conditions.join(" AND ")}`,
    params,
  );

  // Keep only last 20 messages to avoid context window overflow
  const trimmedMessages = messages.slice(-20);

  if (existing.rows.length > 0) {
    await pool.query(
      `UPDATE daybook_ai_conversations
       SET messages = $1, summary = $2, last_active = NOW()
       WHERE id = $3`,
      [JSON.stringify(trimmedMessages), summary, existing.rows[0].id],
    );
    return existing.rows[0].id;
  }

  const { rows } = await pool.query(
    `INSERT INTO daybook_ai_conversations (section, item_id, context_type, messages, summary)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [section, itemId || null, contextType, JSON.stringify(trimmedMessages), summary],
  );

  return rows[0].id;
}

// ─── Helpers ─────────────

function sanitizeDetailsForAi(details) {
  const clean = { ...details };

  // Remove large raw arrays — replace with summaries
  delete clean.practiceLog;
  delete clean.progressLog;
  delete clean.interactionLog;
  delete clean.claimHistory;
  delete clean.changeLog;

  // Keep method (recipe steps) — critical for cooking AI
  // Keep ingredients — critical for cooking AI
  // Keep threads — critical for knowledge AI

  // Summarize practice log
  if (details.practiceLog?.length) {
    clean._practiceLogSummary = {
      totalSessions: details.practiceLog.length,
      lastSession: details.practiceLog[details.practiceLog.length - 1],
      recentSessions: details.practiceLog.slice(-3),
    };
  }

  // Summarize cook history (DON'T delete — send recent entries for context)
  if (details.cookHistory?.length) {
    clean._cookHistorySummary = {
      totalCooks: details.cookHistory.length,
      lastCook: details.cookHistory[details.cookHistory.length - 1],
      recentCooks: details.cookHistory.slice(-3),
      avgQuality:
        details.cookHistory.filter((c) => c.quality > 0).length > 0
          ? (
              details.cookHistory
                .filter((c) => c.quality > 0)
                .reduce((s, c) => s + c.quality, 0) /
              details.cookHistory.filter((c) => c.quality > 0).length
            ).toFixed(1)
          : null,
    };
    delete clean.cookHistory;
  }

  // Summarize interaction log (for people)
  if (details.interactionLog?.length) {
    clean._interactionLogSummary = {
      totalInteractions: details.interactionLog.length,
      lastInteraction: details.interactionLog[details.interactionLog.length - 1],
      recentInteractions: details.interactionLog.slice(-3),
    };
  }

  return clean;
}

function getLastPracticed(details) {
  const log = details?.practiceLog ?? details?.progressLog ?? [];
  if (log.length === 0) return null;
  const dates = log.map((e) => e.date).filter(Boolean).sort();
  return dates[dates.length - 1] ?? null;
}