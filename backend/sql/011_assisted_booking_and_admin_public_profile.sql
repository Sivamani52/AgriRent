-- Migration 011: Area Admin Assisted Booking Metadata, Office Public Profile, & Assistance Attachments
-- Column additions and backfills are applied safely/idempotently via migrateAssistedAndAdminPublicProfile.js

-- All table alterations are executed conditionally in Node using information_schema checks
-- so re-running this migration is safe and preserves all existing data.
SELECT 'Use node backend/scripts/migrateAssistedAndAdminPublicProfile.js' AS info;
