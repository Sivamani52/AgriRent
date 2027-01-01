import "../config/env.js";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { fileURLToPath } from "url";
import pool from "../db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const privateDir = path.resolve(__dirname, "../private");
const credsFile = path.join(privateDir, "demo_credentials.txt");
const archiveFile = path.join(privateDir, "archived_demo_audit_history_2026-12-25.json");

function generateTempPassword(prefix) {
    const token = crypto.randomBytes(5).toString("hex");
    return `${prefix}@${token}#9A`;
}

async function getLocationByVillage(connection, village) {
    const { rows } = await connection.query(
        `SELECT id, state, district, mandal, panchayat, village, pin_code, latitude, longitude
         FROM locations
         WHERE LOWER(village) = LOWER($1)
         LIMIT 1`,
        [village]
    );
    if (rows.length === 0) {
        throw new Error(`Required location not found in PostgreSQL: ${village}.`);
    }
    return rows[0];
}

async function archivePreResetHistory(connection) {
    fs.mkdirSync(privateDir, { recursive: true });
    const { rows: users } = await connection.query(
        "SELECT id, full_name, email, phone, role, status, warning_count, created_at FROM users ORDER BY id"
    );
    const { rows: disputeAuditLogs } = await connection.query("SELECT * FROM dispute_audit_logs ORDER BY id");
    const { rows: disputes } = await connection.query("SELECT * FROM refund_disputes ORDER BY id");
    const snapshot = {
        archivedAt: new Date().toISOString(),
        reason: "Authorized clean demo reset to 10 accounts (1 Super Admin, 3 Area Admins, 3 Owners, 3 Farmers)",
        userCountBeforeReset: users.length,
        disputeAuditLogsCount: disputeAuditLogs.length,
        disputesCount: disputes.length,
        users,
        disputeAuditLogs,
        disputes,
    };
    fs.writeFileSync(archiveFile, JSON.stringify(snapshot, null, 2), "utf8");
    console.log(`[archive] Saved pre-reset audit history & user metadata (${users.length} users, ${disputeAuditLogs.length} audit logs) to ${archiveFile}`);
}

async function resetUserAndDemoData(connection) {
    // Delete in strict bottom-up foreign-key dependency order inside a single transaction.
    // Preserves locations & equipment_categories.
    const deleteOrder = [
        "dispute_audit_logs",
        "dispute_evidence",
        "refund_disputes",
        "inspection_media",
        "equipment_inspections",
        "booking_payments",
        "bookings",
        "equipment_media",
        "equipment",
        "farmers",
        "owners",
        "area_admins",
        "user_otps",
        "users",
    ];

    const deletedCounts = {};
    for (const tbl of deleteOrder) {
        const res = await connection.query(`DELETE FROM "${tbl}"`);
        deletedCounts[tbl] = res.rowCount || 0;
    }
    return deletedCounts;
}

