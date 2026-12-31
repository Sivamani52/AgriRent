-- Migration 012: Area Admin Self-Registration & Super Admin Approval Workflow
-- Run cleanly via: node backend/scripts/migrateAreaAdminApplications.js

CREATE TABLE IF NOT EXISTS area_admin_applications (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    proposed_location_id INT NULL,
    proposed_state VARCHAR(100) NOT NULL,
    proposed_district VARCHAR(100) NOT NULL,
    proposed_mandal VARCHAR(100) NOT NULL,
    proposed_village VARCHAR(100) NOT NULL,
    proposed_pin_code VARCHAR(10) NOT NULL,
    proposed_latitude DECIMAL(10, 7) NULL,
    proposed_longitude DECIMAL(10, 7) NULL,
    proposed_office_address VARCHAR(300) NOT NULL,
    application_reason TEXT NOT NULL,
    status ENUM('PENDING_APPROVAL', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING_APPROVAL',
    approved_area_admin_id INT NULL,
    approved_location_id INT NULL,
    rejection_reason TEXT NULL,
    can_reapply TINYINT(1) NOT NULL DEFAULT 1,
    reviewed_by_super_admin_id INT NULL,
    review_notes TEXT NULL,
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at DATETIME NULL,
    INDEX idx_aa_app_status_submitted (status, submitted_at DESC),
    INDEX idx_aa_app_user_submitted (user_id, submitted_at DESC),
    INDEX idx_aa_app_loc_status (proposed_location_id, status),
    CONSTRAINT fk_aa_app_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_aa_app_prop_loc
        FOREIGN KEY (proposed_location_id) REFERENCES locations(id) ON DELETE SET NULL,
    CONSTRAINT fk_aa_app_approved_aa
        FOREIGN KEY (approved_area_admin_id) REFERENCES area_admins(id) ON DELETE SET NULL,
    CONSTRAINT fk_aa_app_approved_loc
        FOREIGN KEY (approved_location_id) REFERENCES locations(id) ON DELETE SET NULL,
    CONSTRAINT fk_aa_app_reviewer
        FOREIGN KEY (reviewed_by_super_admin_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
