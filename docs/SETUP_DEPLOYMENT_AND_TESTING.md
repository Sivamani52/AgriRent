# Setup, Environment Variables, Testing & Deployment Guide

## 1. Environment Variables Guide

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Recommended | `development` locally; `production` when deployed (hides 5xx stack details) |
| `PORT` | Optional | HTTP port (default `5000`) |
| `CORS_ORIGINS` | Production | Comma-separated allowed frontend URLs (defaults locally to `localhost:3000`, `5173`, `4173`) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | **Yes** | MySQL connection parameters (`agrirent` schema) |
| `JWT_SECRET` | **Yes** | High-entropy secret key for signing JWTs |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | **Yes** | Cloudinary media upload credentials (`agrirent/*` folders) |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | For email | Brevo transactional email configuration |
| `INSPECTION_MEDIA_RETENTION_HOURS`, `INSPECTION_MEDIA_BATCH_LIMIT` | Optional | Automated cleanup policy (default `720` hours / `50` items per batch) |
| `DISABLE_SCHEDULER` | Optional | Set `"true"` in multi-worker read/test instances if cron scheduler is isolated elsewhere |
| `RATE_LIMIT_MAX_OVERRIDE` | Testing only | Overrides auth/OTP rate limit window cap during automated regression suites |

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:

| Variable | Required | Description |
|---|---|---|
| `VITE_API_BASE_URL` | **Yes** | Backend base URL without trailing slash (e.g., `http://localhost:5000` or `https://api.yourdomain.com`; Axios appends `/api` automatically) |

---

## 2. Production Build & Verification Commands

### Frontend Lint & Build
```bash
cd frontend
npm run lint
npm run build
```
Vite splits routes lazily via `React.lazy` + `Suspense` (`frontend/src/routes/AppRoutes.jsx`) and groups shared runtime dependencies into `vendor-react`, `vendor-icons`, and `vendor-utils` (`frontend/vite.config.js`).

### Backend Health & Role-Based Integration Suites
1. Verify health & DB connection:
   - `GET /api/health` → `200 OK`
   - `GET /api/db-check` → `200 OK` (`solution: 2`)
2. Run database schema & integrity audit:
   ```bash
   node scratch/inspect_db.mjs
   ```
3. Run safe idempotent seed dry-run:
   ```bash
   node backend/scripts/seedDemoData.js --dry-run
   ```
4. Run automated end-to-end backend & workflow verification suites against a running backend server:
   - `backend/test_all_fixes.js` (`npm test` in `backend/`)
   - `scratch/test_qa_complete.mjs`
   - `scratch/test_level7_area_admin.js`
   - `scratch/test_level8_super_admin.js`
   - `scratch/test_level9_payments.js`
   - `scratch/test_level10_inspections.mjs`
   - `scratch/test_level11_disputes.mjs`
   - `scratch/test_level12_notifications.mjs`

---

## 3. Deployment Checklist

### Frontend Deployment (Vercel / Netlify / Static Host)
1. Build command: `npm run build` (output directory: `frontend/dist`).
2. Set environment variable `VITE_API_BASE_URL` to your deployed HTTPS backend URL.
3. SPA routing fallbacks are included for direct deep-link refreshes:
   - `frontend/vercel.json` (rewrites `/(.*)` to `/index.html`)
   - `frontend/public/_redirects` (`/* /index.html 200`)

### Backend Deployment (Render / Railway / VPS / Cloud Run)
1. Start command: `npm start` inside `backend/`.
2. Set `NODE_ENV=production` and configure `CORS_ORIGINS` with your exact frontend origin(s).
3. Ensure the deployment IP (or NAT gateway) is authorized under **Brevo Security → Authorised IPs** if IP filtering is active on your Brevo account.
4. `backend/server.js` configures `app.set("trust proxy", 1)` for accurate rate-limiter IPs behind load balancers, and listens to `SIGINT`/`SIGTERM` to close HTTP connections and the MySQL pool gracefully.
5. Verify Cloudinary API credentials and upload limits (`50 MB` per file in `uploadMiddleware.js`).

---

## 4. Future Enhancements

1. **Automated Payout / Payment Gateway Webhook Integration**: Connect verified UPI/bank settlement webhooks alongside the existing offline advance confirmation flow once merchant KYC is enabled.
2. **Dedicated Persistent Notification & Activity Table**: Add a server-persisted `user_notifications` table with server-side unread counters/pagination to complement the current cross-module live feed aggregation (`notificationFeedService.js`).
3. **Multilingual Localization (Telugu / Hindi / English)**: Add i18n language switching tailored to rural farmers across regional districts.
4. **Offline-First Assisted Booking Sync**: Support Progressive Web App caching for Area Administrators operating in low-connectivity villages.
5. **Owner Bank/UPI Account Profile Fields & Verification**: Extend owner onboarding verification with validated UPI VPA / IFSC payout detail fields stored and masked cleanly in MySQL.
