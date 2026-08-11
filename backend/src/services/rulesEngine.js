import { pool } from "../db/connection.js";

/**
 * Check email against all active rules
 * Returns { matched: true|false, rule: {...}, actions: {...} }
 */
export async function applyRules({ fromEmail, subject, labels = [] }) {
  if (!fromEmail) return { matched: false };

  const rules = await pool.query(
    `SELECT * FROM pulse_sender_rules WHERE is_active = TRUE ORDER BY id ASC`
  );

  for (const rule of rules.rows) {
    const pattern = rule.match_pattern.toLowerCase();
    const email = fromEmail.toLowerCase();

    let isMatch = false;
    if (rule.match_type === "exact") {
      isMatch = email === pattern;
    } else if (rule.match_type === "domain") {
      const emailDomain = email.split("@")[1] || "";
      isMatch = emailDomain === pattern || emailDomain.endsWith("." + pattern);
    } else if (rule.match_type === "contains") {
      isMatch = email.includes(pattern);
    }

    if (isMatch) {
      // Bump hit counter
      await pool.query(
        `UPDATE pulse_sender_rules
         SET hit_count = hit_count + 1, last_hit_at = NOW()
         WHERE id = $1`,
        [rule.id]
      );

      return {
        matched: true,
        rule,
        actions: {
          set_priority: rule.set_priority,
          set_category: rule.set_category,
          skip_ai: rule.skip_ai,
          auto_archive: rule.auto_archive,
          add_tags: rule.add_tags || [],
        },
      };
    }
  }

  return { matched: false };
}