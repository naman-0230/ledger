import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required in .env.local");
}

const globalForDb = globalThis as typeof globalThis & {
  __daybookPool?: Pool;
};

export const pool =
  globalForDb.__daybookPool ??
  new Pool({
    connectionString: databaseUrl,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__daybookPool = pool;
}

export const db = drizzle(pool);