import "../config/env.js";
import pool from "../db.js";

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

async function ensureAdminAvatarColumns(connection) {
    const cols = [
        ["profile_image_url", "VARCHAR(500) NULL AFTER status"],
        ["profile_image_public_id", "VARCHAR(255) NULL AFTER profile_image_url"]
    ];
    for (const [colName, colDef] of cols) {
        if (!(await columnExists(connection, "users", colName))) {
            await connection.query(`ALTER TABLE users ADD COLUMN ${colName} ${colDef}`);
            console.log(`Added users.${colName}`);
        }
    }
}

async function backfillMissingUserGeoFromRoleLocations(connection) {
    // 1. Backfill AREA_ADMIN, OWNER, FARMER geo_* fields from linked locations row if missing
    await connection.query(
        `UPDATE users u
         JOIN area_admins aa ON aa.user_id = u.id
         JOIN locations l ON l.id = aa.location_id
         SET u.geo_state = COALESCE(u.geo_state, l.state),
             u.geo_district = COALESCE(u.geo_district, l.district),
             u.geo_mandal = COALESCE(u.geo_mandal, l.mandal),
             u.geo_village = COALESCE(u.geo_village, l.village),
             u.geo_pin_code = COALESCE(u.geo_pin_code, l.pin_code),
             u.geo_latitude = COALESCE(u.geo_latitude, l.latitude),
             u.geo_longitude = COALESCE(u.geo_longitude, l.longitude)
         WHERE u.geo_district IS NULL`
    );

    await connection.query(
        `UPDATE users u
         JOIN owners o ON o.user_id = u.id
         JOIN locations l ON l.id = o.location_id
         SET u.geo_state = COALESCE(u.geo_state, l.state),
             u.geo_district = COALESCE(u.geo_district, l.district),
             u.geo_mandal = COALESCE(u.geo_mandal, l.mandal),
             u.geo_village = COALESCE(u.geo_village, l.village),
             u.geo_pin_code = COALESCE(u.geo_pin_code, l.pin_code),
             u.geo_latitude = COALESCE(u.geo_latitude, o.latitude, l.latitude),
             u.geo_longitude = COALESCE(u.geo_longitude, o.longitude, l.longitude)
         WHERE u.geo_district IS NULL`
    );

    await connection.query(
        `UPDATE users u
         JOIN farmers f ON f.user_id = u.id
         JOIN locations l ON l.id = f.location_id
         SET u.geo_state = COALESCE(u.geo_state, l.state),
             u.geo_district = COALESCE(u.geo_district, l.district),
             u.geo_mandal = COALESCE(u.geo_mandal, l.mandal),
             u.geo_village = COALESCE(u.geo_village, l.village),
             u.geo_pin_code = COALESCE(u.geo_pin_code, l.pin_code),
             u.geo_latitude = COALESCE(u.geo_latitude, f.latitude, l.latitude),
             u.geo_longitude = COALESCE(u.geo_longitude, f.longitude, l.longitude)
         WHERE u.geo_district IS NULL`
    );

    // 2. Backfill SUPER_ADMIN base HQ location from verified Tirupati/primary platform location if missing
    const [hqLocs] = await connection.query(
        `SELECT id, state, district, mandal, village, pin_code, latitude, longitude
         FROM locations
         ORDER BY (CASE WHEN LOWER(district) = 'tirupati' THEN 0 ELSE 1 END), id ASC
         LIMIT 1`
    );
    if (hqLocs.length > 0) {
        const hq = hqLocs[0];
        await connection.query(
            `UPDATE users
             SET geo_state = COALESCE(geo_state, ?),
                 geo_district = COALESCE(geo_district, ?),
                 geo_mandal = COALESCE(geo_mandal, ?),
                 geo_village = COALESCE(geo_village, ?),
                 geo_pin_code = COALESCE(geo_pin_code, ?),
                 geo_latitude = COALESCE(geo_latitude, ?),
                 geo_longitude = COALESCE(geo_longitude, ?)
             WHERE role = 'SUPER_ADMIN' AND geo_district IS NULL`,
            [hq.state, hq.district, hq.mandal, hq.village, hq.pin_code, hq.latitude, hq.longitude]
        );
    }
}

async function run() {
    const connection = await pool.getConnection();
    try {
        await ensureAdminAvatarColumns(connection);
        await backfillMissingUserGeoFromRoleLocations(connection);
        console.log("Migration 009 completed successfully.");
    } finally {
        connection.release();
        await pool.end();
    }
}

run().catch((err) => {
    console.error("Migration 009 failed:", err);
    process.exit(1);
});
