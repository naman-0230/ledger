import { pool } from "../db/connection.js";
import { rawChat } from "./aiProvider.js";
import { withTracking } from "../utils/aiUsageTracker.js";

/**
 * Full-text search over emails
 * Returns ranked results with snippets
 */
export async function searchEmails(query, { limit = 20, offset = 0 } = {}) {
  if (!query || !query.trim()) return { results: [], total: 0 };

  const q = query.trim();
  // Convert user query to tsquery — sanitize + use plainto_tsquery for natural queries
  const result = await pool.query(
    `SELECT
       e.id,
       e.pulse_thread_id,
       e.subject,
       e.from_email,
       e.from_name,
       e.snippet,
       e.ai_summary,
       e.ai_priority,
       e.ai_category,
       e.received_at,
       ts_rank(e.search_vector, plainto_tsquery('english', $1)) as rank,
       ts_headline(
         'english',
         COALESCE(e.ai_summary, e.snippet, ''),
         plainto_tsquery('english', $1),
         'MaxWords=25, MinWords=5, StartSel=<mark>, StopSel=</mark>'
       ) as snippet_highlighted
     FROM pulse_emails e
     WHERE e.search_vector @@ plainto_tsquery('english', $1)
       AND e.is_archived = FALSE
     ORDER BY rank DESC, e.received_at DESC
     LIMIT $2 OFFSET $3`,
    [q, limit, offset]
  );

  const countResult = await pool.query(
    `SELECT COUNT(*) as total FROM pulse_emails
     WHERE search_vector @@ plainto_tsquery('english', $1)
       AND is_archived = FALSE`,
    [q]
  );

  return {
    results: result.rows,
    total: parseInt(countResult.rows[0].total, 10),
    query: q,
  };
}

/**
 * "What did I miss?" style natural language query
 * Steps:
 *   1. Understand user intent (Groq)
 *   2. Convert to full-text search terms
 *   3. Fetch top emails
 *   4. Have AI synthesize an answer
 */
export async function askQuestion(userQuestion, { maxContextEmails = 10 } = {}) {
  if (!userQuestion || !userQuestion.trim()) {
    throw new Error("Question required");
  }

  // Step 1: extract search terms + time window
  const intentPrompt = [
    {
      role: "system",
      content: `You extract search parameters from natural language questions about a user's email inbox.
Return valid JSON only:
{
  "search_terms": "keywords to search in email subject/body/sender. Leave EMPTY STRING if question is about time period or general overview.",
  "sender_filter": "exact email or name to filter by, or null",
  "days_back": integer (default 7, max 90),
  "priority_filter": "urgent"|"high"|"normal"|"low"|"promotional"|null,
  "category_filter": "work"|"personal"|"finance"|"travel"|"promotional"|"social"|"newsletter"|"security"|"other"|null,
  "intent_summary": "one line: what user wants to know"
}

IMPORTANT RULES:
- "What did I miss yesterday/this week?" → search_terms: "", days_back: 1 or 7
- "What did Amazon send?" → search_terms: "Amazon", sender_filter: "amazon"
- "Any bills due?" → search_terms: "bill invoice payment due", category_filter: "finance"
- "Emails from Rahul" → search_terms: "", sender_filter: "Rahul"
- General overview questions → search_terms: "", appropriate days_back
- Specific topic questions → include topic keywords in search_terms

No markdown. JSON only.`,
    },
    {
      role: "user",
      content: `Question: "${userQuestion}"`,
    },
  ];

  const intentResult = await withTracking("search_intent", "pulse", () =>
    rawChat(intentPrompt, { temperature: 0.1, maxTokens: 400, json: true })
  );

  let intent;
  try {
    intent = JSON.parse(intentResult.content);
  } catch {
    intent = { search_terms: userQuestion, days_back: 7 };
  }

  // Step 2: search
  const searchTerms = (intent.search_terms || "").trim();
  const senderFilter = (intent.sender_filter || "").trim();
  const daysBack = Math.min(Math.max(intent.days_back || 7, 1), 90);
  const hasKeywords = searchTerms.length >= 3;
  const hasSender = senderFilter.length >= 2;

  const conditions = [`e.received_at > NOW() - INTERVAL '${daysBack} days'`];
  const values = [];
  let idx = 1;

  if (hasKeywords) {
    conditions.push(`e.search_vector @@ plainto_tsquery('english', $${idx})`);
    values.push(searchTerms);
    idx++;
  }

  if (hasSender) {
    conditions.push(
      `(LOWER(e.from_email) LIKE $${idx} OR LOWER(e.from_name) LIKE $${idx})`
    );
    values.push(`%${senderFilter.toLowerCase()}%`);
    idx++;
  }

  if (intent.priority_filter) {
    conditions.push(`e.ai_priority = $${idx++}`);
    values.push(intent.priority_filter);
  }
  if (intent.category_filter) {
    conditions.push(`e.ai_category = $${idx++}`);
    values.push(intent.category_filter);
  }

  values.push(maxContextEmails);

    const rankExpr = hasKeywords
      ? `ts_rank(e.search_vector, plainto_tsquery('english', $1)) as rank`
      : "1 as rank";

    const searchResult = await pool.query(
      `SELECT
         e.id, e.pulse_thread_id, e.subject, e.from_email, e.from_name,
         e.ai_summary, e.ai_priority, e.ai_category, e.received_at,
         ${rankExpr}
       FROM pulse_emails e
       WHERE e.is_archived = FALSE
         AND ${conditions.join(" AND ")}
       ORDER BY ${hasKeywords ? "rank DESC," : ""} e.received_at DESC
       LIMIT $${idx}`,
      values
    );

  const emails = searchResult.rows;

  if (emails.length === 0) {
    return {
      question: userQuestion,
      intent,
      answer: "No matching emails found.",
      sources: [],
    };
  }

  // Step 3: synthesize answer
  const contextText = emails
    .map((e, i) => {
      const from = e.from_name || e.from_email;
      const date = new Date(e.received_at).toISOString().slice(0, 10);
      return `[${i + 1}] From: ${from} · ${date} · ${e.ai_priority || "normal"}
Subject: ${e.subject || "(none)"}
Summary: ${e.ai_summary || "(no AI summary)"}`;
    })
    .join("\n\n");

  const answerPrompt = [
    {
      role: "system",
      content: `You answer questions about the user's inbox based on provided emails.
Rules:
- Be concise (2-4 sentences)
- Reference specific emails by number when useful ("From email [3]...")
- If context doesn't answer the question, say "I don't have that information in your recent emails."
- No preamble, no filler.`,
    },
    {
      role: "user",
      content: `Question: ${userQuestion}\n\nRelevant emails:\n${contextText}`,
    },
  ];

  const answerResult = await withTracking("search_answer", "pulse", () =>
    rawChat(answerPrompt, { temperature: 0.3, maxTokens: 400 })
  );

  return {
    question: userQuestion,
    intent,
    answer: answerResult.content.trim(),
    sources: emails.map((e) => ({
      id: e.id,
      threadId: e.pulse_thread_id,
      subject: e.subject,
      from: e.from_name || e.from_email,
      priority: e.ai_priority,
      receivedAt: e.received_at,
    })),
  };
}