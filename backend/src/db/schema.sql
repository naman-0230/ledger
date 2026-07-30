-- ============================================
-- Daybook Schema v2 — Plan Overhaul
-- ============================================

-- DROP everything and recreate cleanly
DROP TABLE IF EXISTS item_revisions CASCADE;
DROP TABLE IF EXISTS habit_checkins CASCADE;
DROP TABLE IF EXISTS task_templates CASCADE;
DROP TABLE IF EXISTS hub_items CASCADE;
DROP TABLE IF EXISTS areas CASCADE;
DROP FUNCTION IF EXISTS set_updated_at CASCADE;

-- ============================================
-- AREAS — Life areas (Health, Career, etc.)
-- ============================================

CREATE TABLE areas (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(60) NOT NULL,
  color       VARCHAR(20) NOT NULL DEFAULT 'slate',  -- tone name (blue, rose, etc.)
  icon        VARCHAR(40),                            -- lucide icon name (optional)
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- HUB ITEMS — extended for Plan v2
-- ============================================

CREATE TABLE hub_items (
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
  -- NEW: Life Areas
  area_id               INTEGER REFERENCES areas(id) ON DELETE SET NULL,
  -- NEW: link task/habit to a parent goal
  parent_goal_id        INTEGER REFERENCES hub_items(id) ON DELETE SET NULL,
  -- NEW: waiting-for tasks
  waiting_for           TEXT,
  -- NEW: light time hint on tasks
  scheduled_time        VARCHAR(10),   -- "HH:MM" 24h format
  -- Timestamps
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- HABIT CHECKINS — extended with per-checkin details
-- ============================================

CREATE TABLE habit_checkins (
  id            SERIAL PRIMARY KEY,
  habit_id      INTEGER NOT NULL REFERENCES hub_items(id) ON DELETE CASCADE,
  checked_date  DATE NOT NULL,
  -- NEW: per-checkin note + optional unit count
  details       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (habit_id, checked_date)  -- prevent duplicates
);

-- ============================================
-- ITEM REVISIONS
-- ============================================

CREATE TABLE item_revisions (
  id              SERIAL PRIMARY KEY,
  item_id         INTEGER NOT NULL REFERENCES hub_items(id) ON DELETE CASCADE,
  changed_fields  JSONB NOT NULL DEFAULT '{}'::jsonb,
  action          VARCHAR(20) NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- TASK TEMPLATES — Round 4 will use these
-- ============================================

CREATE TABLE task_templates (
  id           SERIAL PRIMARY KEY,
  name         VARCHAR(80) NOT NULL,
  description  TEXT,
  -- Tasks as JSON: [{ title, note?, priority?, timeOfDay?, ... }]
  tasks        JSONB NOT NULL DEFAULT '[]'::jsonb,
  area_id      INTEGER REFERENCES areas(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX idx_hub_items_section        ON hub_items(section);
CREATE INDEX idx_hub_items_type           ON hub_items(type);
CREATE INDEX idx_hub_items_is_archived    ON hub_items(is_archived);
CREATE INDEX idx_hub_items_is_pinned      ON hub_items(is_pinned);
CREATE INDEX idx_hub_items_due_date       ON hub_items(due_date);
CREATE INDEX idx_hub_items_created_at     ON hub_items(created_at);
CREATE INDEX idx_hub_items_tags           ON hub_items USING GIN(tags);
CREATE INDEX idx_hub_items_area_id        ON hub_items(area_id);
CREATE INDEX idx_hub_items_parent_goal    ON hub_items(parent_goal_id);
CREATE INDEX idx_hub_items_status         ON hub_items(status);

CREATE INDEX idx_habit_checkins_habit_id  ON habit_checkins(habit_id);
CREATE INDEX idx_habit_checkins_date      ON habit_checkins(checked_date);

CREATE INDEX idx_item_revisions_item_id   ON item_revisions(item_id);

CREATE INDEX idx_areas_sort               ON areas(sort_order);
CREATE INDEX idx_areas_archived           ON areas(is_archived);

-- ============================================
-- AUTO-UPDATE updated_at TRIGGER
-- ============================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_hub_items_updated_at
BEFORE UPDATE ON hub_items
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_areas_updated_at
BEFORE UPDATE ON areas
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_task_templates_updated_at
BEFORE UPDATE ON task_templates
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- ============================================
-- SEED DEFAULT AREAS
-- ============================================

INSERT INTO areas (name, color, icon, sort_order) VALUES
  ('Health',    'emerald', 'HeartPulse',  1),
  ('Career',    'blue',    'Briefcase',   2),
  ('Family',    'rose',    'Users',       3),
  ('Money',     'amber',   'Wallet',      4),
  ('Learning',  'violet',  'BookOpen',    5),
  ('Personal',  'purple',  'Sparkles',    6),
  ('Home',      'lime',    'Home',        7);