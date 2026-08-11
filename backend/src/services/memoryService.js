import { pool } from "../db/connection.js";

/**
 * Look up person context from Daybook People
 * Returns short context string if person exists
 */
export async function lookupPersonContext(fromEmail) {
  if (!fromEmail) return null;

  const result = await pool.query(
    `SELECT title, note, details
     FROM hub_items
     WHERE section = 'people'
       AND type = 'person'
       AND status = 'active'
       AND (details->'contact'->>'email') = $1
     LIMIT 1`,
    [fromEmail.toLowerCase()]
  );

  if (result.rows.length === 0) return null;

  const person = result.rows[0];
  const details = person.details || {};
  const contact = details.contact || {};

  const parts = [`Person: ${person.title}`];
  if (details.relationship) parts.push(`Relationship: ${details.relationship}`);
  if (details.category) parts.push(`Category: ${details.category}`);
  if (person.note) parts.push(`Notes: ${person.note.slice(0, 200)}`);

  return parts.join("; ");
}

/**
 * Get active topics from both Daybook goals + Pulse topics table
 * Returns keyword-matched topics for a given email
 */
export async function findRelevantTopics(emailText) {
  if (!emailText) return [];

  const lower = emailText.toLowerCase();

  // Pull from pulse_topics
  const pulseTopics = await pool.query(
    `SELECT id, topic, description, keywords, priority_boost
     FROM pulse_topics
     WHERE is_active = TRUE`
  );

  // Pull active Daybook goals as implicit topics
  const daybookGoals = await pool.query(
    `SELECT id, title, note
     FROM hub_items
     WHERE section = 'plan'
       AND type = 'goal'
       AND status = 'active'
       AND is_archived = FALSE
     LIMIT 20`
  );

  const matched = [];

  // Match pulse_topics via keywords
  for (const t of pulseTopics.rows) {
    const keywords = t.keywords || [];
    if (keywords.length === 0) {
      // No keywords → fallback to topic title
      if (lower.includes(t.topic.toLowerCase())) {
        matched.push({
          source: "pulse_topic",
          id: t.id,
          text: `Topic: ${t.topic}${t.description ? ` (${t.description.slice(0, 100)})` : ""}`,
          priorityBoost: t.priority_boost,
        });
      }
    } else {
      const hit = keywords.some((k) => lower.includes(k.toLowerCase()));
      if (hit) {
        matched.push({
          source: "pulse_topic",
          id: t.id,
          text: `Topic: ${t.topic}${t.description ? ` (${t.description.slice(0, 100)})` : ""}`,
          priorityBoost: t.priority_boost,
        });
      }
    }
  }

  // Match Daybook goals via title words
  for (const g of daybookGoals.rows) {
    const goalWords = g.title.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    const hit = goalWords.some((w) => lower.includes(w));
    if (hit) {
      matched.push({
        source: "daybook_goal",
        id: g.id,
        text: `Goal: ${g.title}${g.note ? ` — ${g.note.slice(0, 80)}` : ""}`,
        priorityBoost: null,
      });
    }
  }

  // Limit to top 3 to keep tokens bounded
  return matched.slice(0, 3);
}

/**
 * Increment hit counter on a matched topic
 */
export async function bumpTopicHit(topicId) {
  await pool.query(
    `UPDATE pulse_topics
     SET hit_count = hit_count + 1
     WHERE id = $1`,
    [topicId]
  );
}

/**
 * Get all senders eligible for auto-suggest (5+ recent emails, not automated)
 */
export async function getSuggestedPeople({ minRecentCount = 5 } = {}) {
  const result = await pool.query(
    `SELECT s.*
     FROM pulse_sender_stats s
     WHERE s.recent_count >= $1
       AND s.automated_count::float / GREATEST(s.email_count, 1) < 0.5
       AND NOT EXISTS (
         SELECT 1 FROM hub_items h
         WHERE h.section = 'people'
           AND h.type = 'person'
           AND (h.details->'contact'->>'email') = s.from_email
       )
     ORDER BY s.recent_count DESC
     LIMIT 20`,
    [minRecentCount]
  );
  return result.rows;
}

/**
 * Refresh the materialized view (call after big sync)
 */
export async function refreshSenderStats() {
  try {
    await pool.query(`REFRESH MATERIALIZED VIEW CONCURRENTLY pulse_sender_stats`);
  } catch {
    // Fallback: non-concurrent refresh if unique index not fully populated
    await pool.query(`REFRESH MATERIALIZED VIEW pulse_sender_stats`);
  }
}