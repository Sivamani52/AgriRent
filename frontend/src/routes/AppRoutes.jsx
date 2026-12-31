import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import LoadingSpinner from '../components/common/LoadingSpinner'
import PublicLayout from '../layouts/PublicLayout'
import AuthLayout from '../layouts/AuthLayout'
import ProtectedRoute from './ProtectedRoute'
import PublicOnlyRoute from './PublicOnlyRoute'
import Home from '../pages/public/Home'
import AccessDenied from '../pages/public/AccessDenied'

// Lazy-loaded Portal Layouts
const FarmerLayout = lazy(() => import('../layouts/FarmerLayout'))
const OwnerLayout = lazy(() => import('../layouts/OwnerLayout'))
const AreaAdminLayout = lazy(() => import('../layouts/AreaAdminLayout'))
const SuperAdminLayout = lazy(() => import('../layouts/SuperAdminLayout'))

// Lazy-loaded Public Pages
const Help = lazy(() => import('../pages/public/Help'))
const Terms = lazy(() => import('../pages/public/Terms'))
const Privacy = lazy(() => import('../pages/public/Privacy'))
const NotFound = lazy(() => import('../pages/public/NotFound'))

// Lazy-loaded Authentication Pages
const Login = lazy(() => import('../pages/auth/Login'))
const Register = lazy(() => import('../pages/auth/Register'))
const VerifyOTP = lazy(() => import('../pages/auth/VerifyOTP'))
const ForgotPassword = lazy(() => import('../pages/auth/ForgotPassword'))
const ResetPassword = lazy(() => import('../pages/auth/ResetPassword'))
const AreaAdminApplicationStatus = lazy(() => import('../pages/auth/AreaAdminApplicationStatus'))

// Lazy-loaded Farmer Portal (Level 5)
const FarmerDashboard = lazy(() => import('../pages/farmer/FarmerDashboard'))
const FindEquipment = lazy(() => import('../pages/farmer/FindEquipment'))
const EquipmentDetails = lazy(() => import('../pages/farmer/EquipmentDetails'))
const FarmerBookings = lazy(() => import('../pages/farmer/FarmerBookings'))

// Lazy-loaded Equipment Owner Portal (Level 6)
const OwnerDashboard = lazy(() => import('../pages/owner/OwnerDashboard'))
const MyEquipment = lazy(() => import('../pages/owner/MyEquipment'))
const AddEquipment = lazy(() => import('../pages/owner/AddEquipment'))
const EditEquipment = lazy(() => import('../pages/owner/EditEquipment'))
const OwnerBookings = lazy(() => import('../pages/owner/OwnerBookings'))

// Lazy-loaded Area Administrator Portal (Level 7)
const AreaAdminDashboard = lazy(() => import('../pages/area-admin/AreaAdminDashboard'))
const FarmerManagement = lazy(() => import('../pages/area-admin/FarmerManagement'))
const OwnerManagement = lazy(() => import('../pages/area-admin/OwnerManagement'))
const EquipmentVerification = lazy(() => import('../pages/area-admin/EquipmentVerification'))
const AssistedBookings = lazy(() => import('../pages/area-admin/AssistedBookings'))
const AreaAdminPublicProfile = lazy(() => import('../pages/area-admin/AreaAdminPublicProfile'))
const BookingMonitoring = lazy(() => import('../pages/area-admin/BookingMonitoring'))
const ComplaintsManagement = lazy(() => import('../pages/area-admin/ComplaintsManagement'))
const DisputeInvestigation = lazy(() => import('../pages/area-admin/DisputeInvestigation'))
const EscalationsManagement = lazy(() => import('../pages/area-admin/EscalationsManagement'))
const AssistanceRequests = lazy(() => import('../pages/area-admin/AssistanceRequests'))

// Lazy-loaded Super Admin Portal (Level 8)
const SuperAdminDashboard = lazy(() => import('../pages/super-admin/SuperAdminDashboard'))
const UserManagement = lazy(() => import('../pages/super-admin/UserManagement'))
const AreaAdminManagement = lazy(() => import('../pages/super-admin/AreaAdminManagement'))
const AreaAdminApplications = lazy(() => import('../pages/super-admin/AreaAdminApplications'))
const AreaAdminAllocations = lazy(() => import('../pages/super-admin/AreaAdminAllocations'))
const SuperEquipmentManagement = lazy(() => import('../pages/super-admin/EquipmentManagement'))
const SuperEquipmentVerification = lazy(() => import('../pages/super-admin/EquipmentVerification'))
const BookingManagement = lazy(() => import('../pages/super-admin/BookingManagement'))
const ComplaintManagement = lazy(() => import('../pages/super-admin/ComplaintManagement'))
const EscalationManagement = lazy(() => import('../pages/super-admin/EscalationManagement'))
const PlatformActivity = lazy(() => import('../pages/super-admin/PlatformActivity'))

