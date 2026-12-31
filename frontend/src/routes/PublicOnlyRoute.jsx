import { Navigate, Outlet } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import LoadingSpinner from '../components/common/LoadingSpinner'

/**
 * PublicOnlyRoute
 * Restricts /login, /register, and recovery pages so authenticated users
 * are seamlessly directed to their role dashboard rather than seeing login again.
 */
function PublicOnlyRoute() {
  const { isAuthenticated, isLoading, user, getRoleDashboardPath } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#f8fafc]">
        <LoadingSpinner size="lg" label="Checking session..." />
      </div>
    )
  }

  if (isAuthenticated && user?.role) {
    const dashboardPath = getRoleDashboardPath(user.role, user.status)
    return <Navigate to={dashboardPath} replace />
  }

  return <Outlet />
}

export default PublicOnlyRoute
