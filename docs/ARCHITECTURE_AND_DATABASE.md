# Architecture, Roles, Workflows & Database Schema

## 1. System Architecture

AgriRent follows a decoupled client–server REST architecture:

1. **Presentation Layer (`frontend/`)**:
   - Single-Page Application built with React 19, Vite 8, Tailwind CSS v4, and React Router v7.
   - Route-level code splitting (`React.lazy` + `Suspense`) in `frontend/src/routes/AppRoutes.jsx` paired with Vite `manualChunks` (`vendor-react`, `vendor-icons`, `vendor-utils`) in `frontend/vite.config.js`.
   - Centralized Axios instance (`frontend/src/services/api.js`) attaches `Authorization: Bearer <token>` from localStorage (`agrirent_token`) and dispatches `agrirent:unauthorized` on HTTP `401` responses outside auth endpoints.
   - Four isolated role shells (`FarmerLayout`, `OwnerLayout`, `AreaAdminLayout`, `SuperAdminLayout`) protected by `ProtectedRoute` and backend role middleware.

2. **Application & Security Layer (`backend/`)**:
   - Express 5 server (`backend/server.js`) with `trust proxy` enabled for reverse-proxy deployments, `x-powered-by` disabled, CORS origin whitelist (`CORS_ORIGINS`), baseline HTTP security headers, and sliding-window in-memory rate limiters on auth and OTP routes.
   - Authentication middleware (`backend/middleware/authMiddleware.js`) verifies JWTs, checks token invalidation timestamps (`token_invalidated_before` and `password_changed_at`), handles automatic expiry of temporary suspensions, blocks `PENDING` / `SUSPENDED` / `BLOCKED` / `INACTIVE` accounts, and enriches `req.user` with role-specific profile IDs (`farmer_id`, `owner_id`, `area_admin_id`, `location_id`).
   - Background timeout scheduler (`backend/services/paymentTimeoutService.js` and `backend/services/mediaCleanupService.js`) executes every 60 seconds guarded by MySQL `GET_LOCK("agrirent_cron_lock", 0)` so multi-instance deployments do not duplicate cron side effects.

3. **Data & External Services Layer**:
   - MySQL relational database connected via `mysql2/promise` pool (`backend/db.js`).
   - Cloudinary (`backend/config/cloudinary.js`) handles image, video, and PDF evidence uploads via memory-buffered Multer (`backend/middleware/uploadMiddleware.js`, max 50 MB).
   - Brevo (`backend/services/emailService.js` + `backend/templates/*.html`) sends non-blocking transactional emails for OTPs, bookings, payments, refunds, inspections, disputes, and administrative actions.

---

## 2. User Roles & Permissions Matrix

| Capability | FARMER | OWNER | AREA_ADMIN | SUPER_ADMIN |
|---|---|---|---|---|
| Browse verified available equipment | Yes (also Public) | Yes (also Public) | Yes | Yes |
| Register publicly with Email OTP | Yes | Yes | No (Super Admin only) | No |
| Manage equipment listings & media | No | Own equipment only | Status/Verification in area | Platform-wide verify/status |
| Create booking request | Own bookings | No | Assisted for local farmer | No |
| Accept / Reject booking request | No | Own equipment only | No | No |
| Cancel booking | Own booking | No | Jurisdiction bookings | Platform-wide (`PENDING`/`ACCEPTED`) |
| Submit 20% advance payment ref | Own accepted booking | No | No | No |
| Verify / Reject advance payment | No | Own equipment bookings | No | No |
| Execute & confirm refund | Confirm / Dispute | Submit refund ref | Submit refund oversight | Submit / Decide in dispute |
| Stage 1 & 2 Inspection & Confirm | Confirm / Submit | Submit / Confirm | View area inspections | View all inspections |
| Investigate & escalate disputes | Upload evidence | Respond / Evidence | Notes / Evidence / Escalate | View dossier / Request evidence / Final decision |
| Suspend / Block / Reactivate users | No | No | **Prohibited** | Yes (with audit log) |
| Manage Locations / Categories / Area Admins | No | No | No | Yes |

---

## 3. MySQL Database Schema & Relationships (16 Tables, 33 Foreign Keys)