// Lazy-loaded Payment & Refund System (Level 9)
const FarmerPayments = lazy(() => import('../pages/payments/FarmerPayments'))
const FarmerRefunds = lazy(() => import('../pages/payments/FarmerRefunds'))
const OwnerPayments = lazy(() => import('../pages/payments/OwnerPayments'))
const OwnerRefunds = lazy(() => import('../pages/payments/OwnerRefunds'))
const AreaAdminPayments = lazy(() => import('../pages/payments/AreaAdminPayments'))
const SuperAdminPayments = lazy(() => import('../pages/payments/SuperAdminPayments'))

// Lazy-loaded Rental Inspection & Handover System (Level 10)
const RentalInspectionPage = lazy(() => import('../pages/inspections/RentalInspectionPage'))

// Lazy-loaded Complaints & Dispute Management System (Level 11)
const DisputesHubPage = lazy(() => import('../pages/disputes/DisputesHubPage'))
const DisputeDetailsPage = lazy(() => import('../pages/disputes/DisputeDetailsPage'))

// Lazy-loaded Notifications & Activity Tracking (Level 12)
const NotificationCenter = lazy(() => import('../pages/notifications/NotificationCenter'))
const ActivityLogPage = lazy(() => import('../pages/notifications/ActivityLogPage'))

// Lazy-loaded User Profile & Location Management
const Profile = lazy(() => import('../pages/profile/Profile'))

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-8">
      <LoadingSpinner size="lg" label="Loading page..." />
    </div>
  )
}

