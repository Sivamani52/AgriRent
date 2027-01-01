-- Migration 013: Optional Owner-Provided Driver Service, Driver Pool & Booking Driver Snapshots
-- Safe idempotent execution via: node backend/scripts/migrateDriverService.js

CREATE TABLE IF NOT EXISTS owner_drivers (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    owner_id INT NOT NULL,
    driver_label VARCHAR(100) NOT NULL,
    experience_summary VARCHAR(200) NULL,
    driver_phone_masked VARCHAR(20) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    unavailable_dates TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_owner_drivers_owner_active (owner_id, is_active),
    CONSTRAINT fk_owner_drivers_owner
        FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_driver_history (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    booking_id INT NOT NULL,
    action_type VARCHAR(60) NOT NULL,
    actor_user_id INT NULL,
    details TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_bk_driver_hist_booking (booking_id, created_at DESC),
    CONSTRAINT fk_bk_driver_hist_booking
        FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
