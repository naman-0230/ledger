import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required in .env");
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, // Supabase requires SSL
});

// Small helper — makes queries cleaner in route files
export async function query(text, params) {
  const result = await pool.query(text, params);
  return result;
}

// Test the connection on startup
pool.on("error", (err) => {
  console.error("Unexpected error on idle Postgres client", err);
});