### Tables Overview
1. **`locations`** — Hierarchical administrative geography (`state`, `district`, `mandal`, `panchayat`, `village`).
2. **`users`** — Core identity and RBAC table (`id`, `full_name`, `phone`, `email`, `password_hash`, `role`, `status`, `token_invalidated_before`, `password_changed_at`, suspension metadata).
3. **`user_otps`** — Hashed 6-digit OTP records (`REGISTRATION`, `PASSWORD_RESET`) with 5-minute expiry and consumption tracking.
4. **`farmers`** — Farmer profiles (`user_id` → `users.id`, `location_id` → `locations.id`, `address`).
5. **`owners`** — Equipment owner profiles (`user_id` → `users.id`, `location_id` → `locations.id`, `verification_status`, `verified_by` → `users.id`, plus UPI/bank payout fields where configured).
6. **`area_admins`** — Jurisdiction assignment (`user_id` → `users.id`, `location_id` → `locations.id`).
7. **`equipment_categories`** — Active machinery categories (`name`, `description`, `status`).
8. **`equipment`** — Registered machinery (`owner_id` → `owners.id`, `location_id` → `locations.id`, `category_id` → `equipment_categories.id`, `verified_by` → `users.id`, `status`, `verification_status`, `price_per_day`, `price_per_hour`).
9. **`equipment_media`** — Cloudinary assets per listing (`equipment_id` → `equipment.id`, `uploaded_by` → `users.id`, `media_type`, `media_url`, `public_id`).
10. **`bookings`** — Rental reservations (`equipment_id` → `equipment.id`, `farmer_id` → `farmers.id`, `assisted_by_user_id` → `users.id`, rental dates, `total_amount`, `advance_amount`, `status`, `payment_deadline`, `payment_window_open`).
11. **`booking_payments`** — 20% advance transactions (`booking_id` → `bookings.id`, `payment_method` `UPI`/`BANK_TRANSFER`, `transaction_id`, `status`, refund deadlines, `refund_fine_amount`).
12. **`equipment_inspections`** — Stage 1 (`INITIAL`) and Stage 2 (`FINAL`) condition checklists and dual party confirmations (`booking_id` → `bookings.id`, `equipment_id` → `equipment.id`, `inspector_user_id` → `users.id`).
13. **`inspection_media`** — Inspection evidence media with 30-day retention cleanup (`booking_id` → `bookings.id`, `inspection_id` → `equipment_inspections.id`, `uploaded_by_user_id` → `users.id`).
14. **`refund_disputes`** — Complaints, condition disputes, and refund disputes (`payment_id` → `booking_payments.id`, `booking_id` → `bookings.id`, `assigned_area_admin_id` → `area_admins.id`, `raised_by_user_id`, `escalated_by_user_id`, `resolved_by_user_id` → `users.id`, category, notes, resolution).
15. **`dispute_evidence`** — Supporting photos, videos, and PDF documents (`dispute_id` → `refund_disputes.id`, `uploaded_by_user_id` → `users.id`, `evidence_type` `IMAGE`/`DOCUMENT`/`STATEMENT`).
16. **`dispute_audit_logs`** — Immutable administrative & disciplinary audit trail (`dispute_id` → `refund_disputes.id`, `performed_by_user_id` → `users.id`, `target_user_id`).

### Entity Relationship Diagram

```mermaid
erDiagram
  locations ||--o{ farmers : locates
  locations ||--o{ owners : locates
  locations ||--o{ area_admins : assigns
  locations ||--o{ equipment : hosts
  users ||--o| farmers : extends
  users ||--o| owners : extends
  users ||--o| area_admins : extends
  equipment_categories ||--o{ equipment : categorizes
  owners ||--o{ equipment : owns
  equipment ||--o{ equipment_media : has
  equipment ||--o{ bookings : reserves
  farmers ||--o{ bookings : requests
  bookings ||--o{ booking_payments : settles
  bookings ||--o{ equipment_inspections : inspects
  equipment_inspections ||--o{ inspection_media : attaches
  bookings ||--o{ refund_disputes : triggers
  booking_payments ||--o{ refund_disputes : references
  refund_disputes ||--o{ dispute_evidence : collects
  refund_disputes ||--o{ dispute_audit_logs : logs
```

---

## 4. Complete Application Workflows & Business Rules

### A. Booking & 20% Advance Payment Lifecycle
1. Farmer (or Area Admin creating an **Assisted Booking**) submits a rental request for verified equipment → `PENDING`.
2. Owner has **4 hours** (`checkBookingAcceptanceTimeouts`) to `ACCEPT` or `REJECT`.
3. On `ACCEPTED`, the system calculates **20% advance** (`advance_amount = 20% of total_amount`, **no security deposit**), opens a **6-hour** payment window (`payment_deadline`), and waits for the farmer to transfer outside AgriRent via `UPI` or `BANK_TRANSFER` and submit the transaction reference (`PAYMENT_PENDING`).
4. Owner verifies payment (`PAYMENT_VERIFIED`) → booking transitions to `CONFIRMED` and equipment to `BOOKED`.
   - Owner payment verification window: **2 hours + 12 hours admin grace period** (`checkPaymentVerificationTimeouts`).
5. On rejection or qualifying cancellation/timeout, refund deadline is **24 hours** (with **12-hour** admin escalation window).

### B. 2-Stage Equipment Inspection & Handover
1. **Stage 1 (`INITIAL`)**: Before field use, owner records initial condition checklist & evidence media; both owner and farmer confirm handover → booking becomes `IN_PROGRESS` and equipment becomes `IN_USE`.
2. **Stage 2 (`FINAL`)**: Upon return, return inspection records post-rental condition, damage notes, and after-rental media; both parties confirm completion → booking becomes `COMPLETED` and equipment returns to `AVAILABLE` (or `DAMAGED` / `MAINTENANCE` if reported).
3. Inspection media older than `INSPECTION_MEDIA_RETENTION_HOURS` (default `720` hours = 30 days) on closed bookings is cleaned up by `mediaCleanupService.js`.

### C. Complaints, Investigation & Super Admin Escalation
1. Farmers raise refund or condition disputes tied to a booking/payment (`OPEN`).
2. Jurisdiction Area Admin reviews inspection evidence, collects owner explanations, records investigation notes, and uploads supporting evidence (`UNDER_ADMIN_REVIEW`, `EVIDENCE_REQUESTED`).
3. Unresolved disputes past **48 hours** or manually escalated cases transition to `ESCALATED_TO_SUPER_ADMIN`.
4. Super Admin reviews the composite dossier, may remand for extra evidence, and issues the final binding decision (`RESOLVED` / `CLOSED`), triggering any follow-up refund or disciplinary user action.
