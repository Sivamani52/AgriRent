import "../config/env.js";
import bcrypt from "bcryptjs";
import pool from "../db.js";

const DRY_RUN = process.argv.includes("--dry-run");

const BASE_LOCATIONS = [
    { state: "Telangana", district: "Warangal", mandal: "Hanamkonda", panchayat: "Kazipet", village: "Madikonda" },
    { state: "Telangana", district: "Karimnagar", mandal: "Huzurabad", panchayat: "Bornapally", village: "Bornapally" },
    { state: "Telangana", district: "Nizamabad", mandal: "Bodhan", panchayat: "Saloora", village: "Saloora" },
];

const BASE_CATEGORIES = [
    { name: "Tractors", description: "Heavy and medium utility farm tractors for ploughing and haulage" },
    { name: "Harvesters", description: "Combine harvesters and paddy reapers for seasonal harvesting" },
    { name: "Rotavators", description: "Rotary tillers for soil preparation and residue mixing" },
    { name: "Cultivators", description: "Spring and rigid tyne cultivators for secondary tillage" },
    { name: "Seed Drills", description: "Precision seed and fertilizer planters for row crops" },
    { name: "Sprayers", description: "Boom and tractor-mounted crop protection sprayers" },
    { name: "Tillers", description: "Power tillers and mini-tillers for orchard and inter-row work" },
    { name: "Other Agricultural Equipment", description: "Trailers, laser levelers, threshers, and specialized implements" },
];

