import "../config/env.js";
import pool from "../db.js";

async function addColumnIfMissing(connection, tableName, columnName, alterSql) {
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS cnt
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = ?
           AND COLUMN_NAME = ?`,
        [tableName, columnName]
    );
    if (rows[0].cnt === 0) {
        await connection.query(alterSql);
        console.log(`[migrated] Added ${tableName}.${columnName}`);
        return true;
    }
    console.log(`[exists]   ${tableName}.${columnName}`);
    return false;
}

async function runMigration() {
    const connection = await pool.getConnection();
    try {
        // BUG-01: equipment.verification_remarks
        await addColumnIfMissing(
            connection,
            "equipment",
            "verification_remarks",
            "ALTER TABLE equipment ADD COLUMN verification_remarks VARCHAR(500) NULL AFTER verified_at"
        );

        // BUG-03: owners payout fields (manual UPI / Bank Transfer details)
        await addColumnIfMissing(
            connection,
            "owners",
            "upi_id",
            "ALTER TABLE owners ADD COLUMN upi_id VARCHAR(120) NULL AFTER verification_status"
        );
        await addColumnIfMissing(
            connection,
            "owners",
            "account_holder_name",
            "ALTER TABLE owners ADD COLUMN account_holder_name VARCHAR(150) NULL AFTER upi_id"
        );
        await addColumnIfMissing(
            connection,
            "owners",
            "bank_account_number",
            "ALTER TABLE owners ADD COLUMN bank_account_number VARCHAR(30) NULL AFTER account_holder_name"
        );
        await addColumnIfMissing(
            connection,
            "owners",
            "ifsc_code",
            "ALTER TABLE owners ADD COLUMN ifsc_code VARCHAR(15) NULL AFTER bank_account_number"
        );
        await addColumnIfMissing(
            connection,
            "owners",
            "bank_name",
            "ALTER TABLE owners ADD COLUMN bank_name VARCHAR(120) NULL AFTER ifsc_code"
        );

        // BUG-04: contact_inquiries table
        await connection.query(`
            CREATE TABLE IF NOT EXISTS contact_inquiries (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                email VARCHAR(150) NOT NULL,
                phone VARCHAR(20) NULL,
                role_type VARCHAR(50) NULL,
                subject VARCHAR(150) NOT NULL,
                message TEXT NOT NULL,
                ip_address VARCHAR(64) NULL,
                email_sent TINYINT(1) NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_contact_created (created_at),
                INDEX idx_contact_email (email)
            )
        `);
        console.log("[migrated] Verified contact_inquiries table");
    } finally {
        connection.release();
        await pool.end();
    }
}

runMigration().catch((err) => {
    console.error("Migration failed:", err.message || err);
    process.exit(1);
});
