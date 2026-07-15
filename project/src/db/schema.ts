import {
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export type Attachment = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string; // base64 data URL
  addedAt: string; // ISO
};

export const hubItems = pgTable("hub_items", {
  id: serial("id").primaryKey(),
  section: varchar("section", { length: 40 }).notNull(),
  type: varchar("type", { length: 40 }).notNull().default("entry"),
  title: text("title").notNull(),
  note: text("note"),
  status: varchar("status", { length: 40 }).notNull().default("active"),
  tags: text("tags").array().notNull().default([]),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
  amount: numeric("amount", { precision: 12, scale: 2 }),
  currency: varchar("currency", { length: 8 }).notNull().default("USD"),
  dueDate: date("due_date"),
  isPinned: boolean("is_pinned").notNull().default(false),
  isArchived: boolean("is_archived").notNull().default(false),
  recurrence: varchar("recurrence", { length: 20 }),
  recurrenceInterval: integer("recurrence_interval").default(1),
  lastRolledAt: timestamp("last_rolled_at", { withTimezone: true }),
  attachments: jsonb("attachments").$type<Attachment[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const habitCheckins = pgTable("habit_checkins", {
  id: serial("id").primaryKey(),
  habitId: integer("habit_id")
    .notNull()
    .references(() => hubItems.id, { onDelete: "cascade" }),
  checkedDate: date("checked_date").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const itemRevisions = pgTable("item_revisions", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id")
    .notNull()
    .references(() => hubItems.id, { onDelete: "cascade" }),
  changedFields: jsonb("changed_fields").$type<Record<string, { from: unknown; to: unknown }>>().notNull().default({}),
  action: varchar("action", { length: 20 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});