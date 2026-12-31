import { useState, useEffect } from 'react'
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Tractor,
  LayoutDashboard,
  Users,
  ShieldCheck,
  PhoneCall,
  CalendarCheck,
  ClipboardCheck,
  CreditCard,
  AlertCircle,
  Scale,
  ArrowUpRight,
  Bell,
  Activity,
  User,
  LogOut,
  Menu,
  X,
  MapPin,
  ChevronRight,
  ExternalLink,
  HelpCircle,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../hooks/useAuth'
import useLanguage from '../hooks/useLanguage'
import LanguageToggle from '../components/common/LanguageToggle'
import locationService from '../services/locationService'
import NotificationBell from '../components/notifications/NotificationBell'
import UserAvatar from '../components/common/UserAvatar'

export default function AreaAdminLayout() {
  const { user, logout } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [jurisdiction, setJurisdiction] = useState(null)

  const adminLocationId = user?.location_id || user?.locationId

  // Fetch location name for the assigned jurisdiction
  useEffect(() => {
    let isMounted = true
    if (adminLocationId) {
      locationService
        .getLocationById(adminLocationId)
        .then((res) => {
          if (isMounted && res?.success && res.data) {
            setJurisdiction(res.data)
          }
        })
        .catch(() => {
          // If direct fetch fails, fallback to general locations search
          locationService.getLocations({ limit: 100 }).then((res) => {
            if (isMounted && res?.success && Array.isArray(res.data)) {
              const matched = res.data.find((l) => Number(l.id) === Number(adminLocationId))
              if (matched) setJurisdiction(matched)
            }
          })
        })
    }
    return () => {
      isMounted = false
    }
  }, [adminLocationId])

  const handleLogout = async () => {
    try {
      await logout()
      toast.success('Signed out successfully')
      navigate('/', { replace: true })
    } catch {
      navigate('/login', { replace: true })
    }
  }

  // All operational navigation items for Area Admin (EN / TE)
  const navItems = [
    {
      to: '/area-admin/dashboard',
      label: t('nav.aa.dashboard'),
      icon: LayoutDashboard,
      exact: true,
    },
    {
      to: '/area-admin/farmers',
      label: t('nav.aa.farmers'),
      icon: Users,
    },
    {
      to: '/area-admin/owners',
      label: t('nav.aa.owners'),
      icon: Tractor,
    },
    {
      to: '/area-admin/equipment-verification',
      label: t('nav.aa.pendingEquipment'),
      icon: ShieldCheck,
    },
    {
      to: '/area-admin/assisted-bookings',
      label: t('nav.aa.assistedBooking'),
      icon: PhoneCall,
    },
    {
      to: '/area-admin/public-profile',
      label: 'My Public Profile',
      icon: User,
    },
    {
      to: '/area-admin/assistance',
      label: t('nav.aa.assistance'),
      icon: HelpCircle,
    },
    {
      to: '/area-admin/bookings',
      label: t('nav.aa.bookings'),
      icon: CalendarCheck,
    },
    {
      to: '/area-admin/inspections',
      label: t('nav.aa.inspections'),
      icon: ClipboardCheck,
    },
    {
      to: '/area-admin/payments',
      label: t('nav.aa.payments'),
      icon: CreditCard,
    },
    {
      to: '/area-admin/complaints',
      label: t('nav.aa.complaints'),
      icon: AlertCircle,
    },
    {
      to: '/area-admin/disputes',
      label: 'Dispute Investigation',
      icon: Scale,
    },
    {
      to: '/area-admin/escalations',
      label: 'Escalations',
      icon: ArrowUpRight,
    },
    {
      to: '/area-admin/notifications',
      label: t('nav.aa.notifications'),
      icon: Bell,
    },
    {
      to: '/area-admin/activity',
      label: t('nav.aa.activity'),
      icon: Activity,
    },
  ]

  const areaLabel = jurisdiction
    ? `${jurisdiction.mandal || ''}${jurisdiction.mandal ? ', ' : ''}${jurisdiction.district || ''}`
    : 'Assigned Regional Area'

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] flex">
      {/* =================================================================== */}
      {/* 1. DESKTOP SIDEBAR (Fixed Left, lg+) */}
      {/* =================================================================== */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 bg-white border-r border-[#e2e8f0] fixed inset-y-0 z-30 shadow-xs">
        {/* Brand Header */}
        <div className="h-20 px-6 flex items-center justify-between border-b border-[#e2e8f0] bg-white">
          <Link to="/area-admin/dashboard" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-2xl bg-[#166534] text-white flex items-center justify-center shadow-xs group-hover:bg-[#14532d] transition-colors">
              <ShieldCheck className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <span className="text-xl font-black text-[#1e293b] tracking-tight block leading-tight">
                Agri<span className="text-[#166534]">Rent</span>
              </span>
              <span className="text-[10px] font-bold text-amber-700 tracking-wider uppercase bg-amber-50 px-2 py-0.5 rounded-full inline-block mt-0.5">
                Area Admin
              </span>
            </div>
          </Link>
        </div>

        {/* Jurisdiction Strip */}
        <div className="px-6 py-3.5 bg-emerald-50/70 border-b border-emerald-100 flex items-center gap-2.5 text-xs text-emerald-900">
          <MapPin className="w-4 h-4 text-[#166534] shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold truncate">{areaLabel}</p>
            <p className="text-[10px] text-emerald-700 font-medium">Jurisdiction Location #{adminLocationId || 1}</p>
          </div>
        </div>

        {/* Navigation Menu */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
          <div>
            <p className="px-3 text-[11px] font-bold text-[#94a3b8] uppercase tracking-wider mb-2">
              Regional Administration
            </p>
            <nav className="space-y-1" aria-label="Main Area Admin Navigation">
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

        {/* User Card & Sign Out (Bottom Sidebar) */}
        <div className="p-4 border-t border-[#e2e8f0] bg-slate-50/70 space-y-2">
          <div className="flex items-center gap-3 p-2 rounded-xl bg-white border border-[#e2e8f0]">
            <UserAvatar user={user} size="sm" className="shadow-2xs" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#1e293b] truncate">
                {user?.full_name || user?.fullName || 'Area Administrator'}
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
              <span>Sign Out</span>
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

          <div className="relative flex flex-col w-72 max-w-[80vw] bg-white h-full shadow-2xl z-10">
            {/* Mobile Header */}
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#e2e8f0]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#166534] text-white flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-emerald-300" />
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

            {/* Jurisdiction info */}
            <div className="px-5 py-3 bg-emerald-50 border-b border-emerald-100 flex items-center gap-2 text-xs text-emerald-900">
              <MapPin className="w-3.5 h-3.5 text-[#166534] shrink-0" />
              <span className="font-semibold truncate">{areaLabel}</span>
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
            </nav>

            {/* Mobile Footer */}
            <div className="p-4 border-t border-[#e2e8f0] bg-slate-50 space-y-2">
              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white border border-[#e2e8f0]">
                <UserAvatar user={user} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#1e293b] truncate">
                    {user?.full_name || user?.fullName || 'Area Administrator'}
                  </p>
                  <p className="text-[11px] text-[#64748b] truncate">{user?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-red-50 text-red-600 font-semibold text-xs hover:bg-red-100 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3. MAIN CONTENT CONTAINER (Pushed right on lg) */}
      {/* =================================================================== */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-72">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 h-16 sm:h-20 bg-white/95 backdrop-blur-md border-b border-[#e2e8f0] flex items-center justify-between px-4 sm:px-6 lg:px-8 shadow-2xs">
          {/* Left: Mobile hamburger & Location indicator */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#1e293b] hover:bg-slate-100 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-6 h-6" />
            </button>

            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs font-semibold">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#22c55e]" />
              <span className="truncate max-w-[240px] md:max-w-md font-bold">{areaLabel}</span>
            </div>
          </div>

          {/* Right: Area Admin Badge & Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageToggle compact />
            <NotificationBell />

            <div className="hidden md:flex flex-col text-right">
              <span className="text-xs font-bold text-[#1e293b] truncate max-w-[150px]">
                {user?.full_name || user?.fullName || 'Area Administrator'}
              </span>
              <span className="text-[10px] font-semibold text-emerald-700">
                Regional Facilitation Hub
              </span>
            </div>

            <Link
              to="/profile"
              className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-[#e2e8f0] text-xs font-semibold text-[#1e293b] hover:bg-slate-50 hover:border-[#cbd5e1] transition-colors shrink-0 whitespace-nowrap"
              title={t('common.myProfile')}
            >
              <UserAvatar user={user} size="xs" />
              <span className="hidden xl:inline">{t('common.myProfile')}</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-xl text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
              title={t('common.signOut')}
              aria-label={t('common.signOut')}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Page Content Outlet */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
