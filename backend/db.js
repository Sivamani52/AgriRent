import "./config/env.js";
import pg from "pg";

const { Pool, types } = pg;

// Parse PostgreSQL int8 (COUNT, SUM, EXTRACT) as JavaScript integer for clean numeric behavior
types.setTypeParser(20, (val) => (val === null ? null : parseInt(val, 10)));

// Neon/PostgreSQL stores TIMESTAMP WITHOUT TIME ZONE in PostgreSQL session timezone (UTC/GMT).
// Override pg's OID 1114 parser so naive timestamps parse as UTC instead of OS local timezone (which shifts IST by +5:30).
types.setTypeParser(1114, (val) => {
  if (val === null) return null;
  const iso = val.includes("T") ? val : val.replace(" ", "T");
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? new Date(iso) : new Date(`${iso}Z`);
});

const connectionString = String(process.env.DATABASE_URL || "").trim();

const useSsl =
  connectionString.includes("sslmode=require") ||
  String(process.env.NODE_ENV || "").toLowerCase() === "production" ||
  String(process.env.PG_SSL || process.env.DB_SSL || "").toLowerCase() === "true";

// Create PostgreSQL connection pool
const pool = new Pool({
  ...(connectionString
    ? { connectionString }
    : {
        host: process.env.PGHOST || "localhost",
        port: Number(process.env.PGPORT) || 5432,
        user: process.env.PGUSER || "postgres",
        password: process.env.PGPASSWORD || "",
        database: process.env.PGDATABASE || "agrirent",
      }),
  max: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 30000,
  ssl: useSsl
    ? {
        rejectUnauthorized:
          String(process.env.PG_SSL_REJECT_UNAUTHORIZED || process.env.DB_SSL_REJECT_UNAUTHORIZED || "false").toLowerCase() === "true",
      }
    : false,
});

// Function to test PostgreSQL connection
export const testConnection = async () => {
  try {
    const client = await pool.connect();
    const res = await client.query("SELECT current_database() AS db");
    client.release();
    console.log(`✅ PostgreSQL connected successfully to database: "${res.rows[0]?.db || "neondb"}"`);
    return true;
  } catch (error) {
    console.warn(`⚠️ PostgreSQL connection error: ${error.message}`);
    console.warn(`💡 Check DATABASE_URL and network access in backend/.env`);
    return false;
  }
};

// Test connection on load
testConnection();

export const db = pool;
export { pool };
export default pool;
