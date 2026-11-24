import { useState } from 'react'
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Tractor,
  LayoutDashboard,
  PlusCircle,
  Inbox,
  CalendarCheck,
  History,
  CreditCard,
  ClipboardCheck,
  Scale,
  User,
  LogOut,
  Menu,
  X,
  MapPin,
  ChevronRight,
  ExternalLink,
  Layers,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../hooks/useAuth'

export default function OwnerLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [showLevelModal, setShowLevelModal] = useState(null)

  const handleLogout = async () => {
    try {
      await logout()
      toast.success('Signed out successfully')
      navigate('/', { replace: true })
    } catch {
      navigate('/login', { replace: true })
    }
  }

  // Active navigation items for Level 6
  const navItems = [
    {
      to: '/owner/dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      exact: true,
    },
    {
      to: '/owner/equipment',
      label: 'My Equipment',
      icon: Layers,
      exact: true,
    },
    {
      to: '/owner/equipment/new',
      label: 'Add Equipment',
      icon: PlusCircle,
    },
    {
      to: '/owner/bookings?tab=requests',
      label: 'Booking Requests',
      icon: Inbox,
    },
    {
      to: '/owner/bookings',
      label: 'My Bookings',
      icon: CalendarCheck,
      exact: true,
    },
    {
      to: '/owner/bookings?tab=completed',
      label: 'Rental History',
      icon: History,
    },
  ]

  // Future levels (clearly designated placeholders per requirements)
  const futureItems = [
    {
      label: 'Payments',
      icon: CreditCard,
      level: 'Level 7',
      desc: '20% advance confirmation, owner earnings tracking, and direct bank payouts will be available in Level 7.',
    },
    {
      label: 'Inspections',
      icon: ClipboardCheck,
      level: 'Level 7/8',
      desc: 'Two-stage digital handover inspection checklists and damage verification will be available in Level 7/8.',
    },
    {
      label: 'Refunds & Disputes',
      icon: Scale,
      level: 'Level 8',
      desc: 'Security dispute claims, refund verifications, and admin arbitration will be available in Level 8.',
    },
  ]

  const getInitials = (name) => {
    if (!name) return 'OW'
    const p = name.trim().split(/\s+/)
    if (p.length === 1) return p[0].slice(0, 2).toUpperCase()
    return (p[0][0] + p[p.length - 1][0]).toUpperCase()
  }

  const ownerName = user?.full_name || user?.fullName || 'Equipment Owner'
  const ownerId = user?.owner_id || user?.ownerId || user?.id

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs h-16 sm:h-20 flex items-center px-4 sm:px-6 lg:px-8 justify-between">
        <div className="flex items-center space-x-3">
          {/* Mobile hamburger */}
          <button
            type="button"
            onClick={() => setIsMobileOpen(!isMobileOpen)}
            className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100"
            aria-label="Toggle navigation menu"
          >
            {isMobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          {/* Brand */}
          <Link to="/owner/dashboard" className="flex items-center space-x-3 group">
            <div className="w-10 h-10 rounded-2xl bg-emerald-800 text-white flex items-center justify-center shadow-xs group-hover:bg-emerald-900 transition-colors">
              <Tractor className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-xl font-extrabold text-slate-900 tracking-tight leading-none">
                Agri<span className="text-emerald-700">Rent</span>
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded mt-0.5 inline-block">
                Owner Portal
              </span>
            </div>
          </Link>
        </div>

        {/* Right Actions */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          <Link
            to="/owner/equipment/new"
            className="hidden sm:inline-flex items-center px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
            <span>List Machinery</span>
          </Link>

          <Link
            to="/profile"
            className="flex items-center space-x-2 p-1.5 sm:px-3 sm:py-1.5 rounded-xl hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-700 to-slate-900 text-white font-bold text-xs flex items-center justify-center shadow-xs">
              {getInitials(ownerName)}
            </div>
            <div className="hidden md:block text-left text-xs">
              <div className="font-bold text-slate-900 truncate max-w-[130px]">
                {ownerName}
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                ID: #{ownerId}
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="p-2 sm:px-3 sm:py-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl text-xs font-semibold flex items-center transition-colors"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline-block ml-1.5">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Container: Sidebar + Outlet */}
      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-slate-200 p-4 space-y-6 shrink-0 overflow-y-auto">
          {/* Owner Quick Fleet Badge */}
          <div className="p-3.5 bg-gradient-to-br from-emerald-50 to-green-50/50 rounded-2xl border border-emerald-100">
            <div className="flex items-center space-x-2 text-emerald-950 font-bold text-xs">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Machinery Owner Fleet</span>
            </div>
            <p className="text-[11px] text-emerald-800 mt-1 leading-snug">
              List agricultural equipment, approve rentals, and monitor earnings.
            </p>
          </div>

          {/* Operations Navigation Links */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-1.5">
              Fleet Operations
            </div>
            {navItems.map((item) => {
              const Icon = item.icon
              const isCurrent = item.to.includes('?')
                ? location.pathname + location.search === item.to
                : location.pathname === item.to

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isCurrent
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className={`w-4 h-4 ${isCurrent ? 'text-white' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </div>
                  {isCurrent && <ChevronRight className="w-3.5 h-3.5 text-white/80" />}
                </NavLink>
              )
            })}
          </div>

          {/* Future Modules Section (Clearly Labeled Placeholders) */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-1.5">
              Future Modules
            </div>
            {futureItems.map((f) => {
              const Icon = f.icon
              return (
                <button
                  key={f.label}
                  type="button"
                  onClick={() => setShowLevelModal(f)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors text-left"
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className="w-4 h-4 text-slate-300" />
                    <span>{f.label}</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wide bg-slate-100 text-slate-500 px-2 py-0.5 rounded">
                    {f.level}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Account Settings Shortcut */}
          <div className="pt-4 border-t border-slate-100 space-y-1">
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                `flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`
              }
            >
              <User className="w-4 h-4 text-slate-400" />
              <span>My Profile & Location</span>
            </NavLink>

            <Link
              to="/"
              className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <span>Public Website</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </Link>
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {isMobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden bg-black/40 backdrop-blur-xs flex">
            <div className="w-72 bg-white h-full p-5 flex flex-col justify-between shadow-xl">
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-800 text-white flex items-center justify-center">
                      <Tractor className="w-4 h-4 text-emerald-400" />
                    </div>
                    <span className="font-extrabold text-slate-900 text-base">AgriRent</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-700"
                    aria-label="Close menu"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Owner Info */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-xs font-bold text-slate-900">{ownerName}</div>
                  <div className="text-[11px] text-slate-500">{user?.email}</div>
                  <div className="text-[11px] text-emerald-700 font-semibold mt-1 flex items-center">
                    <MapPin className="w-3 h-3 mr-1" />
                    <span>Owner Portal Active</span>
                  </div>
                </div>

                <div className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon
                    const isCurrent = item.to.includes('?')
                      ? location.pathname + location.search === item.to
                      : location.pathname === item.to

                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setIsMobileOpen(false)}
                        className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-semibold ${
                          isCurrent
                            ? 'bg-emerald-700 text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </NavLink>
                    )
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-2">
                <Link
                  to="/profile"
                  onClick={() => setIsMobileOpen(false)}
                  className="flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <User className="w-4 h-4 text-slate-400" />
                  <span>My Profile & Location</span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Future Level Modal */}
      {showLevelModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                {showLevelModal.level}
              </span>
              <button
                type="button"
                onClick={() => setShowLevelModal(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h4 className="text-base font-bold text-slate-900 mb-2">{showLevelModal.label}</h4>
            <p className="text-xs text-slate-600 leading-relaxed mb-6">{showLevelModal.desc}</p>

            <button
              type="button"
              onClick={() => setShowLevelModal(null)}
              className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
