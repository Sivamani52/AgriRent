-- AgriRent Location Coordinates & PIN Code Schema Migration
-- Safe additive migration preserving all existing location records.

ALTER TABLE locations
    ADD COLUMN IF NOT EXISTS pin_code VARCHAR(10) NULL AFTER village,
    ADD COLUMN IF NOT EXISTS latitude DECIMAL(10, 7) NULL AFTER pin_code,
    ADD COLUMN IF NOT EXISTS longitude DECIMAL(10, 7) NULL AFTER latitude;
