import "../config/env.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pool from "../db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sqlPath = path.join(__dirname, "../sql/005_security_audit_logs.sql");

async function main() {
    const sql = fs.readFileSync(sqlPath, "utf8");
    await pool.query(sql);
    console.log("✅ Verified/created security_audit_logs table in MySQL.");
    await pool.end();
}

main().catch((err) => {
    console.error("Security audit migration failed:", err);
    process.exit(1);
});
