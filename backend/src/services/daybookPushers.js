import { pool } from "../db/connection.js";

/**
 * Push a finance detection to Daybook as a hub_items expense
 */
export async function pushFinanceToDaybook(emailId, financeOverride = null) {
  const emailResult = await pool.query(
    `SELECT id, from_name, from_email, subject, extracted_amounts, linked_finance_ids
     FROM pulse_emails WHERE id = $1`,
    [emailId]
  );
  if (emailResult.rows.length === 0) throw new Error("Email not found");
  const email = emailResult.rows[0];

  const finance = financeOverride || email.extracted_amounts?.finance;
  if (!finance) throw new Error("No finance data to push");

  // Try to find matching category by name hint
  let categoryId = null;
  if (finance.category_hint) {
    const cat = await pool.query(
      `SELECT id FROM finance_categories
       WHERE LOWER(name) = LOWER($1) AND is_archived = FALSE
       LIMIT 1`,
      [finance.category_hint]
    );
    if (cat.rows.length > 0) categoryId = cat.rows[0].id;
  }

  // Use first non-archived account as default
  const acct = await pool.query(
    `SELECT id FROM finance_accounts WHERE is_archived = FALSE ORDER BY sort_order LIMIT 1`
  );
  const accountId = acct.rows[0]?.id || null;

  const isRefund = finance.type === "refund";
  const title = finance.merchant
    ? `${finance.type === "receipt" ? "Paid" : finance.type === "refund" ? "Refund from" : "Bill from"} ${finance.merchant}`
    : `${finance.type || "Expense"} — ${email.subject?.slice(0, 60) || ""}`;

  const noteContext = `From email: "${email.subject}" — ${email.from_name || email.from_email}`;

  const result = await pool.query(
    `INSERT INTO hub_items (
      section, type, title, note, status, tags, details,
      amount, currency, due_date, is_refund, account_id, category_id
    ) VALUES (
      'finance', 'expense', $1, $2, 'active',
      ARRAY['pulse', 'from-email'], $3::jsonb,
      $4, $5, $6, $7, $8, $9
    ) RETURNING id`,
    [
      title,
      noteContext,
      JSON.stringify({
        sourceEmailId: emailId,
        createdBy: "pulse",
        financeType: finance.type,
        merchant: finance.merchant,
      }),
      finance.amount || 0,
      finance.currency || "INR",
      finance.due_date || null,
      isRefund,
      accountId,
      categoryId,
    ]
  );

  const hubItemId = result.rows[0].id;

  await pool.query(
    `UPDATE pulse_emails
     SET linked_finance_ids = array_append(linked_finance_ids, $1)
     WHERE id = $2`,
    [hubItemId, emailId]
  );

  return { hubItemId, type: "finance", title };
}

/**
 * Push a subscription to Daybook
 */
export async function pushSubscriptionToDaybook(emailId, subOverride = null) {
  const emailResult = await pool.query(
    `SELECT id, from_name, from_email, subject, extracted_amounts, linked_subscription_ids
     FROM pulse_emails WHERE id = $1`,
    [emailId]
  );
  if (emailResult.rows.length === 0) throw new Error("Email not found");
  const email = emailResult.rows[0];

  const sub = subOverride || email.extracted_amounts?.subscription;
  if (!sub) throw new Error("No subscription data to push");

  const title = sub.service_name || `Subscription — ${email.subject?.slice(0, 60)}`;
  const noteContext = `From email: "${email.subject}" — ${email.from_name || email.from_email}`;

  const result = await pool.query(
    `INSERT INTO hub_items (
      section, type, title, note, status, tags, details,
      amount, currency, due_date, recurrence
    ) VALUES (
      'finance', 'subscription', $1, $2, 'active',
      ARRAY['pulse', 'from-email'], $3::jsonb,
      $4, $5, $6, $7
    ) RETURNING id`,
    [
      title,
      noteContext,
      JSON.stringify({
        sourceEmailId: emailId,
        createdBy: "pulse",
        serviceName: sub.service_name,
        cadence: sub.cadence,
      }),
      sub.amount || 0,
      sub.currency || "INR",
      sub.renewal_date || null,
      sub.cadence === "yearly" ? "yearly" : sub.cadence === "weekly" ? "weekly" : "monthly",
    ]
  );

  const hubItemId = result.rows[0].id;

  await pool.query(
    `UPDATE pulse_emails
     SET linked_subscription_ids = array_append(linked_subscription_ids, $1)
     WHERE id = $2`,
    [hubItemId, emailId]
  );

  return { hubItemId, type: "subscription", title };
}

/**
 * Push travel booking to Daybook (creates a trip + optionally itinerary items)
 */
