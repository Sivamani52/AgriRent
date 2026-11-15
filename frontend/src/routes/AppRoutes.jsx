import { Routes, Route, Navigate } from 'react-router-dom'
import PublicLayout from '../layouts/PublicLayout'
import AuthLayout from '../layouts/AuthLayout'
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

// Role Dashboard Foundations
import FarmerDashboard from '../pages/farmer/FarmerDashboard'
import OwnerDashboard from '../pages/owner/OwnerDashboard'
import AreaAdminDashboard from '../pages/area-admin/AreaAdminDashboard'
import SuperAdminDashboard from '../pages/super-admin/SuperAdminDashboard'

function AppRoutes() {
  return (
    <Routes>
      {/* 1. Public Pages with Standard Header & Footer */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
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
      {/* Farmer Portal */}
      <Route element={<ProtectedRoute allowedRoles={['FARMER']} />}>
        <Route path="/farmer" element={<Navigate to="/farmer/dashboard" replace />} />
        <Route path="/farmer/dashboard" element={<FarmerDashboard />} />
      </Route>

      {/* Equipment Owner Portal */}
      <Route element={<ProtectedRoute allowedRoles={['OWNER']} />}>
        <Route path="/owner" element={<Navigate to="/owner/dashboard" replace />} />
        <Route path="/owner/dashboard" element={<OwnerDashboard />} />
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

      {/* 4. Catch-all 404 Route */}
      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default AppRoutes
