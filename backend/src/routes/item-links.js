import express from "express";
import { pool } from "../db/connection.js";
import { parseId } from "../utils/validation.js";

const router = express.Router();

// ─── Row mapper ──────────────────────────

function mapLink(row) {
  return {
    id: row.id,
    fromItemId: row.from_item_id,
    toItemId: row.to_item_id,
    linkType: row.link_type,
    note: row.note,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

// Enriched link — includes the other item's title/section/type so the frontend
// doesn't need a second fetch to render a link
function mapEnrichedLink(row, currentItemId) {
  const isOutgoing = row.from_item_id === currentItemId;
  return {
    id: row.id,
    linkType: row.link_type,
    note: row.note,
    direction: isOutgoing ? "outgoing" : "incoming",
    // The "other" item at the far end of the link
    otherItem: {
      id: isOutgoing ? row.to_item_id : row.from_item_id,
      title: row.other_title,
      section: row.other_section,
      type: row.other_type,
      isArchived: row.other_archived,
    },
    createdAt: new Date(row.created_at).toISOString(),
  };
}

// ─── Validation ──────────────────────────

const VALID_LINK_TYPES = [
  "related",
  "prerequisite",
  "supports-goal",
  "reference",
  "inspired-by",
  "part-of",
];

function cleanLinkType(value) {
  if (typeof value !== "string") return "related";
  return VALID_LINK_TYPES.includes(value) ? value : "related";
}

// ═══════════════════════════════════════════════════════
//  ROUTES
// ═══════════════════════════════════════════════════════

// ─── LIST links for a given item ──────────────────────────
// GET /item-links?itemId=42
// Returns all links where this item is either from OR to.

router.get("/", async (req, res) => {
  const itemId = parseId(req.query.itemId);
  if (!itemId) {
    return res.status(400).json({ error: "itemId required." });
  }

  try {
    const { rows } = await pool.query(
      `SELECT
         l.*,
         CASE WHEN l.from_item_id = $1
              THEN to_item.title
              ELSE from_item.title
         END AS other_title,
         CASE WHEN l.from_item_id = $1
              THEN to_item.section
              ELSE from_item.section
         END AS other_section,
         CASE WHEN l.from_item_id = $1
              THEN to_item.type
              ELSE from_item.type
         END AS other_type,
         CASE WHEN l.from_item_id = $1
              THEN to_item.is_archived
              ELSE from_item.is_archived
         END AS other_archived
       FROM item_links l
       LEFT JOIN hub_items from_item ON l.from_item_id = from_item.id
       LEFT JOIN hub_items to_item   ON l.to_item_id = to_item.id
       WHERE l.from_item_id = $1 OR l.to_item_id = $1
       ORDER BY l.created_at DESC`,
      [itemId],
    );

    const links = rows.map((r) => mapEnrichedLink(r, itemId));
    res.json({ links });
  } catch (err) {
    console.error("List links failed:", err);
    res.status(500).json({ error: "Could not load links." });
  }
});

// ─── CREATE link ──────────────────────────
// POST /item-links
// Body: { fromItemId, toItemId, linkType?, note? }

router.post("/", async (req, res) => {
  try {
    const fromItemId = parseId(req.body?.fromItemId);
    const toItemId = parseId(req.body?.toItemId);

    if (!fromItemId || !toItemId) {
      return res.status(400).json({ error: "fromItemId and toItemId required." });
    }
    if (fromItemId === toItemId) {
      return res.status(400).json({ error: "Cannot link an item to itself." });
    }

    const linkType = cleanLinkType(req.body?.linkType);
    const note =
      typeof req.body?.note === "string"
        ? req.body.note.trim().slice(0, 500) || null
        : null;

    // Verify both items exist
    const checkResult = await pool.query(
      `SELECT COUNT(*)::int AS n FROM hub_items WHERE id = ANY($1::int[])`,
      [[fromItemId, toItemId]],
    );
    if (checkResult.rows[0].n !== 2) {
      return res.status(404).json({ error: "One or both items not found." });
    }

    // Upsert — if the link already exists (same from/to/type), just return it
    const { rows } = await pool.query(
      `INSERT INTO item_links (from_item_id, to_item_id, link_type, note)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (from_item_id, to_item_id, link_type)
       DO UPDATE SET note = EXCLUDED.note
       RETURNING *`,
      [fromItemId, toItemId, linkType, note],
    );

    res.status(201).json({ link: mapLink(rows[0]) });
  } catch (err) {
    console.error("Create link failed:", err);
    res.status(400).json({ error: "Could not create link." });
  }
});

// ─── BULK SYNC — replace all outgoing links of a given type ──────────
// PUT /item-links/sync
// Body: { fromItemId, linkType, toItemIds: [1,2,3] }
// Removes any outgoing links of this type not in toItemIds; adds any missing.
// Useful when picker submits a full new selection.

router.put("/sync", async (req, res) => {
  try {
    const fromItemId = parseId(req.body?.fromItemId);
    const linkType = cleanLinkType(req.body?.linkType);
    const rawIds = Array.isArray(req.body?.toItemIds) ? req.body.toItemIds : [];
    const toItemIds = rawIds
      .map((v) => Number(v))
      .filter((n) => Number.isSafeInteger(n) && n > 0 && n !== fromItemId);

    if (!fromItemId) {
      return res.status(400).json({ error: "fromItemId required." });
    }

    // Fetch current outgoing links of this type
    const { rows: current } = await pool.query(
      `SELECT to_item_id FROM item_links
       WHERE from_item_id = $1 AND link_type = $2`,
      [fromItemId, linkType],
    );
    const currentIds = new Set(current.map((r) => r.to_item_id));
    const targetIds = new Set(toItemIds);

    const toAdd = [...targetIds].filter((id) => !currentIds.has(id));
    const toRemove = [...currentIds].filter((id) => !targetIds.has(id));

    // Remove stale links
    if (toRemove.length > 0) {
      await pool.query(
        `DELETE FROM item_links
         WHERE from_item_id = $1 AND link_type = $2 AND to_item_id = ANY($3::int[])`,
        [fromItemId, linkType, toRemove],
      );
    }

    // Add new links
    for (const toId of toAdd) {
      await pool.query(
        `INSERT INTO item_links (from_item_id, to_item_id, link_type)
         VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING`,
        [fromItemId, toId, linkType],
      );
    }

    res.json({ ok: true, added: toAdd.length, removed: toRemove.length });
  } catch (err) {
    console.error("Sync links failed:", err);
    res.status(400).json({ error: "Could not sync links." });
  }
});

// ─── DELETE link ──────────────────────────
// DELETE /item-links/:id

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid link id." });

  try {
    const result = await pool.query(
      "DELETE FROM item_links WHERE id = $1 RETURNING id",
      [id],
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Link not found." });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete link failed:", err);
    res.status(500).json({ error: "Could not delete link." });
  }
});

export default router;