async function seedCleanRegionalEquipment(connection, locs, ownersByCity, adminsByCity) {
    const { rows: cats } = await connection.query(`SELECT id, name FROM equipment_categories WHERE status = 'ACTIVE'`);
    const findCat = (keyword) =>
        (cats.find((c) => c.name.toLowerCase().includes(keyword.toLowerCase())) || cats[0]).id;

    const regionalMachinery = [
        {
            name: "Kubota MU4501 4WD Tractor (Nellore)",
            catId: findCat("Tractor"),
            type: "Tractors",
            ownerId: ownersByCity.Nellore.ownerId,
            verifiedBy: adminsByCity.Nellore.userId,
            locationId: locs.Nellore.id,
            priceDay: 3400,
            priceHour: 490,
            desc: "45 HP paddy-ready 4WD tractor stationed at Nellore Rural for ploughing and haulage.",
        },
        {
            name: "Claas Crop Tiger Combine Harvester (Nellore)",
            catId: findCat("Harvester"),
            type: "Harvesters",
            ownerId: ownersByCity.Nellore.ownerId,
            verifiedBy: adminsByCity.Nellore.userId,
            locationId: locs.Nellore.id,
            priceDay: 6500,
            priceHour: 1100,
            desc: "Multi-crop combine harvester stationed at Nellore Rural for seasonal harvesting.",
        },
        {
            name: "Sonalika DI 745 III Tractor (Gudur)",
            catId: findCat("Tractor"),
            type: "Tractors",
            ownerId: ownersByCity.Gudur.ownerId,
            verifiedBy: adminsByCity.Gudur.userId,
            locationId: locs.Gudur.id,
            priceDay: 3300,
            priceHour: 480,
            desc: "50 HP utility tractor verified and stationed at Gudur Rural.",
        },
        {
            name: "Shaktiman 6ft Rotavator (Gudur)",
            catId: findCat("Rotavator"),
            type: "Rotavators",
            ownerId: ownersByCity.Gudur.ownerId,
            verifiedBy: adminsByCity.Gudur.userId,
            locationId: locs.Gudur.id,
            priceDay: 1800,
            priceHour: 300,
            desc: "Heavy-duty 6-feet rotary tiller for soil preparation across Gudur mandal.",
        },
        {
            name: "Mahindra 575 DI Tractor (Tirupati)",
            catId: findCat("Tractor"),
            type: "Tractors",
            ownerId: ownersByCity.Tirupati.ownerId,
            verifiedBy: adminsByCity.Tirupati.userId,
            locationId: locs.Tirupati.id,
            priceDay: 3500,
            priceHour: 500,
            desc: "45 HP tractor stationed at Tirupati Rural for ploughing and haulage.",
        },
        {
            name: "John Deere 5050D Tractor (Tirupati)",
            catId: findCat("Tractor"),
            type: "Tractors",
            ownerId: ownersByCity.Tirupati.ownerId,
            verifiedBy: adminsByCity.Tirupati.userId,
            locationId: locs.Tirupati.id,
            priceDay: 3200,
            priceHour: 450,
            desc: "50 HP multi-purpose tractor ready for rental around Tirupati Rural.",
        },
    ];

    for (const item of regionalMachinery) {
        await connection.query(
            `INSERT INTO equipment (
                owner_id, location_id, name, category_id, equipment_type,
                description, price_per_hour, price_per_day, status,
                verification_status, verified_by, verified_at
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'AVAILABLE', 'VERIFIED', $9, NOW())`,
            [
                item.ownerId,
                item.locationId,
                item.name,
                item.catId,
                item.type,
                item.desc,
                item.priceHour,
                item.priceDay,
                item.verifiedBy,
            ]
        );
    }

    return regionalMachinery.length;
}

