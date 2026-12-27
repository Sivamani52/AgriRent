import { useState } from 'react'
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Shield,
  LayoutDashboard,
  Users,
  UserCog,
  Tractor,
  ShieldCheck,
  CalendarCheck,
  ClipboardCheck,
  CreditCard,
  AlertCircle,
  ArrowUpRight,
  Activity,
  Bell,
  User,
  LogOut,
  Menu,
  X,
  ChevronRight,
  ExternalLink,
  Globe,
  MapPinned,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../hooks/useAuth'
import useLanguage from '../hooks/useLanguage'
import LanguageToggle from '../components/common/LanguageToggle'
import NotificationBell from '../components/notifications/NotificationBell'

export default function SuperAdminLayout() {
  const { user, logout } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  const handleLogout = async () => {
    try {
      await logout()
      toast.success('Signed out successfully')
      navigate('/', { replace: true })
    } catch {
      navigate('/login', { replace: true })
    }
  }

  const navItems = [
    {
      to: '/super-admin/dashboard',
      label: t('nav.sa.dashboard'),
      icon: LayoutDashboard,
      exact: true,
    },
    {
      to: '/super-admin/users',
      label: t('nav.sa.users'),
      icon: Users,
    },
    {
      to: '/super-admin/area-admins',
      label: t('nav.sa.areaAdmins'),
      icon: UserCog,
    },
    {
      to: '/super-admin/allocations',
      label: t('nav.sa.allocations'),
      icon: MapPinned,
    },
    {
      to: '/super-admin/equipment',
      label: t('nav.sa.equipment'),
      icon: Tractor,
    },
    {
      to: '/super-admin/equipment-verification',
      label: t('nav.sa.verifyEquipment'),
      icon: ShieldCheck,
    },
    {
      to: '/super-admin/bookings',
      label: t('nav.sa.bookings'),
      icon: CalendarCheck,
    },
    {
      to: '/super-admin/inspections',
      label: t('nav.sa.inspections'),
      icon: ClipboardCheck,
    },
    {
      to: '/super-admin/payments',
      label: t('nav.sa.payments'),
      icon: CreditCard,
    },
    {
      to: '/super-admin/complaints',
      label: t('nav.sa.complaints'),
      icon: AlertCircle,
    },
    {
      to: '/super-admin/escalations',
      label: t('nav.sa.escalations'),
      icon: ArrowUpRight,
    },
    {
      to: '/super-admin/activity',
      label: t('nav.sa.activity'),
      icon: Activity,
    },
    {
      to: '/super-admin/notifications',
      label: t('nav.sa.notifications'),
      icon: Bell,
    },
  ]

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] flex">
      {/* =================================================================== */}
      {/* 1. DESKTOP SIDEBAR (Fixed Left, lg+) */}
      {/* =================================================================== */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 bg-white border-r border-[#e2e8f0] fixed inset-y-0 z-30 shadow-xs">
        {/* Brand Header */}
        <div className="h-20 px-6 flex items-center justify-between border-b border-[#e2e8f0] bg-white">
          <Link to="/super-admin/dashboard" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-2xl bg-[#166534] text-white flex items-center justify-center shadow-xs group-hover:bg-[#14532d] transition-colors">
              <Shield className="w-5 h-5 text-[#22c55e]" />
            </div>
            <div>
              <span className="text-xl font-black text-[#1e293b] tracking-tight block leading-tight">
                Agri<span className="text-[#166534]">Rent</span>
              </span>
              <span className="text-[10px] font-bold text-[#166534] tracking-wider uppercase bg-[#f0fdf4] border border-green-200 px-2 py-0.5 rounded-full inline-block mt-0.5">
                Super Admin
              </span>
            </div>
          </Link>
        </div>

        {/* Platform Governance Strip */}
        <div className="px-6 py-3.5 bg-[#f0fdf4] border-b border-green-100 flex items-center gap-2.5 text-xs text-[#166534]">
          <Globe className="w-4 h-4 text-[#166534] shrink-0" />
          <div className="min-w-0">
            <p className="font-bold truncate">Platform-Wide Governance</p>
            <p className="text-[10px] text-emerald-700 font-medium">Full Multi-Area Authority</p>
          </div>
        </div>

        {/* Navigation Menu */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
          <div>
            <p className="px-3 text-[11px] font-bold text-[#94a3b8] uppercase tracking-wider mb-2">
              System Administration
            </p>
            <nav className="space-y-1" aria-label="Main Super Admin Navigation">
              {navItems.map((item) => {
                const Icon = item.icon
                const isActive = item.exact
                  ? location.pathname === item.to
                  : location.pathname.startsWith(item.to)

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                      isActive
                        ? 'bg-[#f0fdf4] text-[#166534] shadow-2xs font-bold'
                        : 'text-[#64748b] hover:bg-slate-50 hover:text-[#1e293b]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#166534]' : 'text-[#64748b]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                    {isActive && (
                      <ChevronRight className="w-3.5 h-3.5 ml-auto text-[#166534]" />
                    )}
                  </NavLink>
                )
              })}
            </nav>
          </div>
        </div>

        {/* User Card & Sign Out */}
        <div className="p-4 border-t border-[#e2e8f0] bg-slate-50/70 space-y-2">
          <div className="flex items-center gap-3 p-2 rounded-xl bg-white border border-[#e2e8f0]">
            <div className="w-9 h-9 rounded-xl bg-[#166534] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
              {(user?.full_name || user?.fullName)?.charAt(0) || 'S'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#1e293b] truncate">
                {user?.full_name || user?.fullName || 'Super Administrator'}
              </p>
              <p className="text-[11px] text-[#64748b] truncate">{user?.email}</p>
            </div>
            <Link
              to="/profile"
              title="My Profile"
              className="p-1.5 rounded-lg text-[#64748b] hover:text-[#166534] hover:bg-slate-100"
            >
              <User className="w-4 h-4" />
            </Link>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Link
              to="/"
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#64748b] hover:text-[#166534] hover:bg-white rounded-xl border border-transparent hover:border-[#e2e8f0] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Public Site</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 rounded-xl border border-transparent hover:border-red-100 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* =================================================================== */}
      {/* 2. MOBILE DRAWER (Below lg) */}
      {/* =================================================================== */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileOpen(false)}
          />

          <div className="relative flex flex-col w-72 max-w-[82vw] bg-white h-full shadow-2xl z-10">
            {/* Mobile Header */}
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#e2e8f0]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#166534] text-white flex items-center justify-center">
                  <Shield className="w-4 h-4 text-[#22c55e]" />
                </div>
                <span className="font-black text-lg text-[#1e293b]">
                  Agri<span className="text-[#166534]">Rent</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                className="p-2 rounded-xl text-[#64748b] hover:bg-slate-100 cursor-pointer"
                aria-label="Close navigation drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scope Banner */}
            <div className="px-5 py-3 bg-[#f0fdf4] border-b border-green-100 flex items-center gap-2 text-xs text-[#166534]">
              <Globe className="w-3.5 h-3.5 text-[#166534] shrink-0" />
              <span className="font-bold truncate">Platform-Wide Super Admin</span>
            </div>

            {/* Mobile Nav Links */}
            <nav className="flex-1 overflow-y-auto p-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon
                const isActive = item.exact
                  ? location.pathname === item.to
                  : location.pathname.startsWith(item.to)

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setIsMobileOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#f0fdf4] text-[#166534] font-bold'
                        : 'text-[#64748b] hover:bg-slate-50 hover:text-[#1e293b]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                )
              })}

              <NavLink
                to="/profile"
                onClick={() => setIsMobileOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors ${
                  location.pathname === '/profile'
                    ? 'bg-[#f0fdf4] text-[#166534] font-bold'
                    : 'text-[#64748b] hover:bg-slate-50 hover:text-[#1e293b]'
                }`}
              >
                <User className="w-4 h-4 shrink-0" />
                <span>My Profile</span>
              </NavLink>
            </nav>

            {/* Mobile Footer */}
            <div className="p-4 border-t border-[#e2e8f0] bg-slate-50 space-y-2">
              <div className="flex items-center gap-3 p-2 bg-white rounded-xl border border-[#e2e8f0]">
                <div className="w-8 h-8 rounded-lg bg-[#166534] text-white flex items-center justify-center font-bold text-xs shrink-0">
                  {(user?.full_name || user?.fullName)?.charAt(0) || 'S'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#1e293b] truncate">
                    {user?.full_name || user?.fullName || 'Super Admin'}
                  </p>
                  <p className="text-[11px] text-[#64748b] truncate">{user?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-50 text-red-600 text-xs font-bold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3. MAIN CONTENT AREA */}
      {/* =================================================================== */}
      <div className="flex-1 flex flex-col lg:pl-72 min-w-0">
        {/* Top Header */}
        <header className="h-16 sm:h-20 bg-white border-b border-[#e2e8f0] sticky top-0 z-20 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#64748b] hover:bg-slate-100 hover:text-[#1e293b] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-base font-bold text-[#1e293b] truncate hidden sm:block">
                {t('nav.sa.dashboard')} — AgriRent
              </h2>
              <span className="sm:hidden text-xs font-black text-[#166534]">AgriRent</span>
              <p className="text-[11px] text-[#64748b] hidden md:block truncate">
                {t('sa.dash.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <LanguageToggle compact />
            <NotificationBell />

            <Link
              to="/super-admin/escalations"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#f0fdf4] border border-green-200 text-xs font-bold text-[#166534] hover:bg-green-100 transition-colors"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>{t('nav.sa.escalations')}</span>
            </Link>

            <Link
              to="/profile"
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#e2e8f0] bg-white hover:bg-slate-50 text-xs font-semibold text-[#1e293b] transition-colors"
            >
              <div className="w-6 h-6 rounded-lg bg-[#166534] text-white flex items-center justify-center text-[10px] font-bold">
                {(user?.full_name || user?.fullName)?.charAt(0) || 'S'}
              </div>
              <span className="hidden sm:inline max-w-[120px] truncate">
                {user?.full_name || user?.fullName || 'Super Admin'}
              </span>
            </Link>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
