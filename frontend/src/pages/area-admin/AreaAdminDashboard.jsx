import { useNavigate } from 'react-router-dom'
import { ShieldCheck, LogOut, CheckCircle2, Users, FileCheck, Scale, PhoneCall, User } from 'lucide-react'
import { toast } from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import Button from '../../components/common/Button'
import Badge from '../../components/common/Badge'

function AreaAdminDashboard() {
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
          <div className="w-12 h-12 rounded-2xl bg-[#166534] text-white flex items-center justify-center shadow-xs shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0 text-left">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-[#1e293b] truncate">
                {user?.fullName || 'Area Administrator'}
              </h1>
              <Badge variant="warning" size="sm">
                AREA_ADMIN
              </Badge>
            </div>
            <p className="text-xs text-[#64748b] truncate">
              {user?.email} &bull; Regional Facilitation Desk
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
            My Profile & Jurisdiction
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
        <div className="rounded-3xl bg-gradient-to-r from-emerald-800 to-green-900 text-white p-6 sm:p-8 shadow-sm text-left space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#22c55e]" />
            <span>Regional Administrative Session Active</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            Area Administration Console &bull; {user?.fullName || 'Administrator'}
          </h2>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl leading-relaxed">
            Verify listed equipment, assist local farmers without smartphones, manage regional assisted bookings, and investigate return condition disputes.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 text-left">
          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center">
              <PhoneCall className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">Assisted Bookings</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Place and manage machinery reservations for offline farmers visiting community hubs.
            </p>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center">
              <FileCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">Equipment Verification</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Review and approve tractor, harvester, and implement listings in your assigned district.
            </p>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center">
              <Scale className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">Dispute Escalation</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Inspect two-stage photos and notes to make fair, binding decisions on damage claims.
            </p>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">Community Registry</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Support rural farmers, manage localized user accounts, and resolve identity queries.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AreaAdminDashboard