function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
      {/* 1. Public Pages with Standard Header & Footer */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<Navigate to="/#about" replace />} />
        <Route path="/how-it-works" element={<Navigate to="/#how-it-works" replace />} />
        <Route path="/equipment" element={<Navigate to="/#equipment" replace />} />
        <Route path="/contact" element={<Navigate to="/#contact" replace />} />
        <Route path="/help" element={<Help />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/access-denied" element={<AccessDenied />} />
        <Route path="/unauthorized" element={<AccessDenied />} />
      </Route>

      {/* 2. Authentication Pages (Split Screen Layout, restricted for already authenticated users) */}
      <Route element={<PublicOnlyRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-otp" element={<VerifyOTP />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
        </Route>
      </Route>

      {/* 3. Protected Role-Based Dashboards */}
      {/* Farmer Portal (Level 5) */}
      <Route element={<ProtectedRoute allowedRoles={['FARMER']} />}>
        <Route element={<FarmerLayout />}>
          <Route path="/farmer" element={<Navigate to="/farmer/dashboard" replace />} />
          <Route path="/farmer/dashboard" element={<FarmerDashboard />} />
          <Route path="/farmer/equipment" element={<FindEquipment />} />
          <Route path="/farmer/equipment/:equipmentId" element={<EquipmentDetails />} />
          <Route path="/farmer/bookings" element={<FarmerBookings />} />
          <Route path="/farmer/payments" element={<FarmerPayments />} />
          <Route path="/farmer/refunds" element={<FarmerRefunds />} />
          <Route path="/farmer/disputes" element={<DisputesHubPage />} />
          <Route path="/farmer/inspections" element={<RentalInspectionPage />} />
          <Route path="/farmer/inspections/:bookingId" element={<RentalInspectionPage />} />
          <Route path="/farmer/notifications" element={<NotificationCenter />} />
          <Route path="/farmer/activity" element={<ActivityLogPage />} />
        </Route>
      </Route>

      {/* Equipment Owner Portal (Level 6) */}
      <Route element={<ProtectedRoute allowedRoles={['OWNER']} />}>
        <Route element={<OwnerLayout />}>
          <Route path="/owner" element={<Navigate to="/owner/dashboard" replace />} />
          <Route path="/owner/dashboard" element={<OwnerDashboard />} />
          <Route path="/owner/equipment" element={<MyEquipment />} />
          <Route path="/owner/equipment/new" element={<AddEquipment />} />
          <Route path="/owner/equipment/:equipmentId/edit" element={<EditEquipment />} />
          <Route path="/owner/requests" element={<Navigate to="/owner/bookings?tab=requests" replace />} />
          <Route path="/owner/bookings" element={<OwnerBookings />} />
          <Route path="/owner/payments" element={<OwnerPayments />} />
          <Route path="/owner/refunds" element={<OwnerRefunds />} />
          <Route path="/owner/disputes" element={<DisputesHubPage />} />
          <Route path="/owner/inspections" element={<RentalInspectionPage />} />
          <Route path="/owner/inspections/:bookingId" element={<RentalInspectionPage />} />
          <Route path="/owner/notifications" element={<NotificationCenter />} />
          <Route path="/owner/activity" element={<ActivityLogPage />} />
        </Route>
      </Route>

      {/* Area Admin Applicant Status Route (accessible only to AREA_ADMIN including PENDING_APPROVAL / REJECTED) */}
      <Route element={<ProtectedRoute allowedRoles={['AREA_ADMIN']} allowApplicantStatus />}>
        <Route path="/area-admin/application-status" element={<AreaAdminApplicationStatus />} />
      </Route>

      {/* Area Admin Portal (Level 7 - strictly requires ACTIVE Area Admin) */}
      <Route element={<ProtectedRoute allowedRoles={['AREA_ADMIN']} />}>
        <Route element={<AreaAdminLayout />}>
          <Route path="/area-admin" element={<Navigate to="/area-admin/dashboard" replace />} />
          <Route path="/area-admin/dashboard" element={<AreaAdminDashboard />} />
          <Route path="/area-admin/farmers" element={<FarmerManagement />} />
          <Route path="/area-admin/owners" element={<OwnerManagement />} />
          <Route path="/area-admin/equipment-verification" element={<EquipmentVerification />} />
          <Route path="/area-admin/assisted-bookings" element={<AssistedBookings />} />
          <Route path="/area-admin/public-profile" element={<AreaAdminPublicProfile />} />
          <Route path="/area-admin/assistance" element={<AssistanceRequests />} />
          <Route path="/area-admin/bookings" element={<BookingMonitoring />} />
          <Route path="/area-admin/inspections" element={<RentalInspectionPage />} />
          <Route path="/area-admin/inspections/:bookingId" element={<RentalInspectionPage />} />
          <Route path="/area-admin/payments" element={<AreaAdminPayments />} />
          <Route path="/area-admin/complaints" element={<ComplaintsManagement />} />
          <Route path="/area-admin/disputes" element={<DisputeInvestigation />} />
          <Route path="/area-admin/disputes/:disputeId" element={<DisputeDetailsPage />} />
          <Route path="/area-admin/escalations" element={<EscalationsManagement />} />
          <Route path="/area-admin/notifications" element={<NotificationCenter />} />
          <Route path="/area-admin/activity" element={<ActivityLogPage />} />
        </Route>
      </Route>

      {/* Super Admin Portal (Level 8) */}
      <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']} />}>
        <Route element={<SuperAdminLayout />}>
          <Route path="/super-admin" element={<Navigate to="/super-admin/dashboard" replace />} />
          <Route path="/super-admin/dashboard" element={<SuperAdminDashboard />} />
          <Route path="/super-admin/users" element={<UserManagement />} />
          <Route path="/super-admin/area-admins" element={<AreaAdminManagement />} />
          <Route path="/super-admin/area-admin-applications" element={<AreaAdminApplications />} />
          <Route path="/super-admin/allocations" element={<AreaAdminAllocations />} />
          <Route path="/super-admin/equipment" element={<SuperEquipmentManagement />} />
          <Route path="/super-admin/equipment-verification" element={<SuperEquipmentVerification />} />
          <Route path="/super-admin/bookings" element={<BookingManagement />} />
          <Route path="/super-admin/inspections" element={<RentalInspectionPage />} />
          <Route path="/super-admin/inspections/:bookingId" element={<RentalInspectionPage />} />
          <Route path="/super-admin/payments" element={<SuperAdminPayments />} />
          <Route path="/super-admin/complaints" element={<ComplaintManagement />} />
          <Route path="/super-admin/disputes/:disputeId" element={<DisputeDetailsPage />} />
          <Route path="/super-admin/escalations" element={<EscalationManagement />} />
          <Route path="/super-admin/activity" element={<PlatformActivity />} />
          <Route path="/super-admin/notifications" element={<NotificationCenter />} />
        </Route>
      </Route>

      {/* User Profile & Location Management (All Authenticated Roles) */}
      <Route
        element={
          <ProtectedRoute allowedRoles={['FARMER', 'OWNER', 'AREA_ADMIN', 'SUPER_ADMIN']} />
        }
      >
        <Route path="/profile" element={<Profile />} />
      </Route>

      {/* 4. Catch-all 404 Route */}
      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFound />} />
      </Route>
      </Routes>
    </Suspense>
  )
}

export default AppRoutes
