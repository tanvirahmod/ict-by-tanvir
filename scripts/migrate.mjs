import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to run migrations.");
}

const pool = new pg.Pool({ connectionString: databaseUrl });

try {
  const schema = await readFile(resolve("db/schema.sql"), "utf8");
  await pool.query(schema);
  const { rows } = await pool.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = ANY($1::text[])
    ORDER BY table_name
  `, [["attempts", "batches", "chapters", "questions", "students"]]);

  if (rows.length !== 5) {
    throw new Error("Migration did not create all expected tables.");
  }

  await pool.query("SELECT count(*) FROM questions");
  await pool.query("SELECT count(*) FROM chapters");
  console.log("Database migration complete; all five tables are available.");
} finally {
  await pool.end();
}