async function main() {
    const connection = await pool.connect();
    try {
        const locs = {
            Nellore: await getLocationByVillage(connection, "Nellore"),
            Gudur: await getLocationByVillage(connection, "Gudur"),
            Tirupati: await getLocationByVillage(connection, "Tirupati"),
        };

        await archivePreResetHistory(connection);

        await connection.query("BEGIN");

        const deletedCounts = await resetUserAndDemoData(connection);
        console.log("[reset] Cleared legacy user & demo records:", deletedCounts);

        // Define exact 10 demo accounts
        const superAdminSpec = {
            label: "SUPER ADMIN",
            role: "SUPER_ADMIN",
            fullName: "AgriRent Super Admin",
            email: "superadmin@agrirent.com",
            phone: "9000010001",
            tempPassword: generateTempPassword("SuperAdm"),
        };

        const areaAdminSpecs = [
            {
                key: "Nellore",
                label: "AREA ADMIN – NELLORE",
                role: "AREA_ADMIN",
                fullName: "Srinivasulu Naidu (Area Admin - Nellore)",
                email: "areaadmin.nellore@agrirent.com",
                phone: "9000010002",
                location: locs.Nellore,
                tempPassword: generateTempPassword("NelloreAA"),
            },
            {
                key: "Gudur",
                label: "AREA ADMIN – GUDUR",
                role: "AREA_ADMIN",
                fullName: "Prakash Rao (Area Admin - Gudur)",
                email: "areaadmin.gudur@agrirent.com",
                phone: "9000010003",
                location: locs.Gudur,
                tempPassword: generateTempPassword("GudurAA"),
            },
            {
                key: "Tirupati",
                label: "AREA ADMIN – TIRUPATI",
                role: "AREA_ADMIN",
                fullName: "Kiran Kumar Reddy (Area Admin - Tirupati)",
                email: "areaadmin.tirupati@agrirent.com",
                phone: "9000010004",
                location: locs.Tirupati,
                tempPassword: generateTempPassword("TirupatiAA"),
            },
        ];

        const ownerSpecs = [
            {
                key: "Nellore",
                label: "OWNER – NELLORE",
                role: "OWNER",
                fullName: "Raghava Reddy (Owner - Nellore)",
                email: "owner.nellore@agrirent.com",
                phone: "9000010005",
                location: locs.Nellore,
                upiId: "raghava.nellore@upi",
                holderName: "Raghava Reddy",
                accountNo: "310010200001",
                ifsc: "SBIN0000881",
                bankName: "State Bank of India - Nellore",
                tempPassword: generateTempPassword("NelloreOwn"),
            },
            {
                key: "Gudur",
                label: "OWNER – GUDUR",
                role: "OWNER",
                fullName: "Maheshwaraiah Goud (Owner - Gudur)",
                email: "owner.gudur@agrirent.com",
                phone: "9000010006",
                location: locs.Gudur,
                upiId: "mahesh.gudur@upi",
                holderName: "Maheshwaraiah Goud",
                accountNo: "310010200002",
                ifsc: "SBIN0000845",
                bankName: "State Bank of India - Gudur",
                tempPassword: generateTempPassword("GudurOwn"),
            },
            {
                key: "Tirupati",
                label: "OWNER – TIRUPATI",
                role: "OWNER",
                fullName: "Narayana Swamy (Owner - Tirupati)",
                email: "owner.tirupati@agrirent.com",
                phone: "9000010007",
                location: locs.Tirupati,
                upiId: "narayana.tirupati@upi",
                holderName: "Narayana Swamy",
                accountNo: "310010200003",
                ifsc: "SBIN0001902",
                bankName: "State Bank of India - Tirupati",
                tempPassword: generateTempPassword("TirupatiOwn"),
            },
        ];

        const farmerSpecs = [
            {
                key: "Nellore",
                label: "FARMER – NELLORE",
                assignedAdmin: "Nellore Area Admin (Srinivasulu Naidu)",
                role: "FARMER",
                fullName: "Subba Rao (Farmer - Nellore)",
                email: "farmer.nellore@agrirent.com",
                phone: "9000010008",
                farmerCode: "FRM-NLR-001",
                address: "Plot 45, Podalakur Road, Nellore Rural, PIN 524323",
                location: locs.Nellore,
                tempPassword: generateTempPassword("NelloreFrm"),
            },
            {
                key: "Gudur",
                label: "FARMER – GUDUR",
                assignedAdmin: "Gudur Area Admin (Prakash Rao)",
                role: "FARMER",
                fullName: "Madhava Reddy (Farmer - Gudur)",
                email: "farmer.gudur@agrirent.com",
                phone: "9000010009",
                farmerCode: "FRM-GDR-002",
                address: "Survey 18, Gudur Rural, Tirupati District, PIN 524101",
                location: locs.Gudur,
                tempPassword: generateTempPassword("GudurFrm"),
            },
            {
                key: "Tirupati",
                label: "FARMER – TIRUPATI",
                assignedAdmin: "Tirupati Area Admin (Kiran Kumar Reddy)",
                role: "FARMER",
                fullName: "Venkatesh Naidu (Farmer - Tirupati)",
                email: "farmer.tirupati@agrirent.com",
                phone: "9000010010",
                farmerCode: "FRM-TPT-003",
                address: "Plot 12, Avilala Road, Tirupati Rural, PIN 517507",
                location: locs.Tirupati,
                tempPassword: generateTempPassword("TirupatiFrm"),
            },
        ];

        // 1. Insert SUPER_ADMIN
        const saHash = await bcrypt.hash(superAdminSpec.tempPassword, 10);
        const saIns = await connection.query(
            `INSERT INTO users (full_name, email, phone, password_hash, role, status)
             VALUES ($1, $2, $3, $4, 'SUPER_ADMIN', 'ACTIVE')
             RETURNING id`,
            [superAdminSpec.fullName, superAdminSpec.email, superAdminSpec.phone, saHash]
        );
        const superAdminUserId = saIns.rows[0].id;

        // 2. Insert 3 AREA_ADMINs
        const adminsByCity = {};
        for (const aa of areaAdminSpecs) {
            const hash = await bcrypt.hash(aa.tempPassword, 10);
            const uIns = await connection.query(
                `INSERT INTO users (full_name, email, phone, password_hash, role, status)
                 VALUES ($1, $2, $3, $4, 'AREA_ADMIN', 'ACTIVE')
                 RETURNING id`,
                [aa.fullName, aa.email, aa.phone, hash]
            );
            const aaUserId = uIns.rows[0].id;
            const aaIns = await connection.query(
                `INSERT INTO area_admins (user_id, location_id) VALUES ($1, $2) RETURNING id`,
                [aaUserId, aa.location.id]
            );
            adminsByCity[aa.key] = { ...aa, userId: aaUserId, areaAdminId: aaIns.rows[0].id };
        }

        // 3. Insert 3 OWNERs (verified + payout details configured)
        const ownersByCity = {};
        for (const ow of ownerSpecs) {
            const hash = await bcrypt.hash(ow.tempPassword, 10);
            const uIns = await connection.query(
                `INSERT INTO users (full_name, email, phone, password_hash, role, status)
                 VALUES ($1, $2, $3, $4, 'OWNER', 'ACTIVE')
                 RETURNING id`,
                [ow.fullName, ow.email, ow.phone, hash]
            );
            const owUserId = uIns.rows[0].id;
            const owIns = await connection.query(
                `INSERT INTO owners (
                    user_id, location_id, verification_status,
                    upi_id, account_holder_name, bank_account_number, ifsc_code, bank_name,
                    verified_by, verified_at
                 )
                 VALUES ($1, $2, 'VERIFIED', $3, $4, $5, $6, $7, $8, NOW())
                 RETURNING id`,
                [
                    owUserId,
                    ow.location.id,
                    ow.upiId,
                    ow.holderName,
                    ow.accountNo,
                    ow.ifsc,
                    ow.bankName,
                    superAdminUserId,
                ]
            );
            ownersByCity[ow.key] = { ...ow, userId: owUserId, ownerId: owIns.rows[0].id };
        }

        // 4. Insert 3 FARMERs
        const farmersCreated = [];
        for (const fm of farmerSpecs) {
            const hash = await bcrypt.hash(fm.tempPassword, 10);
            const uIns = await connection.query(
                `INSERT INTO users (full_name, email, phone, password_hash, role, status)
                 VALUES ($1, $2, $3, $4, 'FARMER', 'ACTIVE')
                 RETURNING id`,
                [fm.fullName, fm.email, fm.phone, hash]
            );
            const fmUserId = uIns.rows[0].id;
            const fmIns = await connection.query(
                `INSERT INTO farmers (user_id, location_id, farmer_id, address)
                 VALUES ($1, $2, $3, $4)
                 RETURNING id`,
                [fmUserId, fm.location.id, fm.farmerCode, fm.address]
            );
            farmersCreated.push({ ...fm, userId: fmUserId, farmerProfileId: fmIns.rows[0].id });
        }

        // 5. Seed clean verified equipment across Nellore, Gudur, Tirupati
        const eqCount = await seedCleanRegionalEquipment(connection, locs, ownersByCity, adminsByCity);

        await connection.query("COMMIT");
        console.log(`[setup] Successfully created 10 fresh demo accounts and ${eqCount} verified regional equipment listings.`);

        // 6. Write readable local private credentials file (gitignored under backend/private/)
        fs.mkdirSync(privateDir, { recursive: true });
        const lines = [
            "=============================================================================",
            "AGRIRENT DEMO LOGIN CREDENTIALS (LOCAL PRIVATE FILE - DO NOT COMMIT)",
            "All passwords below are stored ONLY as bcrypt hashes in MySQL users table.",
            `Generated At: ${new Date().toISOString()}`,
            "=============================================================================",
            "",
            "SUPER ADMIN",
            `Role: ${superAdminSpec.role}`,
            `User ID: ${superAdminUserId}`,
            `Name: ${superAdminSpec.fullName}`,
            `Email: ${superAdminSpec.email}`,
            `Mobile: ${superAdminSpec.phone}`,
            "Location: Platform-Wide (All Areas: Nellore, Gudur, Tirupati)",
            "PIN: N/A",
            `Password: ${superAdminSpec.tempPassword}`,
            "",
        ];

        for (const key of ["Nellore", "Gudur", "Tirupati"]) {
            const aa = adminsByCity[key];
            lines.push(aa.label);
            lines.push(`Role: ${aa.role}`);
            lines.push(`User ID: ${aa.userId} (area_admin_id: ${aa.areaAdminId})`);
            lines.push(`Name: ${aa.fullName}`);
            lines.push(`Email: ${aa.email}`);
            lines.push(`Mobile: ${aa.phone}`);
            lines.push(`Location: ${aa.location.village}, ${aa.location.mandal}, ${aa.location.district}, ${aa.location.state} (location_id: ${aa.location.id})`);
            lines.push(`PIN: ${aa.location.pin_code}`);
            lines.push(`Coordinates: ${aa.location.latitude}, ${aa.location.longitude}`);
            lines.push(`Password: ${aa.tempPassword}`);
            lines.push("");
        }

        for (const key of ["Nellore", "Gudur", "Tirupati"]) {
            const ow = ownersByCity[key];
            lines.push(ow.label);
            lines.push(`Role: ${ow.role}`);
            lines.push(`User ID: ${ow.userId} (owner_id: ${ow.ownerId})`);
            lines.push(`Name: ${ow.fullName}`);
            lines.push(`Email: ${ow.email}`);
            lines.push(`Mobile: ${ow.phone}`);
            lines.push(`Location: ${ow.location.village}, ${ow.location.mandal}, ${ow.location.district}, ${ow.location.state} (location_id: ${ow.location.id})`);
            lines.push(`PIN: ${ow.location.pin_code}`);
            lines.push(`Assigned Admin: ${key} Area Admin (${adminsByCity[key].email})`);
            lines.push(`Payout UPI ID: ${ow.upiId}`);
            lines.push(`Password: ${ow.tempPassword}`);
            lines.push("");
        }

        for (const fm of farmersCreated) {
            lines.push(fm.label);
            lines.push(`Role: ${fm.role}`);
            lines.push(`User ID: ${fm.userId} (farmer_profile_id: ${fm.farmerProfileId}, farmer_code: ${fm.farmerCode})`);
            lines.push(`Name: ${fm.fullName}`);
            lines.push(`Email: ${fm.email}`);
            lines.push(`Mobile: ${fm.phone}`);
            lines.push(`Location: ${fm.location.village}, ${fm.location.mandal}, ${fm.location.district}, ${fm.location.state} (location_id: ${fm.location.id})`);
            lines.push(`PIN: ${fm.location.pin_code}`);
            lines.push(`Assigned Admin: ${fm.assignedAdmin}`);
            lines.push(`Password: ${fm.tempPassword}`);
            lines.push("");
        }

        fs.writeFileSync(credsFile, lines.join("\n"), "utf8");
        console.log(`[creds] Saved all 10 account credentials to ${credsFile}`);
    } catch (err) {
        await connection.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        connection.release();
        await pool.end();
    }
}

main().catch((err) => {
    console.error("Reset and demo account setup failed:", err.message || err);
    process.exit(1);
});
