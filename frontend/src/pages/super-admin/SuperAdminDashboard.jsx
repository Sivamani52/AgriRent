import { useNavigate } from 'react-router-dom'
import { Shield, LogOut, CheckCircle2, Users, MapPin, Settings, BarChart3, User } from 'lucide-react'
import { toast } from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import Button from '../../components/common/Button'
import Badge from '../../components/common/Badge'

function SuperAdminDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      await logout()
      toast.success('Logged out successfully')
      navigate('/', { replace: true })
    } catch {
      navigate('/login', { replace: true })
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] p-4 sm:p-6 lg:p-10 space-y-6 sm:space-y-8">
      {/* Header Bar */}
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-[#e2e8f0] shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-900 text-white flex items-center justify-center shadow-xs shrink-0">
            <Shield className="w-6 h-6 text-indigo-400" />
          </div>
          <div className="min-w-0 text-left">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-[#1e293b] truncate">
                {user?.fullName || 'Super Administrator'}
              </h1>
              <Badge variant="primary" size="sm">
                SUPER_ADMIN
              </Badge>
            </div>
            <p className="text-xs text-[#64748b] truncate">
              {user?.email} &bull; System Governance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/profile')}
            icon={User}
            className="text-xs font-semibold text-[#166534] border-[#166534] hover:bg-[#f0fdf4]"
          >
            My Profile & Directory
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/')}
            className="text-xs font-semibold"
          >
            Public Website
          </Button>

          <Button
            variant="danger"
            size="sm"
            onClick={handleLogout}
            icon={LogOut}
            className="text-xs font-semibold"
          >
            Sign Out
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Welcome Banner */}
        <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 shadow-sm text-left space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
            <span>Root Governance Authority</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            System Governance Dashboard &bull; {user?.fullName || 'Root Admin'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Platform-wide management across all regional locations, user account status controls, area administrator assignments, and system audit logs.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 text-left">
          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-800 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">User Management</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Manage accounts across Farmers, Owners, and Area Admins with status control (Active/Suspended/Blocked).
            </p>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-800 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">Location Hierarchy</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Create, update, and manage state, district, mandal, panchayat, and village hierarchies.
            </p>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-800 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">Platform Analytics</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Monitor rental volumes, advance payment velocity, and equipment utilization across districts.
            </p>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-800 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">System Policies</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Configure grace periods, category thresholds, media retention policies, and security parameters.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default SuperAdminDashboard
