-- ============================================
-- Daybook Schema
-- Converted from Drizzle to plain SQL
-- ============================================

-- Hub items — the core entity of the app
CREATE TABLE IF NOT EXISTS hub_items (
  id                    SERIAL PRIMARY KEY,
  section               VARCHAR(40) NOT NULL,
  type                  VARCHAR(40) NOT NULL DEFAULT 'entry',
  title                 TEXT NOT NULL,
  note                  TEXT,
  status                VARCHAR(40) NOT NULL DEFAULT 'active',
  tags                  TEXT[] NOT NULL DEFAULT '{}',
  details               JSONB NOT NULL DEFAULT '{}'::jsonb,
  amount                NUMERIC(12, 2),
  currency              VARCHAR(8) NOT NULL DEFAULT 'USD',
  due_date              DATE,
  is_pinned             BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived           BOOLEAN NOT NULL DEFAULT FALSE,
  recurrence            VARCHAR(20),
  recurrence_interval   INTEGER DEFAULT 1,
  last_rolled_at        TIMESTAMPTZ,
  attachments           JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Habit check-ins
CREATE TABLE IF NOT EXISTS habit_checkins (
  id            SERIAL PRIMARY KEY,
  habit_id      INTEGER NOT NULL REFERENCES hub_items(id) ON DELETE CASCADE,
  checked_date  DATE NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Item revisions (history log)
CREATE TABLE IF NOT EXISTS item_revisions (
  id              SERIAL PRIMARY KEY,
  item_id         INTEGER NOT NULL REFERENCES hub_items(id) ON DELETE CASCADE,
  changed_fields  JSONB NOT NULL DEFAULT '{}'::jsonb,
  action          VARCHAR(20) NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helpful indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_hub_items_section        ON hub_items(section);
CREATE INDEX IF NOT EXISTS idx_hub_items_type           ON hub_items(type);
CREATE INDEX IF NOT EXISTS idx_hub_items_is_archived    ON hub_items(is_archived);
CREATE INDEX IF NOT EXISTS idx_hub_items_is_pinned      ON hub_items(is_pinned);
CREATE INDEX IF NOT EXISTS idx_hub_items_due_date       ON hub_items(due_date);
CREATE INDEX IF NOT EXISTS idx_hub_items_created_at     ON hub_items(created_at);
CREATE INDEX IF NOT EXISTS idx_hub_items_tags           ON hub_items USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_habit_checkins_habit_id  ON habit_checkins(habit_id);
CREATE INDEX IF NOT EXISTS idx_habit_checkins_date      ON habit_checkins(checked_date);
CREATE INDEX IF NOT EXISTS idx_item_revisions_item_id   ON item_revisions(item_id);

-- Auto-update updated_at on any row change
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_hub_items_updated_at ON hub_items;
CREATE TRIGGER trg_hub_items_updated_at
BEFORE UPDATE ON hub_items
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();