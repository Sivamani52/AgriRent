import { Routes, Route, Navigate } from 'react-router-dom'
import PublicLayout from '../layouts/PublicLayout'
import AuthLayout from '../layouts/AuthLayout'
import FarmerLayout from '../layouts/FarmerLayout'
import OwnerLayout from '../layouts/OwnerLayout'
import AreaAdminLayout from '../layouts/AreaAdminLayout'
import SuperAdminLayout from '../layouts/SuperAdminLayout'
import ProtectedRoute from './ProtectedRoute'
import PublicOnlyRoute from './PublicOnlyRoute'

// Public Pages
import Home from '../pages/public/Home'
import Help from '../pages/public/Help'
import AccessDenied from '../pages/public/AccessDenied'
import NotFound from '../pages/public/NotFound'

// Authentication Pages
import Login from '../pages/auth/Login'
import Register from '../pages/auth/Register'
import VerifyOTP from '../pages/auth/VerifyOTP'
import ForgotPassword from '../pages/auth/ForgotPassword'
import ResetPassword from '../pages/auth/ResetPassword'

// Farmer Portal (Level 5)
import FarmerDashboard from '../pages/farmer/FarmerDashboard'
import FindEquipment from '../pages/farmer/FindEquipment'
import EquipmentDetails from '../pages/farmer/EquipmentDetails'
import FarmerBookings from '../pages/farmer/FarmerBookings'

// Equipment Owner Portal (Level 6)
import OwnerDashboard from '../pages/owner/OwnerDashboard'
import MyEquipment from '../pages/owner/MyEquipment'
import AddEquipment from '../pages/owner/AddEquipment'
import EditEquipment from '../pages/owner/EditEquipment'
import OwnerBookings from '../pages/owner/OwnerBookings'

// Area Administrator Portal (Level 7)
import AreaAdminDashboard from '../pages/area-admin/AreaAdminDashboard'
import FarmerManagement from '../pages/area-admin/FarmerManagement'
import OwnerManagement from '../pages/area-admin/OwnerManagement'
import EquipmentVerification from '../pages/area-admin/EquipmentVerification'
import AssistedBookings from '../pages/area-admin/AssistedBookings'
import BookingMonitoring from '../pages/area-admin/BookingMonitoring'
import ComplaintsManagement from '../pages/area-admin/ComplaintsManagement'
import DisputeInvestigation from '../pages/area-admin/DisputeInvestigation'
import EscalationsManagement from '../pages/area-admin/EscalationsManagement'

// Super Admin Portal (Level 8)
import SuperAdminDashboard from '../pages/super-admin/SuperAdminDashboard'
import UserManagement from '../pages/super-admin/UserManagement'
import AreaAdminManagement from '../pages/super-admin/AreaAdminManagement'
import SuperEquipmentManagement from '../pages/super-admin/EquipmentManagement'
import SuperEquipmentVerification from '../pages/super-admin/EquipmentVerification'
import BookingManagement from '../pages/super-admin/BookingManagement'
import ComplaintManagement from '../pages/super-admin/ComplaintManagement'
import EscalationManagement from '../pages/super-admin/EscalationManagement'
import PlatformActivity from '../pages/super-admin/PlatformActivity'

// Payment & Refund System (Level 9)
import FarmerPayments from '../pages/payments/FarmerPayments'
import FarmerRefunds from '../pages/payments/FarmerRefunds'
import OwnerPayments from '../pages/payments/OwnerPayments'
import OwnerRefunds from '../pages/payments/OwnerRefunds'
import AreaAdminPayments from '../pages/payments/AreaAdminPayments'
import SuperAdminPayments from '../pages/payments/SuperAdminPayments'

// Rental Inspection & Handover System (Level 10)
import RentalInspectionPage from '../pages/inspections/RentalInspectionPage'

// Complaints & Dispute Management System (Level 11)
import DisputesHubPage from '../pages/disputes/DisputesHubPage'
import DisputeDetailsPage from '../pages/disputes/DisputeDetailsPage'

// Notifications & Activity Tracking (Level 12)
import NotificationCenter from '../pages/notifications/NotificationCenter'
import ActivityLogPage from '../pages/notifications/ActivityLogPage'

// User Profile & Location Management
import Profile from '../pages/profile/Profile'

function AppRoutes() {
  return (
    <Routes>
      {/* 1. Public Pages with Standard Header & Footer */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<Navigate to="/#about" replace />} />
        <Route path="/how-it-works" element={<Navigate to="/#how-it-works" replace />} />
        <Route path="/equipment" element={<Navigate to="/#equipment" replace />} />
        <Route path="/contact" element={<Navigate to="/#contact" replace />} />
        <Route path="/help" element={<Help />} />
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

      {/* Area Admin Portal (Level 7) */}
      <Route element={<ProtectedRoute allowedRoles={['AREA_ADMIN']} />}>
        <Route element={<AreaAdminLayout />}>
          <Route path="/area-admin" element={<Navigate to="/area-admin/dashboard" replace />} />
          <Route path="/area-admin/dashboard" element={<AreaAdminDashboard />} />
          <Route path="/area-admin/farmers" element={<FarmerManagement />} />
          <Route path="/area-admin/owners" element={<OwnerManagement />} />
          <Route path="/area-admin/equipment-verification" element={<EquipmentVerification />} />
          <Route path="/area-admin/assisted-bookings" element={<AssistedBookings />} />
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
  )
}

export default AppRoutes
