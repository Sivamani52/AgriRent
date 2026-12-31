-- Migration 009: Optional Admin Profile Pictures + User Location Backfill
-- Safe idempotent schema extension (also executed via backend/scripts/migrateMandatoryLocationAndAdminAvatar.js)

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS profile_image_url VARCHAR(500) NULL AFTER status,
    ADD COLUMN IF NOT EXISTS profile_image_public_id VARCHAR(255) NULL AFTER profile_image_url;
