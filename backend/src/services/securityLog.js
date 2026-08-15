import { pool } from "../db/connection.js";

/**
 * Log a security event
 */
export async function logSecurityEvent({
  eventType,
  severity = "info",
  req = null,
  details = {},
}) {
  try {
    const ip = req?.ip || req?.headers?.["x-forwarded-for"] || null;
    const userAgent = req?.headers?.["user-agent"] || null;
    const path = req?.path || null;
    const method = req?.method || null;

    await pool.query(
      `INSERT INTO pulse_security_log (
        event_type, severity, ip_address, user_agent, path, method, details
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        eventType,
        severity,
        ip,
        userAgent ? userAgent.slice(0, 500) : null,
        path,
        method,
        JSON.stringify(details),
      ]
    );

    // Also console.log for critical events
    if (severity === "critical") {
      console.error(`🔴 SECURITY [${eventType}]:`, details);
    } else if (severity === "warn") {
      console.warn(`🟠 SECURITY [${eventType}]:`, details);
    }
  } catch (err) {
    // Don't let security logging break the app
    console.error("Failed to log security event:", err.message);
  }
}

/**
 * Get recent security events
 */
export async function getRecentEvents({ limit = 50, severity = null, eventType = null } = {}) {
  const conditions = [];
  const values = [];
  let idx = 1;

  if (severity) {
    conditions.push(`severity = $${idx++}`);
    values.push(severity);
  }
  if (eventType) {
    conditions.push(`event_type = $${idx++}`);
    values.push(eventType);
  }

  const where = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
  values.push(parseInt(limit, 10));

  const result = await pool.query(
    `SELECT id, event_type, severity, ip_address, user_agent, path, method, details, created_at
     FROM pulse_security_log
     ${where}
     ORDER BY created_at DESC
     LIMIT $${idx}`,
    values
  );

  return result.rows;
}

/**
 * Get security stats for dashboard
 */
export async function getSecurityStats({ hours = 24 } = {}) {
  const result = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE severity = 'critical') as critical,
       COUNT(*) FILTER (WHERE severity = 'warn') as warnings,
       COUNT(*) FILTER (WHERE event_type = 'login_failed') as failed_logins,
       COUNT(*) FILTER (WHERE event_type = 'rate_limited') as rate_limited,
       COUNT(*) as total
     FROM pulse_security_log
     WHERE created_at > NOW() - INTERVAL '${parseInt(hours, 10)} hours'`
  );
  return result.rows[0];
}