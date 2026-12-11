import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import '../backend/config/env.js';
import pool from '../backend/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outPath = path.resolve(__dirname, `agrirent_backup_${stamp}.json`);

async function runBackup() {
  const [tablesRows] = await pool.query('SHOW TABLES');
  const tableKey = Object.keys(tablesRows[0])[0];
  const tableNames = tablesRows.map((r) => r[tableKey]);

  const backup = {
    createdAt: new Date().toISOString(),
    database: process.env.DB_NAME || 'agrirent',
    tableCount: tableNames.length,
    tables: {},
  };

  let totalRows = 0;
  for (const tbl of tableNames) {
    const [createRows] = await pool.query(`SHOW CREATE TABLE \`${tbl}\``);
    const createSql = createRows[0]['Create Table'];
    const [rows] = await pool.query(`SELECT * FROM \`${tbl}\``);
    backup.tables[tbl] = {
      rowCount: rows.length,
      createSql,
      rows,
    };
    totalRows += rows.length;
  }

  fs.writeFileSync(outPath, JSON.stringify(backup, null, 2), 'utf8');
  const stats = fs.statSync(outPath);
  console.log(`BACKUP_CREATED: ${outPath}`);
  console.log(`TABLES: ${tableNames.length}, TOTAL_ROWS: ${totalRows}, SIZE_BYTES: ${stats.size}`);
  await pool.end();
}

runBackup().catch((err) => {
  console.error('Backup failed:', err);
  process.exit(1);
});
