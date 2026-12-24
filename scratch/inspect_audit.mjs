import db from "../backend/db.js";

async function main() {
  console.log("ENV FLAGS:", {
    PORT: process.env.PORT || "5000(default)",
    DB_NAME: process.env.DB_NAME,
    JWT_SECRET: Boolean(process.env.JWT_SECRET),
    CLOUDINARY_CLOUD_NAME: Boolean(process.env.CLOUDINARY_CLOUD_NAME),
    CLOUDINARY_API_KEY: Boolean(process.env.CLOUDINARY_API_KEY),
    CLOUDINARY_API_SECRET: Boolean(process.env.CLOUDINARY_API_SECRET),
    BREVO_API_KEY: Boolean(process.env.BREVO_API_KEY || process.env.brevo_key),
    BREVO_SENDER_EMAIL: process.env.BREVO_SENDER_EMAIL || null,
    INSPECTION_MEDIA_RETENTION_HOURS: process.env.INSPECTION_MEDIA_RETENTION_HOURS || null,
  });

  const [fks] = await db.query(
    `SELECT TABLE_NAME, CONSTRAINT_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
     FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL
     ORDER BY TABLE_NAME, CONSTRAINT_NAME`
  );
  console.log("\n=== FOREIGN KEYS (" + fks.length + ") ===");
  fks.forEach((f) =>
    console.log(`${f.TABLE_NAME}.${f.COLUMN_NAME} -> ${f.REFERENCED_TABLE_NAME}.${f.REFERENCED_COLUMN_NAME} (${f.CONSTRAINT_NAME})`)
  );

  const [idx] = await db.query(
    `SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, COLUMN_NAME
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
     ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX`
  );
  console.log("\n=== UNIQUE INDEXES ===");
  idx
    .filter((i) => i.NON_UNIQUE === 0)
    .forEach((i) => console.log(`${i.TABLE_NAME}.${i.INDEX_NAME}(${i.COLUMN_NAME})`));

  const [tables] = await db.query("SHOW TABLES");
  console.log("\n=== ROW COUNTS ===");
  for (const t of tables) {
    const name = Object.values(t)[0];
    const [cnt] = await db.query(`SELECT COUNT(*) AS c FROM \`${name}\``);
    console.log(`${name}: ${cnt[0].c}`);
  }

  console.log("\n=== INTEGRITY & ORPHAN CHECKS ===");
  const checks = [
    ["FARMER users missing farmers row", `SELECT u.id, u.email FROM users u LEFT JOIN farmers f ON u.id = f.user_id WHERE u.role = 'FARMER' AND f.id IS NULL`],
    ["OWNER users missing owners row", `SELECT u.id, u.email FROM users u LEFT JOIN owners o ON u.id = o.user_id WHERE u.role = 'OWNER' AND o.id IS NULL`],
    ["AREA_ADMIN users missing area_admins row", `SELECT u.id, u.email FROM users u LEFT JOIN area_admins aa ON u.id = aa.user_id WHERE u.role = 'AREA_ADMIN' AND aa.id IS NULL`],
    ["Duplicate payment_id in refund_disputes", `SELECT payment_id, COUNT(*) c FROM refund_disputes WHERE payment_id IS NOT NULL GROUP BY payment_id HAVING c > 1`],
    ["Duplicate stage+role in equipment_inspections", `SELECT booking_id, inspection_stage, inspector_role, COUNT(*) c FROM equipment_inspections GROUP BY booking_id, inspection_stage, inspector_role HAVING c > 1`],
    ["Equipment BOOKED with no active booking", `SELECT e.id, e.name, e.status FROM equipment e WHERE e.status IN ('BOOKED', 'IN_USE') AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.equipment_id = e.id AND b.status IN ('ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'))`],
    ["Bookings with overlapping active dates on same equipment", `SELECT b1.id AS b1_id, b2.id AS b2_id, b1.equipment_id, b1.status AS s1, b2.status AS s2 FROM bookings b1 JOIN bookings b2 ON b1.equipment_id = b2.equipment_id AND b1.id < b2.id WHERE b1.status IN ('PENDING','ACCEPTED','CONFIRMED','IN_PROGRESS') AND b2.status IN ('PENDING','ACCEPTED','CONFIRMED','IN_PROGRESS') AND b1.start_date < b2.end_date AND b1.end_date > b2.start_date`],
    ["Bookings with wrong 20% advance_amount", `SELECT id, total_amount, advance_amount FROM bookings WHERE ABS(advance_amount - ROUND(total_amount * 0.20, 2)) > 0.05`],
    ["Confirmed bookings missing verified payment", `SELECT b.id, b.status FROM bookings b WHERE b.status IN ('CONFIRMED', 'IN_PROGRESS', 'COMPLETED') AND NOT EXISTS (SELECT 1 FROM booking_payments bp WHERE bp.booking_id = b.id AND bp.status = 'PAYMENT_VERIFIED')`],
    ["Refund_disputes with DISPUTE status mismatch", `SELECT rd.id, rd.booking_id, rd.status AS rd_status, bp.refund_status FROM refund_disputes rd LEFT JOIN booking_payments bp ON rd.payment_id = bp.id WHERE rd.payment_id IS NOT NULL AND rd.status IN ('RESOLVED','CLOSED') AND bp.refund_status = 'REFUND_DISPUTED'`],
  ];

  for (const [label, sql] of checks) {
    const [rows] = await db.query(sql);
    console.log(`${label}: ${rows.length}`, rows.length > 0 ? rows.slice(0, 5) : "");
  }

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
