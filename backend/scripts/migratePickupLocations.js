import "../config/env.js";
import pool from "../db.js";

const EQUIPMENT_COLUMNS = [
    ["pickup_address", "VARCHAR(300) NULL AFTER location_id"],
    ["pickup_village", "VARCHAR(100) NULL AFTER pickup_address"],
    ["pickup_mandal", "VARCHAR(100) NULL AFTER pickup_village"],
    ["pickup_district", "VARCHAR(100) NULL AFTER pickup_mandal"],
    ["pickup_pin_code", "VARCHAR(10) NULL AFTER pickup_district"],
    ["pickup_latitude", "DECIMAL(10, 7) NULL AFTER pickup_pin_code"],
    ["pickup_longitude", "DECIMAL(10, 7) NULL AFTER pickup_latitude"],
    ["pickup_location_source", "ENUM('GPS', 'MANUAL') NULL DEFAULT 'MANUAL' AFTER pickup_longitude"]
];

const BOOKING_COLUMNS = [
    ["pickup_address", "VARCHAR(300) NULL AFTER cancellation_reason"],
    ["pickup_village", "VARCHAR(100) NULL AFTER pickup_address"],
    ["pickup_mandal", "VARCHAR(100) NULL AFTER pickup_village"],
    ["pickup_district", "VARCHAR(100) NULL AFTER pickup_mandal"],
    ["pickup_pin_code", "VARCHAR(10) NULL AFTER pickup_district"],
    ["pickup_latitude", "DECIMAL(10, 7) NULL AFTER pickup_pin_code"],
    ["pickup_longitude", "DECIMAL(10, 7) NULL AFTER pickup_latitude"],
    ["pickup_change_pending", "TINYINT(1) NOT NULL DEFAULT 0 AFTER pickup_longitude"],
    ["pending_pickup_address", "VARCHAR(300) NULL AFTER pickup_change_pending"],
    ["pending_pickup_village", "VARCHAR(100) NULL AFTER pending_pickup_address"],
    ["pending_pickup_mandal", "VARCHAR(100) NULL AFTER pending_pickup_village"],
    ["pending_pickup_district", "VARCHAR(100) NULL AFTER pending_pickup_mandal"],
    ["pending_pickup_pin_code", "VARCHAR(10) NULL AFTER pending_pickup_district"],
    ["pending_pickup_latitude", "DECIMAL(10, 7) NULL AFTER pending_pickup_pin_code"],
    ["pending_pickup_longitude", "DECIMAL(10, 7) NULL AFTER pending_pickup_latitude"],
    ["pickup_confirmed_at", "DATETIME NULL AFTER pending_pickup_longitude"]
];

async function ensureColumns(tableName, columns) {
    const [existingRows] = await pool.query(
        `SELECT COLUMN_NAME
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
        [tableName]
    );
    const existing = new Set(existingRows.map((r) => r.COLUMN_NAME));
    for (const [colName, colDef] of columns) {
        if (!existing.has(colName)) {
            await pool.query(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${colName}\` ${colDef}`);
        }
    }
}

async function main() {
    await ensureColumns("equipment", EQUIPMENT_COLUMNS);
    await ensureColumns("bookings", BOOKING_COLUMNS);

    // Backfill existing equipment pickup metadata safely from assigned regional locations
    await pool.query(`
        UPDATE equipment e
        JOIN locations l ON e.location_id = l.id
        SET
            e.pickup_village = COALESCE(e.pickup_village, l.village),
            e.pickup_mandal = COALESCE(e.pickup_mandal, l.mandal),
            e.pickup_district = COALESCE(e.pickup_district, l.district),
            e.pickup_pin_code = COALESCE(e.pickup_pin_code, l.pin_code),
            e.pickup_latitude = COALESCE(e.pickup_latitude, l.latitude),
            e.pickup_longitude = COALESCE(e.pickup_longitude, l.longitude),
            e.pickup_address = COALESCE(
                e.pickup_address,
                CONCAT(COALESCE(l.village, ''), ', ', COALESCE(l.mandal, ''), ' Equipment Yard, ', COALESCE(l.district, ''))
            )
        WHERE e.pickup_address IS NULL OR e.pickup_district IS NULL
    `);

    console.log("✅ Migrated equipment & bookings pickup_location columns cleanly.");
    await pool.end();
}

main().catch((err) => {
    console.error("Pickup location migration failed:", err);
    process.exit(1);
});
