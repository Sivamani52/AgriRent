import { useNavigate } from 'react-router-dom'
import { Tractor, LogOut, CheckCircle2, PlusCircle, Inbox, TrendingUp, ShieldCheck } from 'lucide-react'
import { toast } from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import Button from '../../components/common/Button'
import Badge from '../../components/common/Badge'

function OwnerDashboard() {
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
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-xs shrink-0">
            <Tractor className="w-6 h-6 text-[#22c55e]" />
          </div>
          <div className="min-w-0 text-left">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-[#1e293b] truncate">
                {user?.fullName || 'Equipment Owner Portal'}
              </h1>
              <Badge variant="neutral" size="sm">
                OWNER
              </Badge>
            </div>
            <p className="text-xs text-[#64748b] truncate">
              {user?.email} &bull; {user?.phone}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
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
        <div className="rounded-3xl bg-gradient-to-r from-slate-900 to-[#1e293b] text-white p-6 sm:p-8 shadow-sm text-left space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#22c55e]" />
            <span>Active Equipment Owner Session</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            Welcome to Your Machinery Portal, {user?.fullName || 'Partner'}!
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Manage your equipment fleet, respond to farmer rental requests, verify 20% advance payments within your 12-hour grace window, and track earnings.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 text-left">
          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center">
              <PlusCircle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">List Machinery</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Add new tractors, harvesters, or tillers with specifications, photos, and daily/hourly rates.
            </p>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center">
              <Inbox className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">Booking Requests</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Review incoming farmer requests, inspect required field dates, and accept bookings.
            </p>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">Payment Verification</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Confirm 20% advance UPI receipts within the 12-hour confirmation window to lock reservations.
            </p>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-2xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1e293b]">Handover Checklists</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Document initial pickup and return machinery condition to safeguard against damages.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default OwnerDashboard
