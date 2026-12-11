import '../backend/config/env.js';
import pool from '../backend/db.js';

async function inspectDatabase() {
  console.log('=== AGRIRENT MYSQL DATABASE INSPECTION ===\n');

  // 1. List all tables & row counts
  const [tables] = await pool.query('SHOW TABLES');
  const tableKey = Object.keys(tables[0])[0];
  console.log('1. TABLES & ROW COUNTS:');
  for (const row of tables) {
    const tbl = row[tableKey];
    const [cnt] = await pool.query(`SELECT COUNT(*) AS c FROM \`${tbl}\``);
    console.log(`   - ${tbl}: ${cnt[0].c} rows`);
  }

  // 2. Foreign key constraints
  console.log('\n2. FOREIGN KEY CONSTRAINTS:');
  const [fks] = await pool.query(`
    SELECT TABLE_NAME, COLUMN_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
    FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL
    ORDER BY TABLE_NAME, COLUMN_NAME
  `);
  fks.forEach(fk => {
    console.log(`   - ${fk.TABLE_NAME}.${fk.COLUMN_NAME} -> ${fk.REFERENCED_TABLE_NAME}.${fk.REFERENCED_COLUMN_NAME} (${fk.CONSTRAINT_NAME})`);
  });

  // 3. All Users summary + related counts
  console.log('\n3. ALL USERS IN DATABASE (with related record counts):');
  const [users] = await pool.query(`
    SELECT
      u.id, u.full_name, u.email, u.phone, u.role, u.status, u.created_at,
      f.id AS farmer_id, f.location_id AS farmer_loc,
      o.id AS owner_id, o.location_id AS owner_loc, o.verification_status AS owner_verif,
      aa.id AS area_admin_id, aa.location_id AS aa_loc,
      (SELECT COUNT(*) FROM bookings b WHERE b.farmer_id = f.id) AS farmer_bookings,
      (SELECT COUNT(*) FROM equipment e WHERE e.owner_id = o.id) AS owner_equipment,
      (SELECT COUNT(*) FROM bookings b JOIN equipment e ON b.equipment_id = e.id WHERE e.owner_id = o.id) AS owner_bookings,
      (SELECT COUNT(*) FROM refund_disputes rd WHERE rd.raised_by_user_id = u.id) AS disputes_raised,
      (SELECT COUNT(*) FROM dispute_audit_logs dal WHERE dal.target_user_id = u.id OR dal.performed_by_user_id = u.id) AS audit_logs
    FROM users u
    LEFT JOIN farmers f ON u.id = f.user_id
    LEFT JOIN owners o ON u.id = o.user_id
    LEFT JOIN area_admins aa ON u.id = aa.user_id
    ORDER BY u.role, u.id
  `);
  console.table(users.map(u => ({
    id: u.id,
    name: u.full_name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    f_id: u.farmer_id,
    o_id: u.owner_id,
    aa_id: u.area_admin_id,
    f_bk: u.farmer_bookings,
    o_eq: u.owner_equipment,
    o_bk: u.owner_bookings,
    disp: u.disputes_raised,
    aud: u.audit_logs
  })));

  // 4. Integrity & Anomaly Checks
  console.log('\n4. DATA INTEGRITY CHECKS:');
  const [orphanFarmers] = await pool.query(`SELECT id, user_id FROM farmers WHERE user_id NOT IN (SELECT id FROM users)`);
  const [orphanOwners] = await pool.query(`SELECT id, user_id FROM owners WHERE user_id NOT IN (SELECT id FROM users)`);
  const [missingFarmerProfile] = await pool.query(`SELECT id, email FROM users WHERE role='FARMER' AND id NOT IN (SELECT user_id FROM farmers)`);
  const [missingOwnerProfile] = await pool.query(`SELECT id, email FROM users WHERE role='OWNER' AND id NOT IN (SELECT user_id FROM owners)`);
  const [missingAAProfile] = await pool.query(`SELECT id, email FROM users WHERE role='AREA_ADMIN' AND id NOT IN (SELECT user_id FROM area_admins)`);
  const [dupEmails] = await pool.query(`SELECT email, COUNT(*) c FROM users GROUP BY email HAVING c > 1`);
  const [dupPhones] = await pool.query(`SELECT phone, COUNT(*) c FROM users GROUP BY phone HAVING c > 1`);
  const [dupBookingPayments] = await pool.query(`SELECT booking_id, COUNT(*) c FROM booking_payments WHERE status IN ('PAYMENT_PENDING','PAYMENT_VERIFIED') GROUP BY booking_id HAVING c > 1`);
  const [staleAcceptedBookings] = await pool.query(`SELECT COUNT(*) c FROM bookings WHERE status='ACCEPTED' AND payment_deadline IS NOT NULL AND payment_deadline < NOW()`);
  const [stalePendingBookings] = await pool.query(`SELECT COUNT(*) c FROM bookings WHERE status='PENDING' AND created_at < DATE_SUB(NOW(), INTERVAL 4 HOUR)`);
  const [badStatuses] = await pool.query(`SELECT status, COUNT(*) c FROM bookings GROUP BY status`);

  console.log('   - Orphan farmers:', orphanFarmers.length);
  console.log('   - Orphan owners:', orphanOwners.length);
  console.log('   - FARMER users missing farmers row:', missingFarmerProfile.length, missingFarmerProfile);
  console.log('   - OWNER users missing owners row:', missingOwnerProfile.length, missingOwnerProfile);
  console.log('   - AREA_ADMIN users missing area_admins row:', missingAAProfile.length, missingAAProfile);
  console.log('   - Duplicate emails:', dupEmails.length);
  console.log('   - Duplicate phones:', dupPhones.length);
  console.log('   - Duplicate active payments per booking:', dupBookingPayments.length);
  console.log('   - Expired ACCEPTED bookings past payment_deadline:', staleAcceptedBookings[0].c);
  console.log('   - Expired PENDING bookings past 4h:', stalePendingBookings[0].c);
  console.log('   - Booking status breakdown:', badStatuses);

  await pool.end();
}

inspectDatabase().catch(err => {
  console.error('DB inspection failed:', err);
  process.exit(1);
});
