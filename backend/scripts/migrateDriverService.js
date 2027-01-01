import "../config/env.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pool from "../db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function ensureColumn(connection, table, column, definitionSql) {
    const [cols] = await connection.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [column]);
    if (cols.length === 0) {
        await connection.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definitionSql}`);
        console.log(`Added column ${table}.${column}`);
    }
}

async function ensureIndex(connection, table, indexName, indexSql) {
    const [idxs] = await connection.query(`SHOW INDEX FROM \`${table}\` WHERE Key_name = ?`, [indexName]);
    if (idxs.length === 0) {
        await connection.query(`ALTER TABLE \`${table}\` ADD INDEX \`${indexName}\` ${indexSql}`);
        console.log(`Added index ${table}.${indexName}`);
    }
}

async function migrate() {
    const connection = await pool.getConnection();
    try {
        console.log("Running Migration 013: Optional Driver Service & Assignments...");

        // 1. Create owner_drivers and booking_driver_history tables
        const sqlPath = path.join(__dirname, "../sql/013_driver_service_and_assignments.sql");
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

        // 2. Equipment optional driver columns
        await ensureColumn(connection, "equipment", "driver_service_available", "TINYINT(1) NOT NULL DEFAULT 0");
        await ensureColumn(connection, "equipment", "driver_charge", "DECIMAL(10, 2) NOT NULL DEFAULT 0.00");
        await ensureColumn(connection, "equipment", "driver_charge_type", "ENUM('PER_DAY', 'PER_BOOKING') NOT NULL DEFAULT 'PER_DAY'");
        await ensureColumn(connection, "equipment", "driver_details", "VARCHAR(500) NULL");
        await ensureColumn(connection, "equipment", "driver_count", "INT NOT NULL DEFAULT 1");
        await ensureColumn(connection, "equipment", "driver_available_schedule", "VARCHAR(300) NULL");
        await ensureColumn(connection, "equipment", "driver_unavailable_dates", "TEXT NULL");

        // 3. Bookings driver choice, snapshot & assignment columns
        await ensureColumn(connection, "bookings", "booking_type", "ENUM('EQUIPMENT_ONLY', 'EQUIPMENT_WITH_DRIVER') NOT NULL DEFAULT 'EQUIPMENT_ONLY'");
        await ensureColumn(connection, "bookings", "equipment_rental_amount", "DECIMAL(10, 2) NULL");
        await ensureColumn(connection, "bookings", "driver_charge_amount", "DECIMAL(10, 2) NOT NULL DEFAULT 0.00");
        await ensureColumn(connection, "bookings", "driver_charge_type", "ENUM('PER_DAY', 'PER_BOOKING') NULL");
        await ensureColumn(connection, "bookings", "assigned_driver_id", "INT NULL");
        await ensureColumn(
            connection,
            "bookings",
            "driver_assignment_status",
            "ENUM('NOT_REQUIRED', 'PENDING_ASSIGNMENT', 'ASSIGNED', 'UNAVAILABLE_AFTER_BOOKING', 'CANCELLED') NOT NULL DEFAULT 'NOT_REQUIRED'"
        );
        await ensureColumn(connection, "bookings", "driver_assigned_label", "VARCHAR(120) NULL");
        await ensureColumn(connection, "bookings", "driver_status_notes", "VARCHAR(500) NULL");
        await ensureColumn(connection, "bookings", "driver_updated_at", "DATETIME NULL");

        await ensureIndex(connection, "bookings", "idx_bk_driver_overlap", "(assigned_driver_id, status, start_date, end_date)");
        await ensureIndex(connection, "bookings", "idx_bk_eq_driver_type", "(equipment_id, booking_type, status, start_date, end_date)");

        // 4. Add FK bookings.assigned_driver_id -> owner_drivers.id safely if missing
        const [fkCheck] = await connection.query(
            `SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND CONSTRAINT_NAME = 'fk_bookings_assigned_driver'`
        );
        if (fkCheck.length === 0) {
            await connection.query(
                `ALTER TABLE bookings
                 ADD CONSTRAINT fk_bookings_assigned_driver
                 FOREIGN KEY (assigned_driver_id) REFERENCES owner_drivers(id) ON DELETE SET NULL`
            );
            console.log("Added FK fk_bookings_assigned_driver");
        }

        // Backfill equipment_rental_amount for existing rows where NULL
        await connection.query(
            `UPDATE bookings SET equipment_rental_amount = total_amount WHERE equipment_rental_amount IS NULL`
        );

        const [tCheck] = await connection.query("SHOW TABLES LIKE 'owner_drivers'");
        const [hCheck] = await connection.query("SHOW TABLES LIKE 'booking_driver_history'");
        if (tCheck.length === 0 || hCheck.length === 0) {
            throw new Error("Driver migration tables were not created");
        }

        console.log("Migration 013 completed successfully (driver tables and columns verified).");
    } finally {
        connection.release();
        await pool.end();
    }
}

migrate().catch((err) => {
    console.error("Migration 013 failed:", err);
    process.exit(1);
});
