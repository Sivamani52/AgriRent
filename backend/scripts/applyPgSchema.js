import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import '../config/env.js'
import pg from 'pg'

const { Pool } = pg
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const connectionString = String(process.env.DATABASE_URL || '').trim()

if (!connectionString) {
  console.error('❌ DATABASE_URL is not configured in backend/.env (or process environment).')
  process.exit(1)
}

const useSsl =
  connectionString.includes('sslmode=require') ||
  String(process.env.NODE_ENV || '').toLowerCase() === 'production' ||
  String(process.env.PG_SSL || '').toLowerCase() === 'true'

const pool = new Pool({
  connectionString,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: 5,
  connectionTimeoutMillis: 15000,
})

async function run() {
  const client = await pool.connect()
  try {
    const ping = await client.query('SELECT version() AS ver, current_database() AS db')
    console.log(`✅ Connected to PostgreSQL database "${ping.rows[0].db}"`)

    const sqlPath = path.resolve(__dirname, '../sql/pg_001_schema.sql')
    const schemaSql = fs.readFileSync(sqlPath, 'utf8')
    await client.query(schemaSql)

    const tblRes = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
       ORDER BY table_name`
    )
    const names = tblRes.rows.map((r) => r.table_name)
    console.log(`✅ Verified ${names.length} PostgreSQL tables in public schema:`)
    console.log('   ' + names.join(', '))
  } finally {
    client.release()
    await pool.end()
  }
}

run().catch((err) => {
  console.error('❌ PostgreSQL schema setup failed:', err.message)
  process.exit(1)
})
