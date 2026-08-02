-- ============================================
-- ITEM LINKS — Cross-item relationships
-- ============================================
-- Bidirectional links between any two hub_items.
-- Enables: Skill ↔ Media ↔ Goal ↔ Knowledge etc.
-- Link types are semantic hints, not enforced constraints.

CREATE TABLE IF NOT EXISTS item_links (
  id            SERIAL PRIMARY KEY,
  from_item_id  INTEGER NOT NULL REFERENCES hub_items(id) ON DELETE CASCADE,
  to_item_id    INTEGER NOT NULL REFERENCES hub_items(id) ON DELETE CASCADE,
  link_type     VARCHAR(30) NOT NULL DEFAULT 'related',
  note          TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Prevent duplicate links of the same type between the same pair
  UNIQUE (from_item_id, to_item_id, link_type),
  -- Prevent self-links
  CHECK (from_item_id <> to_item_id)
);

CREATE INDEX IF NOT EXISTS idx_item_links_from    ON item_links(from_item_id);
CREATE INDEX IF NOT EXISTS idx_item_links_to      ON item_links(to_item_id);
CREATE INDEX IF NOT EXISTS idx_item_links_type    ON item_links(link_type);

-- Common link types (documented, not enforced):
--   'related'         — generic
--   'prerequisite'    — this must come before that
--   'supports-goal'   — this feeds into a goal
--   'reference'       — knowledge references a media item
--   'inspired-by'     — one skill inspired another
--   'part-of'         — this is a sub-item of that