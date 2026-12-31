import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import "../config/env.js";
import pool from "../db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function indexExists(connection, tableName, indexName) {
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS cnt
         FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = ?
           AND INDEX_NAME = ?`,
        [tableName, indexName]
    );
    return Number(rows[0]?.cnt || 0) > 0;
}

async function run() {
    const connection = await pool.getConnection();
    try {
        const sqlPath = path.resolve(__dirname, "../sql/010_equipment_ratings.sql");
        const sql = fs.readFileSync(sqlPath, "utf8");
        await connection.query(sql);
        console.log("Ensured table equipment_ratings exists");

        // Performance indexes (safe idempotent creation)
        const indexesToEnsure = [
            ["bookings", "idx_bookings_status_created", "CREATE INDEX idx_bookings_status_created ON bookings (status, created_at)"],
            ["equipment", "idx_equipment_search", "CREATE INDEX idx_equipment_search ON equipment (status, verification_status, category_id, location_id)"]
        ];
        for (const [table, idxName, ddl] of indexesToEnsure) {
            if (!(await indexExists(connection, table, idxName))) {
                await connection.query(ddl);
                console.log(`Added index ${idxName} on ${table}`);
            }
        }

        console.log("Migration 010 completed successfully.");
    } finally {
        connection.release();
        await pool.end();
    }
}

run().catch((err) => {
    console.error("Migration 010 failed:", err);
    process.exit(1);
});
