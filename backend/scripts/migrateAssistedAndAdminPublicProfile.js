import "../config/env.js";
import pool from "../db.js";

async function columnExists(connection, tableName, columnName) {
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS cnt
         FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [tableName, columnName]
    );
    return rows[0].cnt > 0;
}

async function indexExists(connection, tableName, indexName) {
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS cnt
         FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
        [tableName, indexName]
    );
    return rows[0].cnt > 0;
}

async function addColumnIfMissing(connection, tableName, columnName, definitionSql) {
    const exists = await columnExists(connection, tableName, columnName);
    if (!exists) {
        await connection.query(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definitionSql}`);
        console.log(`Added ${tableName}.${columnName}`);
    }
}

async function migrate() {
    const connection = await pool.getConnection();
    try {
        console.log("Running Migration 011: Assisted Booking & Area Admin Public Profile...");

        // 1. bookings columns for Assisted Booking tracking & instructions
        await addColumnIfMissing(
            connection,
            "bookings",
            "booking_source",
            "ENUM('SELF', 'AREA_ADMIN_ASSISTED') NOT NULL DEFAULT 'SELF' AFTER assisted_by_user_id"
        );
        await addColumnIfMissing(
            connection,
            "bookings",
            "delivery_preference",
            "VARCHAR(40) NULL DEFAULT 'SELF_PICKUP' AFTER booking_source"
        );
        await addColumnIfMissing(
            connection,
            "bookings",
            "assistance_notes",
            "TEXT NULL AFTER delivery_preference"
        );

        if (!(await indexExists(connection, "bookings", "idx_bookings_assisted_source"))) {
            await connection.query(
                `CREATE INDEX idx_bookings_assisted_source ON bookings (assisted_by_user_id, booking_source)`
            );
            console.log("Created index idx_bookings_assisted_source");
        }

        // Backfill existing assisted bookings
        await connection.query(
            `UPDATE bookings
             SET booking_source = 'AREA_ADMIN_ASSISTED'
             WHERE assisted_by_user_id IS NOT NULL AND booking_source <> 'AREA_ADMIN_ASSISTED'`
        );

        // 2. area_admins columns for Public Profile & Separate Office Address
        await addColumnIfMissing(connection, "area_admins", "public_name", "VARCHAR(120) NULL AFTER location_id");
        await addColumnIfMissing(connection, "area_admins", "official_email", "VARCHAR(150) NULL AFTER public_name");
        await addColumnIfMissing(connection, "area_admins", "official_phone", "VARCHAR(15) NULL AFTER official_email");
        await addColumnIfMissing(connection, "area_admins", "office_name", "VARCHAR(150) NULL AFTER official_phone");
        await addColumnIfMissing(connection, "area_admins", "office_address", "VARCHAR(300) NULL AFTER office_name");
        await addColumnIfMissing(connection, "area_admins", "office_village", "VARCHAR(100) NULL AFTER office_address");
        await addColumnIfMissing(connection, "area_admins", "office_mandal", "VARCHAR(100) NULL AFTER office_village");
        await addColumnIfMissing(connection, "area_admins", "office_district", "VARCHAR(100) NULL AFTER office_mandal");
        await addColumnIfMissing(connection, "area_admins", "office_state", "VARCHAR(100) NULL AFTER office_district");
        await addColumnIfMissing(connection, "area_admins", "office_pin_code", "VARCHAR(10) NULL AFTER office_state");
        await addColumnIfMissing(connection, "area_admins", "office_latitude", "DECIMAL(10, 7) NULL AFTER office_pin_code");
        await addColumnIfMissing(connection, "area_admins", "office_longitude", "DECIMAL(10, 7) NULL AFTER office_latitude");
        await addColumnIfMissing(connection, "area_admins", "office_working_hours", "VARCHAR(120) NULL AFTER office_longitude");

        // Safely backfill official office contact/address defaults from assigned administrative hub (locations)
        // WITHOUT exposing private personal users.geo_* home coordinates or addresses
        await connection.query(
            `UPDATE area_admins aa
             JOIN users u ON u.id = aa.user_id
             LEFT JOIN locations l ON l.id = aa.location_id
             SET
                aa.public_name = COALESCE(aa.public_name, u.full_name),
                aa.official_email = COALESCE(aa.official_email, u.email),
                aa.official_phone = COALESCE(aa.official_phone, u.phone),
                aa.office_name = COALESCE(aa.office_name, CONCAT(COALESCE(l.mandal, l.district, 'Regional'), ' AgriRent Facilitation Office')),
                aa.office_address = COALESCE(
                    aa.office_address,
                    NULLIF(CONCAT_WS(', ', l.village, l.mandal, l.district, l.state), '')
                ),
                aa.office_village = COALESCE(aa.office_village, l.village),
                aa.office_mandal = COALESCE(aa.office_mandal, l.mandal),
                aa.office_district = COALESCE(aa.office_district, l.district),
                aa.office_state = COALESCE(aa.office_state, l.state),
                aa.office_pin_code = COALESCE(aa.office_pin_code, l.pin_code),
                aa.office_latitude = COALESCE(aa.office_latitude, l.latitude),
                aa.office_longitude = COALESCE(aa.office_longitude, l.longitude),
                aa.office_working_hours = COALESCE(aa.office_working_hours, 'Mon–Sat, 9:00 AM – 6:00 PM')`
        );

        // 3. assistance_requests optional Cloudinary attachment columns
        await addColumnIfMissing(connection, "assistance_requests", "attachment_url", "VARCHAR(500) NULL AFTER description");
        await addColumnIfMissing(connection, "assistance_requests", "attachment_public_id", "VARCHAR(255) NULL AFTER attachment_url");

        console.log("Migration 011 completed successfully.");
    } finally {
        connection.release();
        await pool.end();
    }
}

migrate().catch((err) => {
    console.error("Migration 011 failed:", err);
    process.exit(1);
});
