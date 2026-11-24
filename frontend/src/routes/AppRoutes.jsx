import { Routes, Route, Navigate } from 'react-router-dom'
import PublicLayout from '../layouts/PublicLayout'
import AuthLayout from '../layouts/AuthLayout'
import FarmerLayout from '../layouts/FarmerLayout'
import OwnerLayout from '../layouts/OwnerLayout'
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

// Role Dashboard Foundations
import AreaAdminDashboard from '../pages/area-admin/AreaAdminDashboard'
import SuperAdminDashboard from '../pages/super-admin/SuperAdminDashboard'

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
        </Route>
      </Route>

      {/* Area Admin Portal */}
      <Route element={<ProtectedRoute allowedRoles={['AREA_ADMIN']} />}>
        <Route path="/area-admin" element={<Navigate to="/area-admin/dashboard" replace />} />
        <Route path="/area-admin/dashboard" element={<AreaAdminDashboard />} />
      </Route>

      {/* Super Admin Portal */}
      <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']} />}>
        <Route path="/super-admin" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="/super-admin/dashboard" element={<SuperAdminDashboard />} />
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
