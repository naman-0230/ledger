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


  -- ============================================
-- FINANCE — Round 1 additions
-- ============================================

CREATE TABLE IF NOT EXISTS finance_categories (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(60) NOT NULL,
  color       VARCHAR(20) NOT NULL DEFAULT 'slate',
  icon        VARCHAR(40),
  is_income   BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS finance_accounts (
  id                SERIAL PRIMARY KEY,
  name              VARCHAR(60) NOT NULL,
  type              VARCHAR(20) NOT NULL DEFAULT 'cash', -- cash/checking/savings/credit/investment/other
  color             VARCHAR(20) NOT NULL DEFAULT 'slate',
  icon              VARCHAR(40),
  currency          VARCHAR(8) NOT NULL DEFAULT 'INR',
  opening_balance   NUMERIC(14, 2) NOT NULL DEFAULT 0,
  sort_order        INTEGER NOT NULL DEFAULT 0,
  is_archived       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Extend hub_items with finance-specific columns
ALTER TABLE hub_items
  ADD COLUMN IF NOT EXISTS account_id INTEGER REFERENCES finance_accounts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS category_id INTEGER REFERENCES finance_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_refund BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_hub_items_account_id ON hub_items(account_id);
CREATE INDEX IF NOT EXISTS idx_hub_items_category_id ON hub_items(category_id);
CREATE INDEX IF NOT EXISTS idx_hub_items_is_refund ON hub_items(is_refund);
CREATE INDEX IF NOT EXISTS idx_finance_categories_sort ON finance_categories(sort_order);
CREATE INDEX IF NOT EXISTS idx_finance_accounts_sort ON finance_accounts(sort_order);

-- Auto-update triggers for new tables
DROP TRIGGER IF EXISTS trg_finance_categories_updated_at ON finance_categories;
CREATE TRIGGER trg_finance_categories_updated_at
BEFORE UPDATE ON finance_categories
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_finance_accounts_updated_at ON finance_accounts;
CREATE TRIGGER trg_finance_accounts_updated_at
BEFORE UPDATE ON finance_accounts
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- Seed default categories (10 expense + 4 income)
INSERT INTO finance_categories (name, color, icon, is_income, sort_order) VALUES
  ('Groceries',     'emerald', 'ShoppingCart',  FALSE, 1),
  ('Restaurants',   'orange',  'UtensilsCrossed', FALSE, 2),
  ('Transport',     'blue',    'Car',           FALSE, 3),
  ('Housing',       'indigo',  'Home',          FALSE, 4),
  ('Utilities',     'cyan',    'Zap',           FALSE, 5),
  ('Health',        'rose',    'HeartPulse',    FALSE, 6),
  ('Shopping',      'pink',    'ShoppingBag',   FALSE, 7),
  ('Entertainment', 'violet',  'Film',          FALSE, 8),
  ('Travel',        'sky',     'Plane',         FALSE, 9),
  ('Gifts',         'purple',  'Gift',          FALSE, 10),
  ('Personal',      'amber',   'User',          FALSE, 11),
  ('Other',         'slate',   'MoreHorizontal', FALSE, 12),
  ('Salary',        'emerald', 'Briefcase',     TRUE,  13),
  ('Freelance',     'blue',    'Laptop',        TRUE,  14),
  ('Refund',        'lime',    'RotateCcw',     TRUE,  15),
  ('Other Income',  'teal',    'PlusCircle',    TRUE,  16)
ON CONFLICT DO NOTHING;


-- ============================================
-- FINANCE BUDGETS — Round 7
-- ============================================

CREATE TABLE IF NOT EXISTS finance_budgets (
  id            SERIAL PRIMARY KEY,
  category_id   INTEGER NOT NULL REFERENCES finance_categories(id) ON DELETE CASCADE,
  amount        NUMERIC(14, 2) NOT NULL,
  currency      VARCHAR(8) NOT NULL DEFAULT 'INR',
  period        VARCHAR(10) NOT NULL DEFAULT 'monthly',  -- monthly / yearly
  rollover      BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_budgets_category ON finance_budgets(category_id);
CREATE INDEX IF NOT EXISTS idx_finance_budgets_archived ON finance_budgets(is_archived);

DROP TRIGGER IF EXISTS trg_finance_budgets_updated_at ON finance_budgets;
CREATE TRIGGER trg_finance_budgets_updated_at
BEFORE UPDATE ON finance_budgets
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- ============================================
-- FINANCE GOALS — Round 8
-- ============================================

CREATE TABLE IF NOT EXISTS finance_goals (
  id              SERIAL PRIMARY KEY,
  title           VARCHAR(240) NOT NULL,
  target_amount   NUMERIC(14, 2) NOT NULL,
  currency        VARCHAR(8) NOT NULL DEFAULT 'INR',
  deadline        DATE,
  account_id      INTEGER REFERENCES finance_accounts(id) ON DELETE SET NULL,
  current_amount  NUMERIC(14, 2) NOT NULL DEFAULT 0,
  note            TEXT,
  status          VARCHAR(20) NOT NULL DEFAULT 'active', -- active / achieved / paused / dropped
  milestones      JSONB NOT NULL DEFAULT '[]'::jsonb,
  progress_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_archived     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_goals_status ON finance_goals(status);
CREATE INDEX IF NOT EXISTS idx_finance_goals_account ON finance_goals(account_id);

DROP TRIGGER IF EXISTS trg_finance_goals_updated_at ON finance_goals;
CREATE TRIGGER trg_finance_goals_updated_at
BEFORE UPDATE ON finance_goals
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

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