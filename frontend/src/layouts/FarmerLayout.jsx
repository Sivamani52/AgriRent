import { useState } from 'react'
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Tractor,
  LayoutDashboard,
  Search,
  CalendarCheck,
  Clock,
  History,
  CreditCard,
  ClipboardCheck,
  Scale,
  AlertCircle,
  Bell,
  Activity,
  HelpCircle,
  User,
  LogOut,
  Menu,
  X,
  MapPin,
  ChevronRight,
  ExternalLink,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../hooks/useAuth'
import useLanguage from '../hooks/useLanguage'
import NotificationBell from '../components/notifications/NotificationBell'
import LanguageToggle from '../components/common/LanguageToggle'

export default function FarmerLayout() {
  const { user, logout } = useAuth()
  const { t, language } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  const handleLogout = async () => {
    try {
      await logout()
      toast.success(language === 'te' ? 'లాగ్ అవుట్ అయింది' : 'Signed out successfully')
      navigate('/', { replace: true })
    } catch {
      navigate('/login', { replace: true })
    }
  }

  const navItems = [
    { to: '/farmer/dashboard', label: t('nav.farmer.dashboard'), icon: LayoutDashboard },
    { to: '/farmer/equipment', label: t('nav.farmer.findEquipment'), icon: Search },
    { to: '/farmer/bookings', label: t('nav.farmer.myBookings'), icon: CalendarCheck },
    { to: '/farmer/bookings?status=active', label: t('nav.farmer.activeRentals'), icon: Clock },
    { to: '/farmer/bookings?status=history', label: t('nav.farmer.history'), icon: History },
    { to: '/farmer/payments', label: t('nav.farmer.payments'), icon: CreditCard },
    { to: '/farmer/inspections', label: t('nav.farmer.inspections'), icon: ClipboardCheck },
    { to: '/farmer/refunds', label: t('nav.farmer.refunds'), icon: Scale },
    { to: '/farmer/disputes', label: t('nav.farmer.disputes'), icon: AlertCircle },
    { to: '/farmer/notifications', label: t('nav.farmer.notifications'), icon: Bell },
    { to: '/farmer/activity', label: t('nav.farmer.activity'), icon: Activity },
    { to: '/help', label: t('nav.farmer.help'), icon: HelpCircle },
  ]

  const getInitials = (name) => {
    if (!name) return 'F'
    const p = name.trim().split(/\s+/)
    if (p.length === 1) return p[0].slice(0, 2).toUpperCase()
    return (p[0][0] + p[p.length - 1][0]).toUpperCase()
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs h-16 sm:h-20 flex items-center px-3 sm:px-6 lg:px-8 justify-between gap-2">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileOpen(!isMobileOpen)}
            className="lg:hidden p-2 text-slate-700 hover:text-slate-900 rounded-xl hover:bg-slate-100 min-h-[42px] min-w-[42px] flex items-center justify-center"
            aria-label="Toggle menu"
          >
            {isMobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          <Link to="/farmer/dashboard" className="flex items-center space-x-2 group min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#166534] text-white flex items-center justify-center shadow-xs group-hover:bg-[#14532d] transition-colors shrink-0">
              <Tractor className="w-5 h-5" />
            </div>
            <div className="min-w-0 hidden sm:block">
              <div className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight leading-none truncate">
                Agri<span className="text-[#166534]">Rent</span>
              </div>
              <span className="text-[11px] font-bold text-[#166534] bg-[#f0fdf4] px-2 py-0.5 rounded mt-0.5 inline-block">
                {language === 'te' ? 'రైతు పోర్టల్' : 'Farmer Portal'}
              </span>
            </div>
          </Link>
        </div>

        {/* Right Actions: Language Toggle + Notification Bell + Profile + Sign Out */}
        <div className="flex items-center space-x-1.5 sm:space-x-3 shrink-0">
          <LanguageToggle compact />
          <NotificationBell />

          <Link
            to="/profile"
            className="hidden sm:flex items-center space-x-2 p-1.5 sm:px-3 sm:py-1.5 rounded-xl hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors"
            title={t('common.myProfile')}
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#166534] to-green-800 text-white font-bold text-xs flex items-center justify-center shadow-xs shrink-0">
              {getInitials(user?.full_name || user?.fullName)}
            </div>
            <div className="hidden md:block text-left text-xs">
              <div className="font-bold text-slate-900 truncate max-w-[130px]">
                {user?.full_name || user?.fullName || 'Farmer'}
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                {user?.farmer_code || `#${user?.farmer_id || user?.farmerId || user?.id}`}
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="p-2 sm:px-3 sm:py-2 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-xl text-xs font-bold flex items-center transition-colors min-h-[40px]"
            title={t('common.signOut')}
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline-block ml-1.5">{t('common.signOut')}</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex flex-col w-72 bg-white border-r border-slate-200 p-4 space-y-5 shrink-0 overflow-y-auto">
          <div className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon
              const isCurrent = item.to.includes('?')
                ? location.pathname + location.search === item.to
                : location.pathname === item.to && !location.search

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`flex items-center justify-between px-3.5 py-3 rounded-2xl text-sm font-bold transition-all min-h-[46px] ${
                    isCurrent
                      ? 'bg-[#166534] text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`w-5 h-5 shrink-0 ${isCurrent ? 'text-white' : 'text-[#166534]'}`} />
                    <span>{item.label}</span>
                  </div>
                  {isCurrent && <ChevronRight className="w-4 h-4 text-white/80 shrink-0" />}
                </NavLink>
              )
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-1.5">
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                `flex items-center space-x-3 px-3.5 py-3 rounded-2xl text-sm font-bold transition-colors ${
                  isActive
                    ? 'bg-[#f0fdf4] text-[#166534]'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
                }`
              }
            >
              <User className="w-5 h-5 text-[#166534]" />
              <span>{t('common.myProfile')}</span>
            </NavLink>

            <Link
              to="/"
              className="flex items-center justify-between px-3.5 py-3 rounded-2xl text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <span>{t('common.publicWebsite')}</span>
              <ExternalLink className="w-4 h-4 text-slate-400" />
            </Link>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {isMobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden bg-black/40 backdrop-blur-xs flex">
            <div className="w-80 max-w-[85vw] bg-white h-full p-5 flex flex-col justify-between shadow-xl overflow-y-auto">
              <div className="space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#166534] text-white flex items-center justify-center">
                      <Tractor className="w-5 h-5" />
                    </div>
                    <span className="font-extrabold text-slate-900 text-lg">AgriRent</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileOpen(false)}
                    className="p-2 text-slate-500 hover:text-slate-800"
                    aria-label="Close menu"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="p-3.5 bg-[#f0fdf4] rounded-2xl border border-green-200">
                  <div className="text-sm font-bold text-slate-900">{user?.full_name || user?.fullName || 'Farmer'}</div>
                  <div className="text-xs text-[#166534] font-semibold mt-1 flex items-center">
                    <MapPin className="w-3.5 h-3.5 mr-1 shrink-0" />
                    <span>{language === 'te' ? 'రైతు ఖాతా' : 'Farmer Account'}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {navItems.map((item) => {
                    const Icon = item.icon
                    const isCurrent = item.to.includes('?')
                      ? location.pathname + location.search === item.to
                      : location.pathname === item.to && !location.search

                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setIsMobileOpen(false)}
                        className={`flex items-center space-x-3 px-3.5 py-3 rounded-2xl text-sm font-bold min-h-[46px] ${
                          isCurrent
                            ? 'bg-[#166534] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    )
                  })}
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 space-y-2">
                <Link
                  to="/profile"
                  onClick={() => setIsMobileOpen(false)}
                  className="flex items-center space-x-3 px-3.5 py-3 rounded-2xl text-sm font-bold text-slate-700 hover:bg-slate-100"
                >
                  <User className="w-5 h-5 text-[#166534]" />
                  <span>{t('common.myProfile')}</span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center space-x-3 px-3.5 py-3 rounded-2xl text-sm font-bold text-red-600 hover:bg-red-50"
                >
                  <LogOut className="w-5 h-5" />
                  <span>{t('common.signOut')}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
