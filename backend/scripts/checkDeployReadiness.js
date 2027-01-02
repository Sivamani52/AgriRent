import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import '../config/env.js';
import db from '../db.js';
import cloudinary from '../config/cloudinary.js';
import { verifyBrevoConnection } from '../services/emailService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const strictBrevo = process.argv.includes('--strict-brevo');
const isProdMode =
  String(process.env.NODE_ENV || '').toLowerCase() === 'production' ||
  process.argv.includes('--prod');

const results = [];

function record(status, area, detail) {
  results.push({ status, area, detail });
  const tag = status === 'PASS' ? '[PASS]' : status === 'WARN' ? '[WARN]' : '[FAIL]';
  console.log(`${tag} ${area}: ${detail}`);
}

async function runChecks() {
  console.log('=== AgriRent Production Deployment Readiness Check ===');
  console.log(`Mode: ${isProdMode ? 'production' : process.env.NODE_ENV || 'development'}\n`);

  // 1. Required environment keys (never log secret values)
  if (!String(process.env.DATABASE_URL || '').trim()) {
    record('FAIL', 'PostgreSQL Connection String', 'DATABASE_URL is missing in environment variables');
  } else {
    record('PASS', 'PostgreSQL Connection String', 'DATABASE_URL is configured (value hidden)');
  }

  const requiredEnv = [
    'DATABASE_URL',
    'JWT_SECRET',
    'CLOUDINARY_CLOUD_NAME',
    'CLOUDINARY_API_KEY',
    'CLOUDINARY_API_SECRET',
  ];
  const missingEnv = requiredEnv.filter((k) => !String(process.env[k] || '').trim());
  if (missingEnv.length === 0) {
    record('PASS', 'Environment Variables', 'All core DB, JWT, and Cloudinary keys are present');
  } else {
    record('FAIL', 'Environment Variables', `Missing keys: ${missingEnv.join(', ')}`);
  }

  const jwtSecret = String(process.env.JWT_SECRET || '');
  if (!jwtSecret || jwtSecret.includes('replace_with') || jwtSecret.length < 32) {
    record(
      isProdMode ? 'FAIL' : 'WARN',
      'JWT Secret Strength',
      'JWT_SECRET should be a random string of at least 32 characters (64+ recommended)'
    );
  } else {
    record('PASS', 'JWT Secret Strength', `Configured (${jwtSecret.length} chars)`);
  }

  const corsRaw = String(process.env.CORS_ORIGINS || '').trim();
  const corsOrigins = corsRaw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (corsOrigins.includes('*')) {
    record('FAIL', 'CORS Policy', 'Wildcard * is unsafe when Authorization headers are used');
  } else if (isProdMode && (corsOrigins.length === 0 || corsOrigins.every((o) => o.includes('localhost')))) {
    record('FAIL', 'CORS Policy', 'Set CORS_ORIGINS to your deployed https:// frontend domain(s)');
  } else if (corsOrigins.length === 0) {
    record('WARN', 'CORS Policy', 'CORS_ORIGINS unset (dev defaults to localhost); set https:// origins before deploy');
  } else {
    record('PASS', 'CORS Policy', `Allowed origins configured: ${corsOrigins.join(', ')}`);
  }

  const pgSslEnabled =
    String(process.env.DATABASE_URL || '').includes('sslmode=require') ||
    String(process.env.PG_SSL || '').toLowerCase() === 'true' ||
    isProdMode;
  if (isProdMode && !pgSslEnabled) {
    record('WARN', 'PostgreSQL SSL', 'Enable sslmode=require in DATABASE_URL or PG_SSL=true for production PostgreSQL');
  } else {
    record('PASS', 'PostgreSQL SSL Config', `SSL=${pgSslEnabled ? 'enabled' : 'disabled'}`);
  }

  // 2. PostgreSQL connectivity & required tables
  try {
    await db.query('SELECT 1');
    const tablesRes = await db.query(
      "SELECT COUNT(*)::int AS cnt FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
    );
    const tableCount = Number(tablesRes.rows?.[0]?.cnt || 0);
    const requiredTables = [
      'users',
      'user_otps',
      'equipment',
      'bookings',
      'booking_payments',
      'notifications',
      'area_admin_applications',
    ];
    const foundRes = await db.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name IN (${requiredTables.map((_, i) => `$${i + 1}`).join(',')})`,
      requiredTables
    );
    const foundSet = new Set(foundRes.rows.map((r) => r.table_name));
    const missingTables = requiredTables.filter((t) => !foundSet.has(t));
    if (missingTables.length === 0) {
      record('PASS', 'PostgreSQL Database', `Connected; ${tableCount} tables verified in public schema`);
    } else {
      record('FAIL', 'PostgreSQL Database', `Missing tables: ${missingTables.join(', ')}`);
    }
  } catch (err) {
    record('FAIL', 'PostgreSQL Database', `Connection check failed: ${err.message}`);
  }

  // 3. Cloudinary connectivity
  try {
    await cloudinary.api.ping();
    record('PASS', 'Cloudinary Storage', 'Live Cloudinary API ping succeeded');
  } catch (err) {
    const errMsg = err?.error?.message || err?.message || err?.code || JSON.stringify(err);
    record('FAIL', 'Cloudinary Storage', `Cloudinary ping failed: ${errMsg}`);
  }

  // 4. Brevo live connectivity & IP allowlist status
  try {
    const brevo = await verifyBrevoConnection();
    if (!brevo.configured) {
      record('WARN', 'Brevo Email', 'BREVO_API_KEY not set (OTP emails cannot be delivered)');
    } else if (brevo.apiAuthenticated) {
      record('PASS', 'Brevo Email', `Authenticated cleanly (sender: ${brevo.senderEmail})`);
    } else if (brevo.ipBlocked) {
      record(
        strictBrevo ? 'FAIL' : 'WARN',
        'Brevo Email',
        `API key present, but current outbound IP is blocked by Brevo Authorised IPs (HTTP 401). Whitelist your host IP or disable IP allowlist in Brevo Security before live email OTPs.`
      );
    } else {
      record(
        strictBrevo ? 'FAIL' : 'WARN',
        'Brevo Email',
        `Brevo check returned HTTP ${brevo.statusCode || 'error'}: ${brevo.error || 'Verify API key'}`
      );
    }
  } catch (err) {
    record(strictBrevo ? 'FAIL' : 'WARN', 'Brevo Email', err.message);
  }

  // 5. Deployment artifact verification
  const deployArtifacts = [
    'render.yaml',
    'backend/.env.example',
    'frontend/.env.example',
    'frontend/vercel.json',
    'frontend/public/_redirects',
    'DEPLOYMENT_GUIDE.md',
  ];
  const missingArtifacts = deployArtifacts.filter((rel) => !fs.existsSync(path.join(ROOT_DIR, rel)));
  if (missingArtifacts.length === 0) {
    record('PASS', 'Deployment Artifacts', `All ${deployArtifacts.length} config/deployment files present`);
  } else {
    record('FAIL', 'Deployment Artifacts', `Missing files: ${missingArtifacts.join(', ')}`);
  }

  const distDir = path.join(ROOT_DIR, 'frontend', 'dist', 'index.html');
  if (fs.existsSync(distDir)) {
    record('PASS', 'Frontend Build Output', 'frontend/dist/index.html is built and ready');
  } else {
    record('WARN', 'Frontend Build Output', 'Run npm --prefix frontend run build to generate frontend/dist');
  }

  const failures = results.filter((r) => r.status === 'FAIL');
  const warnings = results.filter((r) => r.status === 'WARN');
  console.log(`\nSummary: ${results.length - failures.length - warnings.length} PASS, ${warnings.length} WARN, ${failures.length} FAIL`);

  await db.end().catch(() => {});
  process.exit(failures.length > 0 ? 1 : 0);
}

runChecks().catch(async (err) => {
  console.error('[FAIL] Readiness check crashed:', err.message);
  await db.end().catch(() => {});
  process.exit(1);
});
