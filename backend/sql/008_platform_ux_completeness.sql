-- Migration 008: Complete UX, Personal GPS/Manual Location, Equipment Location History, Assistance Categories
-- Column alterations on users and assistance_requests are safely executed via migratePlatformUxCompleteness.js

CREATE TABLE IF NOT EXISTS equipment_location_history (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    equipment_id INT NOT NULL,
    changed_by_user_id INT NOT NULL,
    previous_address VARCHAR(300) NULL,
    previous_village VARCHAR(100) NULL,
    previous_mandal VARCHAR(100) NULL,
    previous_district VARCHAR(100) NULL,
    previous_pin_code VARCHAR(10) NULL,
    previous_latitude DECIMAL(10, 7) NULL,
    previous_longitude DECIMAL(10, 7) NULL,
    new_address VARCHAR(300) NULL,
    new_village VARCHAR(100) NULL,
    new_mandal VARCHAR(100) NULL,
    new_district VARCHAR(100) NULL,
    new_pin_code VARCHAR(10) NULL,
    new_latitude DECIMAL(10, 7) NULL,
    new_longitude DECIMAL(10, 7) NULL,
    location_source ENUM('GPS', 'MANUAL') NOT NULL DEFAULT 'MANUAL',
    affected_bookings_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_elh_equipment_created (equipment_id, created_at DESC),
    CONSTRAINT fk_elh_equipment
        FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE CASCADE,
    CONSTRAINT fk_elh_changed_by
        FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
