import { Navigate, useLocation, Outlet } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import LoadingSpinner from '../components/common/LoadingSpinner'
import AccessDenied from '../pages/public/AccessDenied'

/**
 * ProtectedRoute
 * Protects dashboard and account routes.
 * 1. Shows spinner while checking session freshness from backend.
 * 2. Redirects unauthenticated users to /login preserving current route in state.
 * 3. Enforces authorized roles matching backend roles.
 */
function ProtectedRoute({ allowedRoles = [], allowApplicantStatus = false }) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#f8fafc]">
        <LoadingSpinner size="lg" label="Authenticating session with AgriRent..." />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Block PENDING_APPROVAL or REJECTED Area Admin applicants from normal dashboards & profile routes
  const isNonActiveApplicant =
    user?.role === 'AREA_ADMIN' &&
    (['PENDING_APPROVAL', 'REJECTED'].includes(user?.status) || user?.applicationStatusOnly)

  if (isNonActiveApplicant && !allowApplicantStatus) {
    return <Navigate to="/area-admin/application-status" replace />
  }

  // If role restrictions apply and user role is not authorized
  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return <AccessDenied />
  }

  return <Outlet />
}

export default ProtectedRoute
