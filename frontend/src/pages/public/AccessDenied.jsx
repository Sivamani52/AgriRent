import { Link } from 'react-router-dom'
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import Button from '../../components/common/Button'

function AccessDenied() {
  const { user, getRoleDashboardPath } = useAuth()
  const dashboardPath = getRoleDashboardPath(user?.role)

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4 sm:p-6 w-full text-center">
      <div className="max-w-md w-full bg-white rounded-3xl p-6 sm:p-8 border border-[#e2e8f0] shadow-sm space-y-5">
        <div className="w-14 h-14 sm:w-16 sm:h-16 mx-auto rounded-3xl bg-red-50 text-red-600 flex items-center justify-center shadow-xs">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-red-600 bg-red-50 px-3 py-1 rounded-full border border-red-200">
            Access Restricted
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-[#1e293b] tracking-tight">
            Unauthorized Portal
          </h1>
          <p className="text-xs sm:text-sm text-[#64748b] leading-relaxed">
            Your current account role (<strong>{user?.role || 'Guest'}</strong>) does not have permission to view this section of AgriRent.
          </p>
        </div>

        <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-[#64748b] text-left space-y-1">
          <p>
            &bull; Signed in as: <strong>{user?.fullName || user?.email}</strong>
          </p>
          <p>
            &bull; Assigned Role: <strong>{user?.role}</strong>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          {user ? (
            <Link to={dashboardPath} className="w-full sm:w-auto">
              <Button variant="primary" size="md" className="w-full sm:w-auto" icon={ArrowLeft}>
                Return to My Dashboard
              </Button>
            </Link>
          ) : (
            <Link to="/login" className="w-full sm:w-auto">
              <Button variant="primary" size="md" className="w-full sm:w-auto">
                Sign In
              </Button>
            </Link>
          )}

          <Link to="/" className="w-full sm:w-auto">
            <Button variant="outline" size="md" className="w-full sm:w-auto" icon={Home}>
              Go to Homepage
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}

export default AccessDenied
