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