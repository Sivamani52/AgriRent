-- AgriRent Safe Schema Migration (BUG-01, BUG-03, BUG-04)
-- Non-destructive additive changes only.

-- BUG-01: Persist equipment verification / rejection remarks on equipment table
ALTER TABLE equipment
    ADD COLUMN IF NOT EXISTS verification_remarks VARCHAR(500) NULL AFTER verified_at;

-- BUG-03: Store optional owner payout details for manual UPI / Bank Transfer flow
ALTER TABLE owners
    ADD COLUMN IF NOT EXISTS upi_id VARCHAR(120) NULL AFTER verification_status,
    ADD COLUMN IF NOT EXISTS account_holder_name VARCHAR(150) NULL AFTER upi_id,
    ADD COLUMN IF NOT EXISTS bank_account_number VARCHAR(30) NULL AFTER account_holder_name,
    ADD COLUMN IF NOT EXISTS ifsc_code VARCHAR(15) NULL AFTER bank_account_number,
    ADD COLUMN IF NOT EXISTS bank_name VARCHAR(120) NULL AFTER ifsc_code;

-- BUG-04: Store public Contact Us inquiries safely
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
);
