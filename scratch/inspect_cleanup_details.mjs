import '../backend/config/env.js';
import pool from '../backend/db.js';

const envStatus = {
  JWT_SECRET: Boolean(process.env.JWT_SECRET),
  CLOUDINARY_CLOUD_NAME: Boolean(process.env.CLOUDINARY_CLOUD_NAME),
  CLOUDINARY_API_KEY: Boolean(process.env.CLOUDINARY_API_KEY),
  CLOUDINARY_API_SECRET: Boolean(process.env.CLOUDINARY_API_SECRET),
  BREVO_API_KEY: Boolean(process.env.BREVO_API_KEY),
  BREVO_SENDER_EMAIL: Boolean(process.env.BREVO_SENDER_EMAIL || process.env.EMAIL_FROM),
  DB_HOST: Boolean(process.env.DB_HOST),
  DB_USER: Boolean(process.env.DB_USER),
  DB_NAME: process.env.DB_NAME || null,
  RATE_LIMIT_MAX_OVERRIDE: process.env.RATE_LIMIT_MAX_OVERRIDE || null,
};

try {
  console.log('=== ENV CONFIG STATUS (BOOLEANS ONLY) ===');
  console.log(JSON.stringify(envStatus, null, 2));

  // Show columns of bookings, booking_payments, refund_disputes, dispute_audit_logs, equipment_inspections
  const [cols] = await pool.query(`
    SELECT TABLE_NAME, COLUMN_NAME
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME IN ('users','farmers','owners','area_admins','equipment','bookings','booking_payments','refund_disputes','dispute_audit_logs','equipment_inspections','user_otps')
    ORDER BY TABLE_NAME, ORDINAL_POSITION
  `);
  const schemaMap = {};
  for (const r of cols) {
    if (!schemaMap[r.TABLE_NAME]) schemaMap[r.TABLE_NAME] = [];
    schemaMap[r.TABLE_NAME].push(r.COLUMN_NAME);
  }
  console.log('\n=== TABLE COLUMNS ===');
  console.log(JSON.stringify(schemaMap, null, 2));

  const targetIds = [10, 11, 12, 47, 116, 122, 123, 129, 130, 138, 139, 140, 145, 146, 147, 148, 149, 150, 151, 152];
  const [users] = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.status, u.created_at,
            f.id AS farmer_id, f.location_id AS farmer_loc,
            o.id AS owner_id, o.location_id AS owner_loc,
            aa.id AS area_admin_id, aa.location_id AS aa_loc
     FROM users u
     LEFT JOIN farmers f ON f.user_id = u.id
     LEFT JOIN owners o ON o.user_id = u.id
     LEFT JOIN area_admins aa ON aa.user_id = u.id
     WHERE u.id IN (?)
     ORDER BY u.id`,
    [targetIds]
  );

  console.log('\n=== TARGET USERS DETAIL ===');
  for (const u of users) {
    const [eq] = u.owner_id
      ? await pool.query('SELECT id, name, status, verification_status FROM equipment WHERE owner_id = ?', [u.owner_id])
      : [[]];
    const [fbk] = u.farmer_id
      ? await pool.query('SELECT id, equipment_id, status FROM bookings WHERE farmer_id = ?', [u.farmer_id])
      : [[]];
    const [obk] = u.owner_id
      ? await pool.query('SELECT b.id, b.equipment_id, b.status FROM bookings b JOIN equipment e ON b.equipment_id = e.id WHERE e.owner_id = ?', [u.owner_id])
      : [[]];
    const [auditSplit] = await pool.query(
      'SELECT COALESCE(SUM(performed_by_user_id = ?), 0) AS as_performer, COALESCE(SUM(target_user_id = ?), 0) AS as_target FROM dispute_audit_logs WHERE performed_by_user_id = ? OR target_user_id = ?',
      [u.id, u.id, u.id, u.id]
    );
    const [disputes] = await pool.query(
      'SELECT COUNT(*) AS cnt FROM refund_disputes WHERE raised_by_user_id = ? OR assigned_area_admin_id = ? OR resolved_by_user_id = ? OR escalated_by_user_id = ?',
      [u.id, u.area_admin_id || -1, u.id, u.id]
    );
    const [verif] = await pool.query(
      'SELECT COUNT(*) AS cnt FROM equipment WHERE verified_by = ?',
      [u.id]
    );
    const [assistedBk] = await pool.query(
      'SELECT COUNT(*) AS cnt FROM bookings WHERE assisted_by_user_id = ?',
      [u.id]
    );
    const [otps] = await pool.query(
      'SELECT COUNT(*) AS cnt FROM user_otps WHERE phone = ? OR email = ?',
      [u.phone, u.email]
    );

    console.log(JSON.stringify({
      id: u.id,
      name: u.full_name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      status: u.status,
      farmer_id: u.farmer_id,
      owner_id: u.owner_id,
      equipment: eq,
      farmer_bookings: fbk,
      owner_bookings: obk,
      disputes: disputes[0].cnt,
      audit_split: auditSplit[0],
      verified_eq: verif[0].cnt,
      assisted_bk: assistedBk[0].cnt,
      otps: otps[0].cnt,
    }));
  }

  console.log('\n=== DB ANOMALY CHECKS ===');
  const [badLocFarmers] = await pool.query(`SELECT f.id, f.user_id, f.location_id FROM farmers f LEFT JOIN locations l ON l.id = f.location_id WHERE f.location_id IS NOT NULL AND l.id IS NULL`);
  const [badLocOwners] = await pool.query(`SELECT o.id, o.user_id, o.location_id FROM owners o LEFT JOIN locations l ON l.id = o.location_id WHERE o.location_id IS NOT NULL AND l.id IS NULL`);
  console.log('Invalid location_ids (farmers/owners):', badLocFarmers.length, badLocOwners.length);

  const [expiredAccepted] = await pool.query(`
    SELECT id, farmer_id, equipment_id, status, payment_deadline
    FROM bookings
    WHERE status = 'ACCEPTED' AND payment_deadline IS NOT NULL AND payment_deadline < NOW()
  `);
  console.log('Expired ACCEPTED bookings past payment_deadline:', expiredAccepted.length, expiredAccepted);
} finally {
  await pool.end();
}
