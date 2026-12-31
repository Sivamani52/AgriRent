import "../config/env.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pool from "../db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function migrate() {
    const connection = await pool.getConnection();
    try {
        console.log("Running Migration 012: Area Admin Applications & Status Enum...");

        // 1. Safely extend users.status ENUM to include PENDING_APPROVAL and REJECTED
        const [colRows] = await connection.query("SHOW COLUMNS FROM users LIKE 'status'");
        const currentType = String(colRows[0]?.Type || "");
        if (!currentType.includes("PENDING_APPROVAL") || !currentType.includes("REJECTED")) {
            await connection.query(
                `ALTER TABLE users
                 MODIFY COLUMN status ENUM('ACTIVE','INACTIVE','PENDING','PENDING_APPROVAL','REJECTED','SUSPENDED','BLOCKED')
                 DEFAULT 'PENDING'`
            );
            console.log("Updated users.status ENUM with PENDING_APPROVAL and REJECTED");
        } else {
            console.log("users.status ENUM already includes PENDING_APPROVAL and REJECTED");
        }

        // 2. Create area_admin_applications table cleanly (strip SQL comment lines before splitting statements)
        const sqlPath = path.join(__dirname, "../sql/012_area_admin_applications.sql");
        const rawSql = fs.readFileSync(sqlPath, "utf8");
        const cleanedSql = rawSql
            .split(/\r?\n/)
            .filter((line) => !line.trim().startsWith("--"))
            .join("\n");
        const statements = cleanedSql
            .split(";")
            .map((s) => s.trim())
            .filter(Boolean);

        for (const stmt of statements) {
            await connection.query(stmt);
        }

        const [tblCheck] = await connection.query("SHOW TABLES LIKE 'area_admin_applications'");
        if (tblCheck.length === 0) {
            throw new Error("area_admin_applications table was not created!");
        }

        console.log("Migration 012 completed successfully (table verified).");
    } finally {
        connection.release();
        await pool.end();
    }
}

migrate().catch((err) => {
    console.error("Migration 012 failed:", err);
    process.exit(1);
});
