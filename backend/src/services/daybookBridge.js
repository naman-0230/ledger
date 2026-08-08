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

  // Fetch email for context note
  const emailResult = await pool.query(
    `SELECT from_name, from_email, subject FROM pulse_emails WHERE id = $1`,
    [emailId]
  );
  const email = emailResult.rows[0];

  // Dedup: check for existing similar task from Pulse
  // Similar = same normalized title, active status, tagged 'pulse'
  const normalizedTitle = cleanTitle.toLowerCase().replace(/\s+/g, " ");
  const dupCheck = await pool.query(
    `SELECT id, title FROM hub_items
     WHERE section = 'plan'
       AND type = 'task'
       AND status = 'active'
       AND 'pulse' = ANY(tags)
       AND LOWER(REGEXP_REPLACE(title, '\\s+', ' ', 'g')) = $1
     LIMIT 1`,
    [normalizedTitle]
  );

  if (dupCheck.rows.length > 0) {
    const existingId = dupCheck.rows[0].id;
    // Link this email to the existing task too
    await pool.query(
      `UPDATE pulse_emails
       SET linked_task_ids = array_append(linked_task_ids, $1)
       WHERE id = $2
         AND NOT ($1 = ANY(linked_task_ids))`,
      [existingId, emailId]
    );
    return {
      taskId: existingId,
      title: cleanTitle,
      due_date,
      priority: mapPriority(priority),
      deduped: true,
      reason: "Similar active task already exists",
    };
  }

  const noteContext = email
    ? `From email: "${email.subject}" — ${email.from_name || email.from_email}`
    : "From Pulse email assistant";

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

  return { taskId, title, due_date, priority: mapPriority(priority) };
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

  // Dedup: check for existing event on same date with similar title
  const normalizedTitle = cleanTitle.toLowerCase().replace(/\s+/g, " ");
  const dupCheck = await pool.query(
    `SELECT id FROM hub_items
     WHERE section = 'plan'
       AND type = 'task'
       AND 'event' = ANY(tags)
       AND due_date = $1
       AND LOWER(REGEXP_REPLACE(title, '\\s+', ' ', 'g')) = $2
     LIMIT 1`,
    [date, normalizedTitle]
  );

  if (dupCheck.rows.length > 0) {
    const existingId = dupCheck.rows[0].id;
    await pool.query(
      `UPDATE pulse_emails
       SET linked_event_ids = array_append(linked_event_ids, $1)
       WHERE id = $2
         AND NOT ($1 = ANY(linked_event_ids))`,
      [existingId, emailId]
    );
    return {
      eventId: existingId,
      title: cleanTitle,
      date,
      time,
      location,
      deduped: true,
    };
  }

  const emailResult = await pool.query(
    `SELECT from_name, from_email, subject FROM pulse_emails WHERE id = $1`,
    [emailId]
  );
  const email = emailResult.rows[0];

  const locationLine = location ? ` @ ${location}` : "";
  const noteContext = email
    ? `From email: "${email.subject}" — ${email.from_name || email.from_email}${locationLine}`
    : `From Pulse email assistant${locationLine}`;

  const details = {
    priority: "normal",
    timeOfDay: "anytime",
    subtasks: [],
    location,
    isEvent: true, // marker so UI can render differently if you want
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

  return { eventId, title, date, time, location };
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