// server/db.js
import pg from "pg";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load server/.env no matter which folder the server is started from.
dotenv.config({ path: path.join(__dirname, ".env") });

if (!process.env.DATABASE_URL) {
  console.error("CRITICAL: DATABASE_URL is not set. Copy server/.env.example to server/.env.");
  process.exit(1);
}

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : false,
  // Hosted Postgres (Neon) closes connections that sit unused, and sleeps when nobody uses it.
  // Close our own unused connections first, keep open ones alive, and give a waking database time to answer.
  idleTimeoutMillis: 30 * 1000,
  keepAlive: true,
  connectionTimeoutMillis: 15 * 1000,
  max: 10,
});

// A connection the database closed while it sat unused. pg has already removed it from the pool and
// the next request simply opens a new one, so log it and carry on. (This used to stop the whole
// server, which is what Render's "Exited with status 1" emails were about.)
pool.on("error", (err) => {
  console.warn(`Database connection dropped while unused (${err.code || err.message}); a new one will be opened when needed.`);
});

export default pool;
