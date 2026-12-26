-- Equipment Pickup Location & Booking Snapshot Migration (MySQL 8.0 compatible)
-- Executed safely via backend/scripts/migratePickupLocations.js (checks INFORMATION_SCHEMA before ALTER)

ALTER TABLE equipment
    ADD COLUMN pickup_address VARCHAR(300) NULL AFTER location_id,
    ADD COLUMN pickup_village VARCHAR(100) NULL AFTER pickup_address,
    ADD COLUMN pickup_mandal VARCHAR(100) NULL AFTER pickup_village,
    ADD COLUMN pickup_district VARCHAR(100) NULL AFTER pickup_mandal,
    ADD COLUMN pickup_pin_code VARCHAR(10) NULL AFTER pickup_district,
    ADD COLUMN pickup_latitude DECIMAL(10, 7) NULL AFTER pickup_pin_code,
    ADD COLUMN pickup_longitude DECIMAL(10, 7) NULL AFTER pickup_latitude,
    ADD COLUMN pickup_location_source ENUM('GPS', 'MANUAL') NULL DEFAULT 'MANUAL' AFTER pickup_longitude;

ALTER TABLE bookings
    ADD COLUMN pickup_address VARCHAR(300) NULL AFTER cancellation_reason,
    ADD COLUMN pickup_village VARCHAR(100) NULL AFTER pickup_address,
    ADD COLUMN pickup_mandal VARCHAR(100) NULL AFTER pickup_village,
    ADD COLUMN pickup_district VARCHAR(100) NULL AFTER pickup_mandal,
    ADD COLUMN pickup_pin_code VARCHAR(10) NULL AFTER pickup_district,
    ADD COLUMN pickup_latitude DECIMAL(10, 7) NULL AFTER pickup_pin_code,
    ADD COLUMN pickup_longitude DECIMAL(10, 7) NULL AFTER pickup_latitude,
    ADD COLUMN pickup_change_pending TINYINT(1) NOT NULL DEFAULT 0 AFTER pickup_longitude,
    ADD COLUMN pending_pickup_address VARCHAR(300) NULL AFTER pickup_change_pending,
    ADD COLUMN pending_pickup_village VARCHAR(100) NULL AFTER pending_pickup_address,
    ADD COLUMN pending_pickup_mandal VARCHAR(100) NULL AFTER pending_pickup_village,
    ADD COLUMN pending_pickup_district VARCHAR(100) NULL AFTER pending_pickup_mandal,
    ADD COLUMN pending_pickup_pin_code VARCHAR(10) NULL AFTER pending_pickup_district,
    ADD COLUMN pending_pickup_latitude DECIMAL(10, 7) NULL AFTER pending_pickup_pin_code,
    ADD COLUMN pending_pickup_longitude DECIMAL(10, 7) NULL AFTER pending_pickup_latitude,
    ADD COLUMN pickup_confirmed_at DATETIME NULL AFTER pending_pickup_longitude;
