# AgriRent – Production Deployment & Operations Guide

This guide covers everything required to deploy the existing **AgriRent** full-stack platform (React + Vite frontend, Node.js + Express backend, MySQL database, Cloudinary media storage, and Brevo transactional email) safely in production without modifying core application architecture.

---

## 1. Prerequisites

- **Runtime**: Node.js v18+ or v20 LTS and npm v9+
- **Database**: MySQL 8.x (local or managed cloud MySQL with TLS/SSL support)
- **External Services**:
  - **Cloudinary** account for equipment, pickup/handover inspection, dispute, and profile media (`agrirent/*` folders)
  - **Brevo (formerly Sendinblue)** account for transactional OTP, booking, payment, dispute, and assistance emails
- **Hosting Targets**:
  - **Frontend**: Any static SPA host (Vercel, Netlify, Cloudflare Pages, Nginx, S3+CloudFront)
  - **Backend**: Any Node.js host with persistent outbound HTTPS & MySQL connectivity (Render, Railway, Cloud Run, AWS EC2 / VPS, DigitalOcean App Platform)

---

## 2. Database Setup, SSL & Safe Backups (MySQL)

### 2.1 Initialize or Migrate Existing Schema
1. Provision a MySQL 8.x database named `agrirent` (or your chosen `DB_NAME`).
2. Apply existing schema / migration scripts in `backend/sql/` in order if setting up a fresh empty database.
3. Verify schema readiness and optionally seed reference locations & equipment categories safely (idempotent, never overwrites existing records):
   ```bash
   node backend/scripts/seedDemoData.js --dry-run
   ```
   > **Important**: Never run development user seeders with default passwords in production. Create your production `SUPER_ADMIN` securely and never store real user credentials inside Git.

### 2.2 Enable Managed Cloud MySQL SSL
`backend/db.js` supports optional MySQL TLS connections via environment variables:
```env
DB_SSL=true
DB_SSL_REJECT_UNAUTHORIZED=true
DB_CONNECTION_LIMIT=10
```
Set `DB_SSL_REJECT_UNAUTHORIZED=false` only if your cloud database uses a self-signed certificate without a custom CA bundle.

### 2.3 Database Backup & Restore Commands
Create a compressed pre-deployment backup before any schema update or cutover:
```bash
mysqldump --single-transaction --routines --triggers -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p <DB_NAME> > agrirent_backup_$(date +%Y%m%d_%H%M%S).sql
```
Restore if rollback is required:
```bash
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p <DB_NAME> < agrirent_backup_YYYYMMDD_HHMMSS.sql
```

---

## 3. Environment Variables Reference

> **Security Rule**: Never commit `.env` files, real API keys, database passwords, or JWT secrets to Git. Only commit `.env.example` templates.

### 3.1 Backend (`backend/.env` — template: `backend/.env.example`)
| Variable | Required | Production Recommendation |
|---|---|---|
| `NODE_ENV` | **Yes** | `production` (suppresses stack traces in error responses) |
| `PORT` | Optional | Hosting port (default `5000`) |
| `CORS_ORIGINS` | **Yes** | Exact comma-separated frontend URLs, e.g. `https://agrirent.vercel.app,https://www.yourdomain.com` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | **Yes** | Managed MySQL host, port, user, password, and schema name |
| `DB_CONNECTION_LIMIT` | Optional | Connection pool size (default `10`) |
| `DB_SSL`, `DB_SSL_REJECT_UNAUTHORIZED` | Managed DB | `DB_SSL=true` for cloud MySQL |
| `JWT_SECRET` | **Yes** | Cryptographically random 64+ character secret (`openssl rand -hex 32`) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | **Yes** | From Cloudinary Dashboard → Programmable Media → API Keys |
| `BREVO_API_KEY` | **Yes** | Brevo v3 API key (`xkeysib-...`) |
| `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | **Yes** | Verified sender email/domain in Brevo & display name (`AgriRent`) |
| `INSPECTION_MEDIA_RETENTION_HOURS` | Optional | Default `720` (30 days) |
| `INSPECTION_MEDIA_BATCH_LIMIT` | Optional | Default `50` items per cleanup cycle |
| `DISABLE_SCHEDULER` | Multi-instance | Set `"true"` on secondary replicas so only one instance runs the 60s timeout/cleanup cron |

### 3.2 Frontend (`frontend/.env` — template: `frontend/.env.example`)
| Variable | Required | Description |
|---|---|---|
| `VITE_API_BASE_URL` | **Yes** | Public HTTPS URL of your deployed backend without `/api` suffix (e.g., `https://api.yourdomain.com`) |

