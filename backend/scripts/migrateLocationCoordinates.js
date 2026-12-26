import "../config/env.js";
import pool from "../db.js";

async function addColumnIfMissing(connection, tableName, columnName, sql) {
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS cnt
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = ?
           AND COLUMN_NAME = ?`,
        [tableName, columnName]
    );
    if (rows[0].cnt === 0) {
        await connection.query(sql);
        console.log(`[migrated] Added ${tableName}.${columnName}`);
        return true;
    }
    console.log(`[exists]   ${tableName}.${columnName}`);
    return false;
}

const EXISTING_COORDS = [
    { id: 1, pin_code: "522201", latitude: 16.2428000, longitude: 80.6400000 }, // Tenali / Angalakuduru
    { id: 1015, pin_code: "522503", latitude: 16.4307000, longitude: 80.5681000 }, // Mangalagiri / Atmakur
    { id: 1016, pin_code: "522101", latitude: 15.9044000, longitude: 80.4675000 }, // Bapatla / Karlapalem
    { id: 1017, pin_code: "521108", latitude: 16.5062000, longitude: 80.7070000 }, // Vijayawada Rural / Enikepadu
    { id: 1018, pin_code: "521325", latitude: 16.4345000, longitude: 80.9963000 }, // Gudivada / Mudinepalli
];

// Target Rayalaseema / Coastal AP locations for nearest-first search & 3 Area Admin jurisdictions
// Existing record id=999 (FarVillage) intentionally stays NULL coordinates for missing-coord edge testing.
const TARGET_LOCATIONS = [
    {
        state: "Andhra Pradesh",
        district: "Tirupati",
        mandal: "Tirupati Rural",
        panchayat: "Avilala Panchayat",
        village: "Tirupati",
        pin_code: "517507",
        latitude: 13.6288000,
        longitude: 79.4192000,
    },
    {
        state: "Andhra Pradesh",
        district: "Tirupati",
        mandal: "Renigunta",
        panchayat: "Renigunta Rural",
        village: "Renigunta",
        pin_code: "517520",
        latitude: 13.6350000,
        longitude: 79.5060000,
    },
    {
        state: "Andhra Pradesh",
        district: "Chittoor",
        mandal: "Chittoor",
        panchayat: "Chittoor Rural",
        village: "Chittoor",
        pin_code: "517001",
        latitude: 13.2172000,
        longitude: 79.1003000,
    },
    {
        state: "Andhra Pradesh",
        district: "Tirupati",
        mandal: "Gudur",
        panchayat: "Gudur Rural",
        village: "Gudur",
        pin_code: "524101",
        latitude: 14.1486000,
        longitude: 79.8513000,
    },
    {
        state: "Andhra Pradesh",
        district: "Nellore",
        mandal: "Nellore Rural",
        panchayat: "Nellore Panchayat",
        village: "Nellore",
        pin_code: "524323",
        latitude: 14.4426000,
        longitude: 79.9865000,
    },
];

async function run() {
    const connection = await pool.getConnection();
    try {
        await addColumnIfMissing(
            connection,
            "locations",
            "pin_code",
            "ALTER TABLE locations ADD COLUMN pin_code VARCHAR(10) NULL AFTER village"
        );
        await addColumnIfMissing(
            connection,
            "locations",
            "latitude",
            "ALTER TABLE locations ADD COLUMN latitude DECIMAL(10, 7) NULL AFTER pin_code"
        );
        await addColumnIfMissing(
            connection,
            "locations",
            "longitude",
            "ALTER TABLE locations ADD COLUMN longitude DECIMAL(10, 7) NULL AFTER latitude"
        );

        for (const item of EXISTING_COORDS) {
            await connection.query(
                `UPDATE locations
                 SET pin_code = COALESCE(pin_code, ?),
                     latitude = COALESCE(latitude, ?),
                     longitude = COALESCE(longitude, ?)
                 WHERE id = ?`,
                [item.pin_code, item.latitude, item.longitude, item.id]
            );
        }

        const resolvedIds = {};
        for (const loc of TARGET_LOCATIONS) {
            const [existing] = await connection.query(
                `SELECT id FROM locations
                 WHERE LOWER(state) = LOWER(?)
                   AND LOWER(district) = LOWER(?)
                   AND LOWER(mandal) = LOWER(?)
                   AND LOWER(panchayat) = LOWER(?)
                   AND LOWER(village) = LOWER(?)
                 LIMIT 1`,
                [loc.state, loc.district, loc.mandal, loc.panchayat, loc.village]
            );

            if (existing.length > 0) {
                await connection.query(
                    `UPDATE locations SET pin_code = ?, latitude = ?, longitude = ? WHERE id = ?`,
                    [loc.pin_code, loc.latitude, loc.longitude, existing[0].id]
                );
                resolvedIds[loc.village] = existing[0].id;
                console.log(`[updated]  ${loc.village} (${loc.pin_code}) -> id=${existing[0].id}`);
            } else {
                const [ins] = await connection.query(
                    `INSERT INTO locations (state, district, mandal, panchayat, village, pin_code, latitude, longitude)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [loc.state, loc.district, loc.mandal, loc.panchayat, loc.village, loc.pin_code, loc.latitude, loc.longitude]
                );
                resolvedIds[loc.village] = ins.insertId;
                console.log(`[inserted] ${loc.village} (${loc.pin_code}) -> id=${ins.insertId}`);
            }
        }
        console.log("Target location IDs:", resolvedIds);
    } finally {
        connection.release();
        await pool.end();
    }
}

run().catch((err) => {
    console.error("Location migration failed:", err.message || err);
    process.exit(1);
});
