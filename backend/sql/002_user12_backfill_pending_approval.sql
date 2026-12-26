-- Pending Administrator Approval: Legacy User #12 (user_12@agrirent.test)
-- Finding: users.id = 12 has role='FARMER' and status='ACTIVE' with 172 rows referencing it in dispute_audit_logs,
-- but 0 rows in farmers table.
-- DO NOT execute automatically without explicit administrator approval.

-- Option A (Recommended - Safe additive backfill preserving audit history):
INSERT INTO farmers (user_id, location_id, address)
SELECT 12, 1, 'Legacy Test Farmer Profile (Tenali, Guntur)'
FROM DUAL
WHERE EXISTS (SELECT 1 FROM users WHERE id = 12 AND role = 'FARMER')
  AND NOT EXISTS (SELECT 1 FROM farmers WHERE user_id = 12);

-- Option B (Alternative - Deactivate test account while preserving audit trail):
-- UPDATE users SET status = 'INACTIVE' WHERE id = 12 AND role = 'FARMER';