---

## 4. Backend Deployment

1. Install dependencies inside `backend/`:
   ```bash
   cd backend
   npm ci --omit=dev
   ```
2. Ensure `backend/server.js` runs behind your platform's TLS reverse proxy (`app.set("trust proxy", 1)` is already configured so rate limiting and IP checks work behind load balancers).
3. Start the server:
   ```bash
   npm start
   ```
4. **Health Check Verification**: Configure your host's readiness probe to hit:
   - `GET /api/health` → Returns HTTP `200` when MySQL responds to `SELECT 1` along with sanitized configuration flags (`database`, `cloudinaryConfigured`, `brevoConfigured`, `environment`, `uptimeSeconds`, `timestamp`), or HTTP `503` if MySQL is unreachable.
   - `GET /api/db-check` → Confirms live pool query execution.
5. **Graceful Shutdown**: `backend/server.js` traps `SIGINT` and `SIGTERM`, clears the 60-second maintenance interval, closes active HTTP connections, and drains the MySQL connection pool cleanly.

---

## 5. Frontend Build & SPA Deployment

1. Set `VITE_API_BASE_URL` to your deployed HTTPS backend URL before building (Vite bakes `VITE_*` variables into the static bundle at build time).
2. Run lint & production build:
   ```bash
   cd frontend
   npm ci
   npm run lint
   npm run build
   ```
   Output files are written to `frontend/dist/`.
3. **SPA Deep-Link Routing Fallbacks**: Refreshing nested routes such as `/farmer/equipment`, `/owner/my-equipment`, or `/super-admin/dashboard` requires rewrite rules pointing unknown paths to `/index.html`:
   - **Vercel**: Already configured in `frontend/vercel.json` (`"rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]`).
   - **Netlify / Cloudflare Pages**: Already configured in `frontend/public/_redirects` (`/* /index.html 200`).
   - **Nginx / VPS**: Use `try_files $uri $uri/ /index.html;` inside your `server {}` location block.

---

## 6. Brevo Email Configuration & Resolving `HTTP 401` IP Restriction

AgriRent dispatches 16+ transactional email templates (OTPs, welcome, booking lifecycle, manual payment updates, pickup address change alerts, equipment verification, assistance requests, disputes, and account actions) via `backend/services/emailService.js` (`@getbrevo/brevo`).

### Why `HTTP 401` Occurs on Unregistered Hosts
If your backend logs:
> `[Brevo Email Error 401] Server outbound IP is not authorized in Brevo (Security -> Authorised IPs)`

Brevo's account-level IP allowlist is active and blocks requests coming from any unrecognised outbound IP address.

### Resolution Steps (Required in Brevo Dashboard)
1. Sign in to **Brevo** → navigate to **Security → Authorised IPs** (`https://app.brevo.com/security/authorised_ips`).
2. **Option A (Recommended for static outbound IPs / VPS / NAT Gateway)**: Click **Add a new IP**, enter your deployed backend's static outbound IPv4/IPv6 address (or CIDR block), and save.
3. **Option B (Dynamic Cloud PaaS IPs such as standard Render/Railway tiers)**: Disable **Authorised IPs** filtering in Brevo Security if your host rotates outbound IPs frequently, and protect your `BREVO_API_KEY` solely via host environment secrets.
4. Navigate to **Senders, Domains & Dedicated IPs** and verify the domain/address configured in `BREVO_SENDER_EMAIL` (configure SPF, DKIM, and DMARC DNS records for reliable inbox delivery and to avoid spam folders).
5. **Non-Blocking Failure Handling**: Even if Brevo is temporarily unreachable or returns `401`, AgriRent retries transient `429`/`5xx`/network errors automatically with backoff, logs `status: 'FAILED'` without faking success, and keeps bookings, OTP/DB records, and payments functioning without crashing the API.

---

## 7. Cloudinary Media Setup

1. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `backend/.env`.
2. On startup (`backend/config/cloudinary.js`), AgriRent pings Cloudinary and logs connection status.
3. Configured upload constraints (`backend/middleware/uploadMiddleware.js`):
   - Maximum file size: **50 MB** per asset
   - Allowed media types: Images (`image/jpeg`, `image/png`, `image/webp`) and Videos (`video/mp4`, `video/quicktime`, `video/webm`)
   - Storage folders: `agrirent/equipment`, `agrirent/inspections`, `agrirent/disputes`, `agrirent/profiles`
   - Automatic rollback deletes orphaned Cloudinary uploads if the subsequent MySQL write fails.

---

## 8. Custom Domains, HTTPS & Security Hardening

- **Strict `CORS_ORIGINS`**: Always list exact `https://` frontend domain(s) in `CORS_ORIGINS`. Never use `*` in production when credentials/Authorization headers are enabled.
- **Security Headers**: `securityMiddleware.js` enforces `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-site`, and disables `X-Powered-By`.
- **Rate Limiting**: Built-in IP rate limiters protect `/api/auth/*`, `/api/auth/otp`, `/api/auth/password-reset`, `/api/contact`, `/api/bookings`, and `/api/payments`.
- **Role-Based Access Control (RBAC)**: Every protected route enforces `authenticate` + `authorizeRoles(...)` strictly on the backend (`FARMER`, `OWNER`, `AREA_ADMIN`, `SUPER_ADMIN`).

---

## 9. Post-Deployment Verification Checklist

Run these checks immediately after deploying:
1. `GET https://your-api-domain/api/health` returns `200 OK` with `"database": "connected"`, `"cloudinaryConfigured": true`, `"brevoConfigured": true`.
2. Open the frontend URL → confirm zero console errors and zero mixed-content warnings.
3. Navigate to a deep route (e.g., `/login` or `/farmer/equipment`) and press browser **Refresh (F5)** → confirm `200 OK` (no `404 Not Found`).
4. Sign in with a test account for each role (`FARMER`, `OWNER`, `AREA_ADMIN`, `SUPER_ADMIN`) and confirm role isolation (e.g., `AREA_ADMIN` receives `403 Forbidden` on Super Admin endpoints).
5. Upload a sample equipment image and verify it renders from `res.cloudinary.com`, then delete the test asset cleanly.
6. Trigger a registration OTP or password reset OTP email and verify Brevo acceptance + inbox receipt.
7. Verify a request from an unauthorized origin is rejected by CORS (`403`).

---

## 10. Common Deployment Errors & Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| Brevo returns `HTTP 401` (`unrecognised IP`) | Server outbound IP not allowlisted | Add server IP in Brevo `Security -> Authorised IPs` or disable IP allowlist |
| Browser shows `CORS policy blocked origin` (`403`) | Frontend URL missing from `CORS_ORIGINS` | Add exact `https://...` origin (no trailing slash) to backend `CORS_ORIGINS` |
| Backend exits / `/api/health` returns `503` | Wrong MySQL host/credentials or SSL required | Check `DB_HOST`/`DB_PORT`/`DB_PASSWORD` and set `DB_SSL=true` for cloud MySQL |
| Refreshing `/farmer/bookings` gives `404` | Host lacks SPA rewrite rule | Deploy `frontend/vercel.json`, `frontend/public/_redirects`, or Nginx `try_files` |
| Mixed-content error or failed API requests | `VITE_API_BASE_URL` missing or `http://` | Set `VITE_API_BASE_URL=https://...` and re-run `npm run build` |
| Image/video upload fails with `400` or `500` | File > 50 MB, unsupported MIME type, or bad Cloudinary key | Verify image/video format <= 50 MB and `CLOUDINARY_*` env vars |

---

## 11. Included Deployment Blueprint & Pre-Flight Script

- **Render Blueprint (`render.yaml`)**: Defines `agrirent-api` (Node web service in `backend/`, `healthCheckPath: /api/health`) and `agrirent-web` (Static Site in `frontend/`, SPA rewrite `/* -> /index.html`). Connect the repository in Render → **Blueprints** and fill the `sync: false` secrets.
- **Automated Pre-Flight Check (`npm --prefix backend run deploy:check`)**: Verifies required environment variables, JWT secret length, `CORS_ORIGINS` policy, MySQL schema connectivity, live Cloudinary API ping, Brevo API/IP diagnostics, and presence of deployment files before deploying (`--prod` enforces strict production `NODE_ENV`/`CORS_ORIGINS` rules).
