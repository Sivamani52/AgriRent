import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import "../config/env.js";
import pool from "../db.js";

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

async function ensureUserGeoColumns(connection) {
    const cols = [
        ["geo_state", "VARCHAR(100) NULL"],
        ["geo_district", "VARCHAR(100) NULL"],
        ["geo_mandal", "VARCHAR(100) NULL"],
        ["geo_village", "VARCHAR(100) NULL"],
        ["geo_pin_code", "VARCHAR(10) NULL"],
        ["geo_latitude", "DECIMAL(10, 7) NULL"],
        ["geo_longitude", "DECIMAL(10, 7) NULL"],
        ["geo_location_source", "ENUM('GPS', 'MANUAL') NOT NULL DEFAULT 'MANUAL'"]
    ];

    for (const [colName, colDef] of cols) {
        if (!(await columnExists(connection, "users", colName))) {
            await connection.query(`ALTER TABLE users ADD COLUMN ${colName} ${colDef}`);
            console.log(`Added users.${colName}`);
        }
    }
}

async function ensureAssistanceLocationHelpEnum(connection) {
    const [rows] = await connection.query(
        `SELECT COLUMN_TYPE
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = 'assistance_requests'
           AND COLUMN_NAME = 'category'`
    );
    const colType = String(rows[0]?.COLUMN_TYPE || "");
    if (colType && !colType.includes("LOCATION_HELP")) {
        await connection.query(
            `ALTER TABLE assistance_requests
             MODIFY COLUMN category ENUM(
                'REGISTRATION_HELP',
                'EQUIPMENT_HELP',
                'BOOKING_ASSISTANCE',
                'PAYMENT_ASSISTANCE',
                'LOCATION_HELP',
                'COMPLAINT',
                'OTHER'
             ) COLLATE utf8mb4_unicode_ci NOT NULL`
        );
        console.log("Added LOCATION_HELP to assistance_requests.category ENUM");
    }
}

export async function runPlatformUxMigration() {
    const sqlPath = path.resolve(__dirname, "../sql/008_platform_ux_completeness.sql");
    const rawSql = fs.readFileSync(sqlPath, "utf8");

    const connection = await pool.getConnection();
    try {
        await ensureUserGeoColumns(connection);
        await ensureAssistanceLocationHelpEnum(connection);

        const cleanedSql = rawSql
            .split(/\r?\n/)
            .filter((line) => !line.trim().startsWith("--"))
            .join("\n");

        const statements = cleanedSql
            .split(/;\s*(?:\r?\n|$)/)
            .map((s) => s.trim())
            .filter(Boolean);

        for (const stmt of statements) {
            await connection.query(stmt);
        }
        console.log("Applied 008_platform_ux_completeness.sql successfully.");
    } finally {
        connection.release();
    }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
    runPlatformUxMigration()
        .then(async () => {
            await pool.end();
            process.exit(0);
        })
        .catch(async (err) => {
            console.error("Migration 008 failed:", err);
            await pool.end().catch(() => {});
            process.exit(1);
        });
}
