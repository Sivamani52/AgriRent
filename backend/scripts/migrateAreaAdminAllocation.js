import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import "../config/env.js";
import pool from "../db.js";
import { allocateNearestAreaAdminForUser } from "../services/areaAdminAllocationService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function columnExists(connection, tableName, columnName) {
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS cnt
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = ?
           AND COLUMN_NAME = ?`,
        [tableName, columnName]
    );
    return Number(rows[0]?.cnt || 0) > 0;
}

async function ensureCoordinateColumns(connection) {
    for (const table of ["farmers", "owners"]) {
        if (!(await columnExists(connection, table, "latitude"))) {
            await connection.query(
                `ALTER TABLE ${table} ADD COLUMN latitude DECIMAL(10, 7) NULL AFTER location_id`
            );
            console.log(`Added ${table}.latitude`);
        }
        if (!(await columnExists(connection, table, "longitude"))) {
            await connection.query(
                `ALTER TABLE ${table} ADD COLUMN longitude DECIMAL(10, 7) NULL AFTER latitude`
            );
            console.log(`Added ${table}.longitude`);
        }
    }
}

export async function runAllocationMigration({ backfill = true } = {}) {
    const sqlPath = path.resolve(__dirname, "../sql/007_area_admin_allocation.sql");
    const rawSql = fs.readFileSync(sqlPath, "utf8");

    const connection = await pool.getConnection();
    try {
        await ensureCoordinateColumns(connection);

        const statements = rawSql
            .split(/;\s*(?:\r?\n|$)/)
            .map((s) => s.trim())
            .filter(Boolean);

        for (const stmt of statements) {
            await connection.query(stmt);
        }
        console.log("Applied SQL statements from 007_area_admin_allocation.sql");
    } finally {
        connection.release();
    }

    if (backfill) {
        const [users] = await pool.query(
            `SELECT u.id, u.role, u.status,
                    COALESCE(f.location_id, o.location_id) AS location_id,
                    COALESCE(f.latitude, o.latitude) AS latitude,
                    COALESCE(f.longitude, o.longitude) AS longitude
             FROM users u
             LEFT JOIN farmers f ON f.user_id = u.id
             LEFT JOIN owners o ON o.user_id = u.id
             LEFT JOIN area_admin_assignments aaa ON aaa.user_id = u.id
             WHERE u.role IN ('FARMER', 'OWNER')
               AND aaa.id IS NULL`
        );

        let allocated = 0;
        for (const u of users) {
            await allocateNearestAreaAdminForUser({
                userId: u.id,
                role: u.role,
                locationId: u.location_id,
                latitude: u.latitude,
                longitude: u.longitude,
                reason: "Initial backfill allocation for existing registered user",
                silentNotification: true
            });
            allocated += 1;
        }
        console.log(`Backfilled Area Admin allocation for ${allocated} existing farmer/owner users.`);
    }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
    runAllocationMigration({ backfill: true })
        .then(async () => {
            await pool.end();
            process.exit(0);
        })
        .catch(async (err) => {
            console.error("Migration 007 failed:", err);
            await pool.end().catch(() => {});
            process.exit(1);
        });
}
