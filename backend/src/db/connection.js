import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool, types } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required in .env");
}

// ─── Tell pg to return DATE columns as plain strings, not Date objects.
// Postgres OID 1082 = DATE. This avoids timezone shenanigans.
types.setTypeParser(1082, (val) => val);

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

export async function query(text, params) {
  const result = await pool.query(text, params);
  return result;
}

pool.on("error", (err) => {
  console.error("Unexpected error on idle Postgres client", err);
});