import "../config/env.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pool from "../db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sqlFile = path.resolve(__dirname, "../sql/004_notifications.sql");

async function run() {
    const sql = fs.readFileSync(sqlFile, "utf8");
    await pool.query(sql);
    console.log("✅ Verified/created notifications table in MySQL.");
    await pool.end();
}

run().catch((err) => {
    console.error("Failed migrating notifications table:", err.message || err);
    process.exit(1);
});