async function ensureLocations(connection) {
    let defaultLocationId = null;
    let inserted = 0;

    for (const loc of BASE_LOCATIONS) {
        const { rows: existing } = await connection.query(
            `SELECT id FROM locations
             WHERE LOWER(state) = LOWER($1) AND LOWER(district) = LOWER($2) AND LOWER(mandal) = LOWER($3) AND LOWER(village) = LOWER($4)
             LIMIT 1`,
            [loc.state, loc.district, loc.mandal, loc.village]
        );
        if (existing.length > 0) {
            if (!defaultLocationId) defaultLocationId = existing[0].id;
            continue;
        }
        if (DRY_RUN) {
            console.log(`[dry-run] Would insert location: ${loc.village}, ${loc.mandal}, ${loc.district}, ${loc.state}`);
            inserted += 1;
            continue;
        }
        const res = await connection.query(
            `INSERT INTO locations (state, district, mandal, panchayat, village) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
            [loc.state, loc.district, loc.mandal, loc.panchayat, loc.village]
        );
        if (!defaultLocationId) defaultLocationId = res.rows[0].id;
        inserted += 1;
    }

    if (!defaultLocationId) {
        const { rows: firstLoc } = await connection.query(`SELECT id FROM locations ORDER BY id ASC LIMIT 1`);
        defaultLocationId = firstLoc[0]?.id || null;
    }

    return { defaultLocationId, inserted };
}

async function ensureCategories(connection) {
    let inserted = 0;
    for (const cat of BASE_CATEGORIES) {
        const { rows: existing } = await connection.query(
            `SELECT id FROM equipment_categories WHERE LOWER(name) = LOWER($1) LIMIT 1`,
            [cat.name]
        );
        if (existing.length > 0) continue;
        if (DRY_RUN) {
            console.log(`[dry-run] Would insert category: ${cat.name}`);
            inserted += 1;
            continue;
        }
        await connection.query(
            `INSERT INTO equipment_categories (name, description, status) VALUES ($1, $2, 'ACTIVE')`,
            [cat.name, cat.description]
        );
        inserted += 1;
    }
    return inserted;
}

async function ensureEnvDemoUsers(connection, defaultLocationId) {
    const accounts = [
        {
            role: "SUPER_ADMIN",
            name: process.env.SUPER_ADMIN_NAME || "AgriRent Super Admin",
            email: process.env.SUPER_ADMIN_EMAIL,
            phone: process.env.SUPER_ADMIN_PHONE,
            password: process.env.SUPER_ADMIN_PASSWORD,
        },
        {
            role: "AREA_ADMIN",
            name: process.env.AREA_ADMIN_NAME || "AgriRent Area Admin",
            email: process.env.AREA_ADMIN_EMAIL,
            phone: process.env.AREA_ADMIN_PHONE,
            password: process.env.AREA_ADMIN_PASSWORD,
        },
        {
            role: "FARMER",
            name: process.env.FARMER_NAME || "AgriRent Farmer",
            email: process.env.FARMER_EMAIL,
            phone: process.env.FARMER_PHONE,
            password: process.env.FARMER_PASSWORD,
        },
        {
            role: "OWNER",
            name: process.env.OWNER_NAME || "AgriRent Owner",
            email: process.env.OWNER_EMAIL,
            phone: process.env.OWNER_PHONE,
            password: process.env.OWNER_PASSWORD,
        },
    ];

    let inserted = 0;

    for (const acct of accounts) {
        if (!acct.email || !acct.phone || !acct.password) {
            console.log(`[skip] ${acct.role}: environment variables not configured in backend/.env`);
            continue;
        }

        const { rows: existing } = await connection.query(
            `SELECT id, role, status FROM users WHERE LOWER(email) = LOWER($1) OR phone = $2 LIMIT 1`,
            [acct.email.trim(), String(acct.phone).trim()]
        );

        if (existing.length > 0) {
            console.log(`[exists] ${acct.role} (${acct.email}) -> user #${existing[0].id} [${existing[0].status}]`);
            continue;
        }

        if (DRY_RUN) {
            console.log(`[dry-run] Would create ${acct.role} account: ${acct.email}`);
            inserted += 1;
            continue;
        }

        await connection.query("BEGIN");
        try {
            const passwordHash = await bcrypt.hash(acct.password, 10);
            const { rows: locRows } = await connection.query(
                `SELECT state, district, mandal, village, pin_code, latitude, longitude FROM locations WHERE id = $1 LIMIT 1`,
                [defaultLocationId]
            );
            const baseLoc = locRows[0] || {};
            const uRes = await connection.query(
                `INSERT INTO users (
                    full_name, phone, email, password_hash, role, status,
                    geo_state, geo_district, geo_mandal, geo_village, geo_pin_code, geo_latitude, geo_longitude
                 )
                 VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6, $7, $8, $9, $10, $11, $12)
                 RETURNING id`,
                [
                    acct.name.trim(),
                    String(acct.phone).trim(),
                    acct.email.trim().toLowerCase(),
                    passwordHash,
                    acct.role,
                    baseLoc.state || null,
                    baseLoc.district || null,
                    baseLoc.mandal || null,
                    baseLoc.village || null,
                    baseLoc.pin_code || null,
                    baseLoc.latitude || null,
                    baseLoc.longitude || null
                ]
            );
            const userId = uRes.rows[0].id;

            if (acct.role === "FARMER") {
                await connection.query(
                    `INSERT INTO farmers (user_id, location_id, address) VALUES ($1, $2, $3)`,
                    [userId, defaultLocationId, "Demo Farmer Address"]
                );
            } else if (acct.role === "OWNER") {
                await connection.query(
                    `INSERT INTO owners (user_id, location_id, verification_status) VALUES ($1, $2, 'VERIFIED')`,
                    [userId, defaultLocationId]
                );
            } else if (acct.role === "AREA_ADMIN") {
                await connection.query(
                    `INSERT INTO area_admins (user_id, location_id) VALUES ($1, $2)`,
                    [userId, defaultLocationId]
                );
            }

            await connection.query("COMMIT");
            console.log(`[created] ${acct.role} (${acct.email}) -> user #${userId}`);
            inserted += 1;
        } catch (err) {
            await connection.query("ROLLBACK").catch(() => {});
            throw err;
        }
    }

    return inserted;
}

async function main() {
    console.log(`AgriRent Demo Seed Script (${DRY_RUN ? "DRY RUN - no DB writes" : "LIVE MODE - non-destructive insert-only"})`);
    const connection = await pool.connect();
    try {
        const locResult = await ensureLocations(connection);
        const catInserted = await ensureCategories(connection);
        const userInserted = await ensureEnvDemoUsers(connection, locResult.defaultLocationId);
        console.log(`Summary: locationsAdded=${locResult.inserted}, categoriesAdded=${catInserted}, usersAdded=${userInserted}`);
    } finally {
        connection.release();
        await pool.end();
    }
}

main().catch((err) => {
    console.error("Seed script failed:", err.message || err);
    process.exit(1);
});