export async function pushTravelToDaybook(emailId, travelOverride = null) {
  const emailResult = await pool.query(
    `SELECT id, from_name, from_email, subject, extracted_amounts, linked_trip_ids
     FROM pulse_emails WHERE id = $1`,
    [emailId]
  );
  if (emailResult.rows.length === 0) throw new Error("Email not found");
  const email = emailResult.rows[0];

  const travel = travelOverride || email.extracted_amounts?.travel;
  if (!travel) throw new Error("No travel data to push");

  const tripTitle = travel.from_location && travel.to_location
    ? `${travel.from_location} → ${travel.to_location}`
    : travel.provider
    ? `${travel.type || "Trip"} — ${travel.provider}`
    : `Trip — ${email.subject?.slice(0, 60)}`;

  const noteContext = `From email: "${email.subject}" — ${email.from_name || email.from_email}`;

  // Create trip
  const tripResult = await pool.query(
    `INSERT INTO hub_items (
      section, type, title, note, status, tags, details, due_date
    ) VALUES (
      'travel', 'trip', $1, $2, 'active',
      ARRAY['pulse', 'from-email'], $3::jsonb, $4
    ) RETURNING id`,
    [
      tripTitle,
      noteContext,
      JSON.stringify({
        sourceEmailId: emailId,
        createdBy: "pulse",
        travelType: travel.type,
        bookingRef: travel.booking_ref,
        provider: travel.provider,
      }),
      travel.depart_date || null,
    ]
  );

  const tripId = tripResult.rows[0].id;

  // Create itinerary item if we have times
  let itineraryId = null;
  if (travel.depart_date) {
    const itineraryTitle = `${travel.type === "flight" ? "Flight" : travel.type === "train" ? "Train" : "Travel"} ${
      travel.provider ? `- ${travel.provider}` : ""
    }`.trim();

    const itineraryDetails = {
      sourceEmailId: emailId,
      tripId,
      travelType: travel.type,
      bookingRef: travel.booking_ref,
      from: travel.from_location,
      to: travel.to_location,
      departTime: travel.depart_time,
      arriveDate: travel.arrive_date,
      arriveTime: travel.arrive_time,
      createdBy: "pulse",
    };

    const itinResult = await pool.query(
      `INSERT INTO hub_items (
        section, type, title, note, status, tags, details,
        due_date, scheduled_time
      ) VALUES (
        'travel', 'itinerary', $1, $2, 'active',
        ARRAY['pulse', 'from-email'], $3::jsonb, $4, $5
      ) RETURNING id`,
      [
        itineraryTitle,
        noteContext,
        JSON.stringify(itineraryDetails),
        travel.depart_date,
        travel.depart_time,
      ]
    );

    itineraryId = itinResult.rows[0].id;
  }

  await pool.query(
    `UPDATE pulse_emails
     SET linked_trip_ids = array_append(linked_trip_ids, $1)
     WHERE id = $2`,
    [tripId, emailId]
  );

  if (itineraryId) {
    await pool.query(
      `UPDATE pulse_emails
       SET linked_trip_ids = array_append(linked_trip_ids, $1)
       WHERE id = $2`,
      [itineraryId, emailId]
    );
  }

  return {
    tripId,
    itineraryId,
    type: "travel",
    title: tripTitle,
  };
}

/**
 * Add sender as a person to Daybook
 */
export async function addSenderAsPerson(emailId) {
  const emailResult = await pool.query(
    `SELECT id, from_name, from_email, linked_person_ids FROM pulse_emails WHERE id = $1`,
    [emailId]
  );
  if (emailResult.rows.length === 0) throw new Error("Email not found");
  const email = emailResult.rows[0];

  if (!email.from_email) throw new Error("No sender email");

  // Check if person already exists with this email
  const existing = await pool.query(
    `SELECT id FROM hub_items
     WHERE section = 'people'
       AND type = 'person'
       AND (details->>'email') = $1
     LIMIT 1`,
    [email.from_email]
  );

  let personId;
  if (existing.rows.length > 0) {
    personId = existing.rows[0].id;
  } else {
    const personName = email.from_name || email.from_email.split("@")[0];
    const result = await pool.query(
      `INSERT INTO hub_items (
        section, type, title, status, tags, details
      ) VALUES (
        'people', 'person', $1, 'active',
        ARRAY['pulse', 'from-email'], $2::jsonb
      ) RETURNING id`,
      [
        personName,
        JSON.stringify({
          email: email.from_email,
          sourceEmailId: emailId,
          createdBy: "pulse",
        }),
      ]
    );
    personId = result.rows[0].id;
  }

  await pool.query(
    `UPDATE pulse_emails
     SET linked_person_ids = array_append(linked_person_ids, $1)
     WHERE id = $2
       AND NOT ($1 = ANY(linked_person_ids))`,
    [personId, emailId]
  );

  return { personId, name: email.from_name || email.from_email };
}