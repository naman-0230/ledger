import { pool } from "../db/connection.js";

/**
 * Map Pulse priority values to Daybook's exact priority values
 */
function mapPriority(pulsePriority) {
  const map = {
    high: "high",
    medium: "normal",
    low: "low",
    normal: "normal",
    urgent: "high",
  };
  return map[pulsePriority?.toLowerCase()] || "normal";
}

/**
 * Generate a stable subtask ID (matches your Daybook pattern)
 */
function newSubtaskId() {
  return `st_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

/**
 * Create a Daybook task from extracted email task data
 * Matches the exact shape TaskModal.jsx produces
 */
export async function createTaskFromEmail(emailId, task) {
  const { title, due_date = null, priority = "normal" } = task;

  if (!title || !title.trim()) {
    throw new Error("Task title is required");
  }

  const cleanTitle = title.trim();

  // Fetch email for context (sender + thread)
  const emailResult = await pool.query(
    `SELECT from_name, from_email, subject, thread_id
     FROM pulse_emails WHERE id = $1`,
    [emailId]
  );

  if (emailResult.rows.length === 0) {
    throw new Error("Email not found");
  }

  const email = emailResult.rows[0];

  // Philosophy C: fuzzy match + context-aware dedup with contextual thresholds
  // Lower threshold when context is guaranteed (same sender/thread)
  // Higher threshold when context is weak (cross-sender)
  const BASE_THRESHOLD = 0.35; // fetch anything above this, then filter
  const dupCheck = await pool.query(
    `SELECT h.id, h.title, h.details, similarity(h.title, $1) as sim,
            src.from_email as source_from_email,
            src.thread_id as source_thread_id,
            EXTRACT(EPOCH FROM (NOW() - h.created_at)) / 3600 as hours_ago
     FROM hub_items h
     LEFT JOIN pulse_emails src
       ON src.id = (h.details->>'sourceEmailId')::INTEGER
     WHERE h.section = 'plan'
       AND h.type = 'task'
       AND h.status = 'active'
       AND 'pulse' = ANY(h.tags)
       AND similarity(h.title, $1) > $2
     ORDER BY sim DESC`,
    [cleanTitle, BASE_THRESHOLD]
  );

  // Apply contextual thresholds
  let matchedTask = null;
  for (const candidate of dupCheck.rows) {
    const sim = parseFloat(candidate.sim);
    const hoursAgo = parseFloat(candidate.hours_ago || 0);
    const sameSender =
      candidate.source_from_email &&
      candidate.source_from_email === email.from_email;
    const sameThread =
      candidate.source_thread_id &&
      candidate.source_thread_id === email.thread_id;

    // Contextual threshold logic:
    // - Same thread:  sim > 0.35 (weakest bar - clearly related conversation)
    // - Same sender:  sim > 0.40 (strong context - same source)
    // - Cross-sender: sim > 0.85 AND within 48h (very high bar for safety)
    let isMatch = false;
    if (sameThread && sim > 0.35) isMatch = true;
    else if (sameSender && sim > 0.40) isMatch = true;
    else if (sim > 0.85 && hoursAgo <= 48) isMatch = true;

    if (isMatch) {
      matchedTask = candidate;
      break;
    }
  }

  if (matchedTask) {
    // Link this email to the existing task
    await pool.query(
      `UPDATE pulse_emails
       SET linked_task_ids = ARRAY(
         SELECT DISTINCT unnest(array_append(linked_task_ids, $1))
       )
       WHERE id = $2`,
      [matchedTask.id, emailId]
    );

    return {
      taskId: matchedTask.id,
      title: cleanTitle,
      due_date,
      priority: mapPriority(priority),
      deduped: true,
      reason: `Merged with existing task "${matchedTask.title}" (similarity ${parseFloat(matchedTask.sim).toFixed(2)})`,
    };
  }

  // No match: create new task
  const noteContext = `From email: "${email.subject}" — ${email.from_name || email.from_email}`;

  const details = {
    priority: mapPriority(priority),
    timeOfDay: "anytime",
    subtasks: [],
    sourceEmailId: emailId,
    createdBy: "pulse",
  };

  const result = await pool.query(
    `INSERT INTO hub_items (
      section, type, title, note, status, tags, details,
      due_date, is_pinned, recurrence_interval
    ) VALUES (
      'plan', 'task', $1, $2, 'active', $3, $4::jsonb,
      $5, FALSE, 1
    ) RETURNING id`,
    [
      cleanTitle,
      noteContext,
      ["pulse", "from-email"],
      JSON.stringify(details),
      due_date,
    ]
  );

  const taskId = result.rows[0].id;

  await pool.query(
    `UPDATE pulse_emails
     SET linked_task_ids = array_append(linked_task_ids, $1)
     WHERE id = $2`,
    [taskId, emailId]
  );

  return {
    taskId,
    title: cleanTitle,
    due_date,
    priority: mapPriority(priority),
  };
}
/**
 * Create a Daybook calendar event from extracted email event data
 * Since your Plan has no 'event' type modal yet, we store as a task with a scheduled time
 * This way it shows up in your Plan and on your calendar view naturally
 */
export async function createEventFromEmail(emailId, event) {
  const { title, date, time = null, location = null } = event;

  if (!title || !date) {
    throw new Error("Event title and date are required");
  }

  const cleanTitle = title.trim();

  const emailResult = await pool.query(
    `SELECT from_name, from_email, subject, thread_id
     FROM pulse_emails WHERE id = $1`,
    [emailId]
  );

  if (emailResult.rows.length === 0) {
    throw new Error("Email not found");
  }

  const email = emailResult.rows[0];

  // Philosophy C dedup for events: fuzzy title + same date + context
  const dupCheck = await pool.query(
    `SELECT h.id, h.title, h.details, similarity(h.title, $1) as sim,
            src.from_email as source_from_email,
            src.thread_id as source_thread_id
     FROM hub_items h
     LEFT JOIN pulse_emails src
       ON src.id = (h.details->>'sourceEmailId')::INTEGER
     WHERE h.section = 'plan'
       AND h.type = 'task'
       AND 'event' = ANY(h.tags)
       AND h.due_date = $2
       AND similarity(h.title, $1) > 0.35
     ORDER BY sim DESC`,
    [cleanTitle, date]
  );

  let matchedEvent = null;
  for (const candidate of dupCheck.rows) {
    const sim = parseFloat(candidate.sim);
    const sameSender =
      candidate.source_from_email &&
      candidate.source_from_email === email.from_email;
    const sameThread =
      candidate.source_thread_id &&
      candidate.source_thread_id === email.thread_id;

    // For events, same date is already required (matched in SQL)
    // So we can be more lenient with context
    let isMatch = false;
    if (sameThread && sim > 0.35) isMatch = true;
    else if (sameSender && sim > 0.40) isMatch = true;
    else if (sim > 0.75) isMatch = true; // same date + high sim = likely same event

    if (isMatch) {
      matchedEvent = candidate;
      break;
    }
  }

  if (matchedEvent) {
    await pool.query(
      `UPDATE pulse_emails
       SET linked_event_ids = ARRAY(
         SELECT DISTINCT unnest(array_append(linked_event_ids, $1))
       )
       WHERE id = $2`,
      [matchedEvent.id, emailId]
    );
    return {
      eventId: matchedEvent.id,
      title: cleanTitle,
      date,
      time,
      location,
      deduped: true,
      reason: `Merged with existing event "${matchedEvent.title}"`,
    };
  }

  const locationLine = location ? ` @ ${location}` : "";
  const noteContext = `From email: "${email.subject}" — ${email.from_name || email.from_email}${locationLine}`;

  const details = {
    priority: "normal",
    timeOfDay: "anytime",
    subtasks: [],
    location,
    isEvent: true,
    sourceEmailId: emailId,
    createdBy: "pulse",
  };

  const result = await pool.query(
    `INSERT INTO hub_items (
      section, type, title, note, status, tags, details,
      due_date, scheduled_time, is_pinned, recurrence_interval
    ) VALUES (
      'plan', 'task', $1, $2, 'active', $3, $4::jsonb,
      $5, $6, FALSE, 1
    ) RETURNING id`,
    [
      cleanTitle,
      noteContext,
      ["pulse", "from-email", "event"],
      JSON.stringify(details),
      date,
      time,
    ]
  );

  const eventId = result.rows[0].id;

  await pool.query(
    `UPDATE pulse_emails
     SET linked_event_ids = array_append(linked_event_ids, $1)
     WHERE id = $2`,
    [eventId, emailId]
  );

  return { eventId, title: cleanTitle, date, time, location };
}

/**
 * Process an email's extracted data and push everything to Daybook
 */
export async function pushEmailToDaybook(emailId) {
  const result = await pool.query(
    `SELECT extracted_tasks, extracted_events, linked_task_ids, linked_event_ids
     FROM pulse_emails WHERE id = $1`,
    [emailId]
  );

  if (result.rows.length === 0) {
    throw new Error("Email not found");
  }

  const row = result.rows[0];
  const tasks = row.extracted_tasks || [];
  const events = row.extracted_events || [];

  const alreadyHasTasks = (row.linked_task_ids || []).length > 0;
  const alreadyHasEvents = (row.linked_event_ids || []).length > 0;

  const createdTasks = [];
  const createdEvents = [];

  if (!alreadyHasTasks) {
    for (const task of tasks) {
      try {
        const t = await createTaskFromEmail(emailId, task);
        createdTasks.push(t);
      } catch (err) {
        console.error("Task creation failed:", err.message);
      }
    }
  }

  if (!alreadyHasEvents) {
    for (const event of events) {
      try {
        const e = await createEventFromEmail(emailId, event);
        createdEvents.push(e);
      } catch (err) {
        console.error("Event creation failed:", err.message);
      }
    }
  }

  return {
    emailId,
    createdTasks,
    createdEvents,
    skippedTasks: alreadyHasTasks ? tasks.length : 0,
    skippedEvents: alreadyHasEvents ? events.length : 0,
  };
}

/**
 * Bulk: push all processed emails that have tasks/events but haven't been pushed yet
 */
export async function pushAllProcessedToDaybook({ limit = 50 } = {}) {
  const result = await pool.query(
    `SELECT id FROM pulse_emails
     WHERE ai_processed_at IS NOT NULL
       AND (jsonb_array_length(extracted_tasks) > 0
            OR jsonb_array_length(extracted_events) > 0)
       AND cardinality(linked_task_ids) = 0
       AND cardinality(linked_event_ids) = 0
     ORDER BY received_at DESC
     LIMIT $1`,
    [limit]
  );

  const results = [];
  for (const row of result.rows) {
    try {
      const r = await pushEmailToDaybook(row.id);
      results.push(r);
    } catch (err) {
      results.push({ emailId: row.id, error: err.message });
    }
  }

  const totalTasks = results.reduce(
    (acc, r) => acc + (r.createdTasks?.length || 0),
    0
  );
  const totalEvents = results.reduce(
    (acc, r) => acc + (r.createdEvents?.length || 0),
    0
  );

  return {
    processed: results.length,
    totalTasksCreated: totalTasks,
    totalEventsCreated: totalEvents,
    results,
  };
}