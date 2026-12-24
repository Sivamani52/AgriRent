# AgriRent API Reference

All API routes are mounted in `backend/server.js` under `/api` (plus root probe `GET /`). Protected routes expect `Authorization: Bearer <JWT>`.

---

## 1. System & Health Routes
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/` | Public | Basic API running banner |
| `GET` | `/api/health` | Public | Server health, uptime seconds, ISO timestamp |
| `GET` | `/api/db-check` | Public | Executes `SELECT 1 + 1 AS solution` against MySQL pool |

## 2. Authentication & Profile (`/api/auth/*`)
| Method | Endpoint | Access | Notes / Rate Limit |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | `authRateLimiter` (30 / 15m). `FARMER` & `OWNER` only |
| `POST` | `/api/auth/otp/send` | Public | `otpRateLimiter` (15 / 15m). Sends 6-digit registration OTP via Brevo |
| `POST` | `/api/auth/otp/verify` | Public | `otpRateLimiter`. Verifies OTP and activates account |
| `POST` | `/api/auth/login` | Public | `authRateLimiter`. Issues JWT & role profile metadata |
| `POST` | `/api/auth/logout` | Authenticated | Stateless JWT client logout acknowledgment |
| `GET` | `/api/auth/me` | Authenticated | Current user + role profile (`farmer_id`, `owner_id`, `area_admin_id`) |
| `PUT` | `/api/auth/profile` | Authenticated | Updates allowed profile & location fields |
| `POST` | `/api/auth/change-password` | Authenticated | `authRateLimiter`. Updates password & sets `token_invalidated_before` |
| `POST` | `/api/auth/password-reset/request` | Public | `otpRateLimiter`. Generic confirmation response |
| `POST` | `/api/auth/password-reset/verify` | Public | `otpRateLimiter` |
| `POST` | `/api/auth/password-reset/reset` | Public | `otpRateLimiter`. Resets password & invalidates older JWTs |

## 3. Locations & Equipment Categories
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/locations` | Public | Filter by `state`, `district`, `mandal`, `panchayat`, `village`, `search`, paginated |
| `GET` | `/api/locations/:locationId` | Public | Single location record |
| `POST` | `/api/locations` | `SUPER_ADMIN` | Create location |
| `PUT` | `/api/locations/:locationId` | `SUPER_ADMIN` | Update location |
| `DELETE` | `/api/locations/:locationId` | `SUPER_ADMIN` | Delete location |
| `GET` | `/api/equipment-categories` | Public | List categories (`?status=ACTIVE`) |
| `GET` | `/api/equipment-categories/:categoryId` | Public | Single category details |
| `POST` | `/api/equipment-categories` | `SUPER_ADMIN` | Create category |
| `PUT` / `PATCH` | `/api/equipment-categories/:categoryId` | `SUPER_ADMIN` | Update category |
| `DELETE` | `/api/equipment-categories/:categoryId` | `SUPER_ADMIN` | Delete/deactivate category |

## 4. Equipment & Media (`/api/equipment/*`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/equipment/search` | Public | Search verified equipment by `name`, `category_id`, `district`, `max_price_per_day` |
| `GET` | `/api/equipment` | Public | Browse verified available equipment |
| `GET` | `/api/equipment/:equipmentId` | Public / Auth | Owner email/phone returned only when valid Bearer JWT is verified |
| `GET` | `/api/equipment/admin/pending` | `AREA_ADMIN`, `SUPER_ADMIN` | Verification queue (area-scoped for Area Admin) |
| `GET` | `/api/equipment/owner/:ownerId` | `OWNER`, `AREA_ADMIN`, `SUPER_ADMIN` | Owner fleet listings |
| `POST` | `/api/equipment` | `OWNER` | Register machinery (`verification_status` starts `PENDING`) |
| `PUT` | `/api/equipment/:equipmentId` | `OWNER` | Edit permitted machinery fields |
| `DELETE` | `/api/equipment/:equipmentId` | `OWNER` | Remove permitted equipment |
| `PATCH` | `/api/equipment/:equipmentId/status` | `OWNER`, `AREA_ADMIN`, `SUPER_ADMIN` | Update equipment operational status |
| `PATCH` | `/api/equipment/:equipmentId/verification` (alias `/verify`) | `AREA_ADMIN`, `SUPER_ADMIN` | Approve (`VERIFIED`) or reject (`REJECTED`) equipment |
| `GET` | `/api/equipment/:equipmentId/media` | Public | List Cloudinary media for equipment |
| `POST` | `/api/equipment/:equipmentId/media` | `OWNER` | Multer `upload.single("media")` → Cloudinary `agrirent/equipment` |
| `GET` | `/api/equipment/owner/:ownerId/media` | `OWNER`, `AREA_ADMIN`, `SUPER_ADMIN` | Owner equipment media |
| `DELETE` | `/api/equipment/:equipmentId/media/:mediaId` | `OWNER`, `AREA_ADMIN`, `SUPER_ADMIN` | Delete Cloudinary asset & DB record |

## 5. Bookings (`/api/bookings/*`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/bookings` | `FARMER`, `AREA_ADMIN` | Create direct or Area Admin assisted booking (`PENDING`) |
| `GET` | `/api/bookings` | `AREA_ADMIN`, `SUPER_ADMIN` | Paginated regional (Area Admin) or platform (Super Admin) bookings |
| `GET` | `/api/bookings/:bookingId` | Authenticated (involved/admin) | Booking detail record |
| `GET` | `/api/bookings/farmer/:farmerId` | `FARMER`, `AREA_ADMIN`, `SUPER_ADMIN` | Farmer bookings |
| `GET` | `/api/bookings/owner/:ownerId` | `OWNER`, `AREA_ADMIN`, `SUPER_ADMIN` | Owner equipment bookings |
| `PATCH` | `/api/bookings/:bookingId/accept` | `OWNER` | Accept request & open 6h 20% advance window |
| `PATCH` | `/api/bookings/:bookingId/reject` | `OWNER` | Reject pending booking request |
| `PATCH` | `/api/bookings/:bookingId/cancel` | `FARMER`, `AREA_ADMIN`, `SUPER_ADMIN` | Cancel booking & trigger refund eligibility where applicable |

## 6. Payments & Refunds (`/api/payments/*`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/payments` | `FARMER` | Submit 20% advance payment ref (`UPI` or `BANK_TRANSFER`) |
| `GET` | `/api/payments/farmer` | `FARMER` | Farmer payment history |
| `GET` | `/api/payments/owner` | `OWNER` | Owner booking payment submissions |
| `GET` | `/api/payments/refunds` | `OWNER`, `FARMER`, `AREA_ADMIN`, `SUPER_ADMIN` | Role-scoped refunds tracking |
| `GET` | `/api/payments/booking/:bookingId` | Authenticated (involved/admin) | Payments for a specific booking |
| `GET` | `/api/payments/:paymentId` | Authenticated (involved/admin) | Single payment record |
| `PATCH` | `/api/payments/:paymentId/verify` | `OWNER` | Verify advance payment → `CONFIRMED` |
| `PATCH` | `/api/payments/:paymentId/reject` | `OWNER` | Reject payment with reason |
| `PATCH` | `/api/payments/:paymentId/refund` | `OWNER`, `AREA_ADMIN`, `SUPER_ADMIN` | Record refund transaction reference |
| `PATCH` | `/api/payments/:paymentId/refund/confirm` | `FARMER` | Confirm refund receipt |
| `PATCH` | `/api/payments/:paymentId/refund/dispute` | `FARMER` | Raise complaint/dispute into `refund_disputes` |

## 7. Rental Inspections & Handover (`/api/bookings/:bookingId/inspections/*`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/bookings/:bookingId/inspections/initial` | `OWNER`, `FARMER` | Upload up to 5 media files (`upload.array("media", 5)`) + Stage 1 checklist |
| `PATCH` | `/api/bookings/:bookingId/inspections/initial/confirm` | `OWNER`, `FARMER` | Confirm Stage 1 handover (`IN_PROGRESS`) |
| `GET` | `/api/bookings/:bookingId/inspections/initial` | `OWNER`, `FARMER`, `AREA_ADMIN`, `SUPER_ADMIN` | Stage 1 inspection details & media |
| `POST` | `/api/bookings/:bookingId/inspections/final` | `OWNER`, `FARMER` | Upload up to 5 media files + Stage 2 return checklist |
| `PATCH` | `/api/bookings/:bookingId/inspections/final/confirm` | `OWNER`, `FARMER` | Confirm Stage 2 completion (`COMPLETED`) |
| `GET` | `/api/bookings/:bookingId/inspections/final` | `OWNER`, `FARMER`, `AREA_ADMIN`, `SUPER_ADMIN` | Stage 2 inspection details & media |
| `GET` | `/api/bookings/:bookingId/inspections` | `OWNER`, `FARMER`, `AREA_ADMIN`, `SUPER_ADMIN` | Combined Stage 1 + Stage 2 comparison history |

## 8. Complaints, Disputes & Administration (`/api/admin/*`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/admin/refund-disputes` | `AREA_ADMIN`, `SUPER_ADMIN` | List disputes (`?status=...`), location-scoped for Area Admin |
| `PUT` | `/api/admin/disputes/:disputeId/investigation` | `AREA_ADMIN`, `SUPER_ADMIN` | Update investigation notes, findings, recommendations |
| `POST` | `/api/admin/disputes/:disputeId/evidence` | `AREA_ADMIN`, `SUPER_ADMIN`, `OWNER`, `FARMER` | Multer `uploadDocument.array("evidence", 5)` (images, videos, PDFs) |
| `POST` | `/api/admin/disputes/:disputeId/escalate` | `AREA_ADMIN` | Escalate unresolved dispute to Super Admin |
| `GET` | `/api/admin/farmers/search` | `AREA_ADMIN`, `SUPER_ADMIN` | Search local/platform farmers (`?q=...`) |
| `GET` | `/api/admin/super/disputes` | `SUPER_ADMIN` | Platform-wide disputes dashboard |
| `GET` | `/api/admin/super/disputes/:disputeId` | `SUPER_ADMIN` | Composite dispute dossier (booking, payment, inspections, evidence, logs) |
| `POST` | `/api/admin/super/disputes/:disputeId/request-evidence` | `SUPER_ADMIN` | Remand to Area Admin / request additional evidence |
| `POST` | `/api/admin/super/disputes/:disputeId/decide` (alias `/decision`) | `SUPER_ADMIN` | Final binding dispute decision & closure |
| `POST` | `/api/admin/super/users/:userId/account-action` | `SUPER_ADMIN` | Warn, suspend, permanently block, or reactivate user |
| `GET` | `/api/admin/super/users/:userId/audit-history` | `SUPER_ADMIN` | User disciplinary & dispute audit trail |
| `POST` | `/api/admin/super/area-admins` | `SUPER_ADMIN` | Create Area Admin assigned to a location |
| `GET` | `/api/admin/super/area-admins` | `SUPER_ADMIN` | List Area Admins |
| `PATCH` | `/api/admin/super/area-admins/:areaAdminId/location` | `SUPER_ADMIN` | Reassign Area Admin jurisdiction |
| `GET` | `/api/admin/super/users` | `SUPER_ADMIN` | Search & paginate all users (`role`, `status`, `location_id`, `search`) |
