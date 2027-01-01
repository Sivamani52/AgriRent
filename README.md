# AgriRent — Agricultural Equipment Rental Platform

AgriRent is a full-stack web platform connecting farmers with agricultural equipment owners for verified, transparent machinery rentals backed by 2-stage equipment inspection, 20% advance payment verification, regional Area Administrator facilitation, and Super Administrator dispute governance.

---

## Key Features by Role

- **Public Website**: Platform overview, 8 equipment category showcases, how-it-works guides for farmers and owners, Area Administrator support model, FAQ accordion, and contact section.
- **Farmer**: Email OTP registration/login, profile & District/Mandal/Village location management, verified equipment discovery with filters/sorting/pagination, booking requests, 20% advance UPI/Bank Transfer reference submission, Stage 1 handover & Stage 2 return inspection confirmations, refund tracking, and dispute raising.
- **Equipment Owner**: Equipment listing with Cloudinary photo/video uploads (`agrirent/equipment`), availability management (`AVAILABLE`, `BOOKED`, `IN_USE`, `MAINTENANCE`, `DAMAGED`, `UNDER_INSPECTION`), booking accept/reject decisions, 20% advance payment verification/rejection, Stage 1 & Stage 2 rental inspection submission, refund execution, and dispute responses.
- **Area Administrator**: Jurisdiction-scoped dashboard, local farmer/owner directory, equipment verification (`PENDING` → `VERIFIED` / `REJECTED`), assisted bookings for farmers without smartphones, booking monitoring, payment/refund oversight, complaint investigation, evidence uploads, and escalation to Super Admin.
- **Super Administrator**: Platform-wide metrics, user governance (warning, suspension, permanent block, reactivation with audit history), Area Admin creation & area assignment, platform equipment/booking management, escalated dispute dossier review, remand for additional evidence, and binding final dispute decisions.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, React Router v7, Axios, Lucide React, React Hot Toast |
| **Backend** | Node.js (ES Modules), Express 5, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, Multer v2 |
| **Database** | MySQL (`mysql2/promise` connection pool, 16 normalized tables, 33 foreign keys) |
| **External Services** | Cloudinary (equipment, inspection, and dispute evidence media), Brevo (`@getbrevo/brevo` transactional emails) |

---

## High-Level System Architecture

```mermaid
flowchart LR
  User["Browser Client (React 19 + Vite + Tailwind v4)"] -->|"HTTPS / REST + Bearer JWT"| API["Express 5 API Server (backend/server.js)"]
  API --> AuthMW["Security Headers, CORS, Rate Limiters, JWT & RBAC Middleware"]
  AuthMW --> Controllers["Domain Controllers (11 Modules)"]
  Controllers -->|"mysql2 Pool"| MySQL[("MySQL Database (16 Tables)")]
  Controllers -->|"Multer 50MB Upload"| Cloudinary["Cloudinary Media Storage"]
  Controllers -->|"Non-blocking Transactional Mail"| Brevo["Brevo Email API"]
  API --> Cron["60s Scheduler (GET_LOCK Timeouts & Retention Cleanup)"]
  Cron --> MySQL
  Cron --> Cloudinary
```

---

## Repository Structure

```text
AgriRent/
├── .env.example                 # Root setup guide & demo role accounts reference
├── docs/
│   ├── ARCHITECTURE_AND_DATABASE.md
│   ├── API_REFERENCE.md
│   └── SETUP_DEPLOYMENT_AND_TESTING.md
├── backend/
│   ├── config/                  # env.js, db.js, cloudinary.js
│   ├── controllers/             # 11 REST API controllers
│   ├── middleware/              # authMiddleware.js, securityMiddleware.js, uploadMiddleware.js
│   ├── routes/                  # 10 Express route modules mounted under /api
│   ├── scripts/
│   │   └── seedDemoData.js      # Safe non-destructive seed helper (--dry-run supported)
│   ├── services/                # emailService, notificationService, paymentTimeoutService, mediaCleanupService
│   ├── templates/               # HTML transactional email templates (Brevo)
│   ├── utils/                   # responseHelper.js
│   ├── db.js                    # mysql2 pool initialization
│   ├── server.js                # Express app, cron lock scheduler, graceful shutdown
│   └── .env.example
└── frontend/
    ├── public/
    │   ├── _redirects           # SPA fallback for static hosts
    │   ├── favicon.svg
    │   └── icons.svg
    ├── src/
    │   ├── components/          # Reusable UI (common, public, farmer, owner, inspections, disputes, payments, profile, notifications)
    │   ├── context/             # AuthProvider & NotificationProvider
    │   ├── hooks/               # useAuth, useNotifications
    │   ├── layouts/             # PublicLayout, AuthLayout, FarmerLayout, OwnerLayout, AreaAdminLayout, SuperAdminLayout
    │   ├── pages/               # Code-split pages across public, auth, 4 portals, payments, inspections, disputes, notifications, profile
    │   ├── routes/              # AppRoutes (React.lazy + Suspense), ProtectedRoute, PublicOnlyRoute
    │   ├── services/            # Axios client (api.js) & 11 domain service modules
    │   └── index.css            # Tailwind v4 design tokens & overflow guards
    ├── index.html
    ├── vercel.json              # Vercel SPA routing fallback
    ├── vite.config.js           # Vite + vendor chunk splitting
    └── .env.example
```

---

## Quick Start

### 1. Prerequisites
- Node.js 18+ and npm
- MySQL 8+ with the `agrirent` schema loaded
- Cloudinary account (for media uploads) and Brevo account (for live email OTP delivery)

### 2. Configure Environment Variables
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Populate MySQL credentials, `JWT_SECRET`, Cloudinary keys, and Brevo keys in `backend/.env`, and verify `VITE_API_BASE_URL=http://localhost:5000` in `frontend/.env`.

### 3. Install & Start Backend
```bash
cd backend
npm install
npm run dev    # development (nodemon)
# or: npm start  # production (node server.js)
```
Health check: `GET http://localhost:5000/api/health` and `GET http://localhost:5000/api/db-check`.
Pre-flight readiness check: `npm run deploy:check`.

### 4. Install & Start Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 5. Optional Safe Seed Helper
Inspect or insert missing baseline locations, categories, and `.env` demo accounts without modifying existing rows:
```bash
node backend/scripts/seedDemoData.js --dry-run
```

---

## Detailed Documentation

- **[Architecture, Roles, Workflows & Database Schema](docs/ARCHITECTURE_AND_DATABASE.md)**
- **[Complete API Endpoint Reference](docs/API_REFERENCE.md)**
- **[Setup, Environment Variables, Testing, Deployment & Future Enhancements](docs/SETUP_DEPLOYMENT_AND_TESTING.md)**
