-- Migration 007: Automatic Nearest Area Admin Allocation & Assistance Request System
-- Safe, idempotent DDL for MySQL 8.0+ (coordinate column additions handled safely by migrateAreaAdminAllocation.js)

CREATE TABLE IF NOT EXISTS platform_settings (
    setting_key VARCHAR(80) NOT NULL PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    updated_by_user_id INT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_platform_settings_user
        FOREIGN KEY (updated_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO platform_settings (setting_key, setting_value)
VALUES ('area_admin_max_workload', '25');

CREATE TABLE IF NOT EXISTS area_admin_assignments (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    user_role ENUM('FARMER', 'OWNER') NOT NULL,
    area_admin_id INT NULL,
    assignment_method ENUM(
        'GPS_HAVERSINE',
        'LOCATION_FALLBACK',
        'JURISDICTION_FALLBACK',
        'MANUAL_SUPER_ADMIN',
        'AUTO_REASSIGNED',
        'UNASSIGNED'
    ) NOT NULL DEFAULT 'UNASSIGNED',
    assigned_distance_km DECIMAL(8, 2) NULL,
    status ENUM('ACTIVE', 'AWAITING_ASSIGNMENT', 'REASSIGNED', 'INACTIVE_ADMIN') NOT NULL DEFAULT 'AWAITING_ASSIGNMENT',
    assigned_by_user_id INT NULL,
    notes VARCHAR(300) NULL,
    assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_aaa_admin_status (area_admin_id, status),
    INDEX idx_aaa_status (status),
    CONSTRAINT fk_aaa_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_aaa_area_admin
        FOREIGN KEY (area_admin_id) REFERENCES area_admins(id) ON DELETE SET NULL,
    CONSTRAINT fk_aaa_assigned_by
        FOREIGN KEY (assigned_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS area_admin_assignment_history (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    previous_area_admin_id INT NULL,
    new_area_admin_id INT NULL,
    action_type ENUM(
        'AUTO_ALLOCATED',
        'LOCATION_FALLBACK_ALLOCATED',
        'JURISDICTION_ALLOCATED',
        'REASSIGNED_ON_ADMIN_INACTIVE',
        'MANUAL_REASSIGNED',
        'CAPACITY_FALLBACK',
        'MARKED_AWAITING'
    ) NOT NULL,
    reason VARCHAR(300) NULL,
    distance_km DECIMAL(8, 2) NULL,
    changed_by_user_id INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_aaah_user_created (user_id, created_at DESC),
    INDEX idx_aaah_new_admin (new_area_admin_id, created_at DESC),
    CONSTRAINT fk_aaah_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_aaah_prev_admin
        FOREIGN KEY (previous_area_admin_id) REFERENCES area_admins(id) ON DELETE SET NULL,
    CONSTRAINT fk_aaah_new_admin
        FOREIGN KEY (new_area_admin_id) REFERENCES area_admins(id) ON DELETE SET NULL,
    CONSTRAINT fk_aaah_changed_by
        FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assistance_requests (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    requester_user_id INT NOT NULL,
    requester_role ENUM('FARMER', 'OWNER') NOT NULL,
    assigned_area_admin_id INT NULL,
    category ENUM(
        'REGISTRATION_HELP',
        'EQUIPMENT_HELP',
        'BOOKING_ASSISTANCE',
        'PAYMENT_ASSISTANCE',
        'COMPLAINT',
        'OTHER'
    ) NOT NULL,
    description TEXT NOT NULL,
    status ENUM('PENDING', 'IN_PROGRESS', 'RESOLVED', 'ESCALATED') NOT NULL DEFAULT 'PENDING',
    admin_response TEXT NULL,
    responded_by_user_id INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    resolved_at DATETIME NULL,
    INDEX idx_ar_admin_status_created (assigned_area_admin_id, status, created_at DESC),
    INDEX idx_ar_requester_created (requester_user_id, created_at DESC),
    CONSTRAINT fk_ar_requester
        FOREIGN KEY (requester_user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_ar_area_admin
        FOREIGN KEY (assigned_area_admin_id) REFERENCES area_admins(id) ON DELETE SET NULL,
    CONSTRAINT fk_ar_responded_by
        FOREIGN KEY (responded_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
