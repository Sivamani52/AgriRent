import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Shield,
  Users,
  Tractor,
  UserCog,
  ShieldCheck,
  CalendarCheck,
  AlertCircle,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
  ChevronRight,
  Activity,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import useLanguage from '../../hooks/useLanguage'
import superAdminService from '../../services/superAdminService'
import allocationService from '../../services/allocationService'
import Badge from '../../components/common/Badge'
import SpeakButton from '../../components/common/SpeakButton'
import DashboardImportantUpdates from '../../components/notifications/DashboardImportantUpdates'
import { getFriendlyBookingStatus } from '../../i18n/statusLabels'
import { DashboardSkeleton } from '../../components/common/Skeleton'
import UserAvatar from '../../components/common/UserAvatar'

export default function SuperAdminDashboard() {
  const { user } = useAuth()
  const { language, t } = useLanguage()

  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  const [stats, setStats] = useState({
    totalUsers: 0,
    totalFarmers: 0,
    totalOwners: 0,
    totalAreaAdmins: 0,
    totalEquipment: 0,
    pendingVerification: 0,
    totalBookings: 0,
    pendingBookings: 0,
    activeRentals: 0,
    completedRentals: 0,
    pendingComplaints: 0,
    unresolvedEscalations: 0,
    unassignedUsers: 0,
    pendingAreaAdminApps: 0,
    rejectedAreaAdminApps: 0,
    totalAreaAdminApps: 0,
    driverBookings: 0,
    equipmentWithDriver: 0,
  })

  const [recentUsers, setRecentUsers] = useState([])
  const [recentBookings, setRecentBookings] = useState([])
  const [pendingEquipmentList, setPendingEquipmentList] = useState([])
  const [disputes, setDisputes] = useState([])

  useEffect(() => {
    let isMounted = true

    Promise.all([
      superAdminService.getUsers({ limit: 6 }).catch(() => null),
      superAdminService.getUsers({ role: 'FARMER', limit: 1 }).catch(() => null),
      superAdminService.getUsers({ role: 'OWNER', limit: 1 }).catch(() => null),
      superAdminService.getAreaAdmins().catch(() => null),
      superAdminService.getAllPlatformEquipment().catch(() => []),
      superAdminService.getPendingEquipment().catch(() => null),
      superAdminService.getBookings({ limit: 6 }).catch(() => null),
      superAdminService.getBookings({ status: 'PENDING', limit: 1 }).catch(() => null),
      superAdminService.getBookings({ status: 'CONFIRMED', limit: 1 }).catch(() => null),
      superAdminService.getBookings({ status: 'IN_PROGRESS', limit: 1 }).catch(() => null),
      superAdminService.getBookings({ status: 'COMPLETED', limit: 1 }).catch(() => null),
      superAdminService.getDisputesDashboard().catch(() => null),
      allocationService.getSuperAdminAllocationsOverview().catch(() => null),
      superAdminService.getAreaAdminApplications().catch(() => null),
      superAdminService.getDriverServiceOverview().catch(() => null),
    ])
      .then(([
        usersRes,
        farmersRes,
        ownersRes,
        areaAdminsRes,
        allEq,
        pendingEqRes,
        bookingsRes,
        pendingBRes,
        confirmedBRes,
        inProgressBRes,
        completedBRes,
        disputesRes,
        allocRes,
        aaAppsRes,
        driverRes,
      ]) => {
        if (!isMounted) return

        const usersList = Array.isArray(usersRes?.data) ? usersRes.data : []
        const pendingEq = Array.isArray(pendingEqRes?.data) ? pendingEqRes.data : []
        const bookingsList = Array.isArray(bookingsRes?.data) ? bookingsRes.data : []
        const disputesList = Array.isArray(disputesRes?.data) ? disputesRes.data : []
        const areaAdminsList = Array.isArray(areaAdminsRes?.data) ? areaAdminsRes.data : []

        const pendingComplaints = disputesList.filter((d) =>
          ['OPEN', 'UNDER_ADMIN_REVIEW', 'EVIDENCE_REQUESTED'].includes(d.status)
        ).length
        const unresolvedEscalations = disputesList.filter(
          (d) => d.status === 'ESCALATED_TO_SUPER_ADMIN'
        ).length

        setStats({
          totalUsers: usersRes?.pagination?.total ?? usersList.length,
          totalFarmers: farmersRes?.pagination?.total ?? 0,
          totalOwners: ownersRes?.pagination?.total ?? 0,
          totalAreaAdmins: areaAdminsRes?.count ?? areaAdminsList.length,
          totalEquipment: Array.isArray(allEq) ? allEq.length : 0,
          pendingVerification: pendingEqRes?.count ?? pendingEq.length,
          totalBookings: bookingsRes?.pagination?.total ?? bookingsList.length,
          pendingBookings: pendingBRes?.pagination?.total ?? 0,
          activeRentals:
            (confirmedBRes?.pagination?.total ?? 0) + (inProgressBRes?.pagination?.total ?? 0),
          completedRentals: completedBRes?.pagination?.total ?? 0,
          pendingComplaints,
          unresolvedEscalations,
          unassignedUsers: Array.isArray(allocRes?.data?.awaitingUsers)
            ? allocRes.data.awaitingUsers.length
            : 0,
          pendingAreaAdminApps: aaAppsRes?.stats?.pending ?? 0,
          rejectedAreaAdminApps: aaAppsRes?.stats?.rejected ?? 0,
          totalAreaAdminApps: aaAppsRes?.stats?.total ?? 0,
          driverBookings: driverRes?.data?.totalDriverBookings ?? 0,
          equipmentWithDriver: driverRes?.data?.equipmentWithDriver ?? 0,
        })

        setRecentUsers(usersList.slice(0, 5))
        setRecentBookings(bookingsList.slice(0, 5))
        setPendingEquipmentList(pendingEq.slice(0, 5))
        setDisputes(disputesList)
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load Super Admin dashboard:', err)
        setError(err?.message || 'Unable to load platform dashboard statistics.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setError(null)
    setRefreshTrigger((prev) => prev + 1)
  }

  const recentActivities = useMemo(() => {
    const items = []

    recentUsers.forEach((u) => {
      items.push({
        id: `user-${u.id}`,
        title: `New ${u.role} registered: ${u.full_name}`,
        subtitle: u.email,
        timestamp: u.created_at,
        type: 'USER',
        to: '/super-admin/users',
      })
    })

    recentBookings.forEach((b) => {
      items.push({
        id: `booking-${b.booking_id}`,
        title: `Booking #${b.booking_id} (${b.status}): ${b.equipment_name}`,
        subtitle: `${b.farmer_name} → ${b.owner_name}`,
        timestamp: b.created_at,
        type: 'BOOKING',
        to: '/super-admin/bookings',
      })
    })

    disputes.slice(0, 5).forEach((d) => {
      items.push({
        id: `dispute-${d.disputeId}`,
        title: `Dispute #${d.disputeId} (${d.status}): ${d.disputeCategory}`,
        subtitle: `${d.equipment?.name || 'Machinery'} • Booking #${d.bookingId}`,
        timestamp: d.escalatedAt || d.createdAt,
        type: 'DISPUTE',
        to: d.status === 'ESCALATED_TO_SUPER_ADMIN' ? '/super-admin/escalations' : '/super-admin/complaints',
      })
    })

    return items
      .filter((x) => x.timestamp)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 6)
  }, [recentUsers, recentBookings, disputes])

  const escalatedList = useMemo(
    () => disputes.filter((d) => d.status === 'ESCALATED_TO_SUPER_ADMIN').slice(0, 4),
    [disputes]
  )

  if (loading) {
    return <DashboardSkeleton cards={12} />
  }

  if (error) {
    return (
      <div className="p-6 rounded-3xl bg-red-50 border border-red-200 text-red-900 max-w-2xl mx-auto my-12 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
        <h3 className="text-lg font-bold">Dashboard Load Error</h3>
        <p className="text-sm text-red-700">{error}</p>
        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Retry</span>
        </button>
      </div>
    )
  }

  const statCards = [
    {
      label: 'Total Registered Users',
      value: stats.totalUsers,
      icon: Users,
      tone: 'bg-[#f0fdf4] text-[#166534] border-green-200',
      to: '/super-admin/users',
    },
    {
      label: 'Total Farmers',
      value: stats.totalFarmers,
      icon: Users,
      tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      to: '/super-admin/users?role=FARMER',
    },
    {
      label: 'Equipment Owners',
      value: stats.totalOwners,
      icon: Tractor,
      tone: 'bg-sky-50 text-sky-800 border-sky-200',
      to: '/super-admin/users?role=OWNER',
    },
    {
      label: 'Area Administrators',
      value: stats.totalAreaAdmins,
      icon: UserCog,
      tone: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      to: '/super-admin/area-admins',
    },
    {
      label: 'Registered Equipment',
      value: stats.totalEquipment,
      icon: Tractor,
      tone: 'bg-emerald-50 text-[#166534] border-green-200',
      to: '/super-admin/equipment',
    },
    {
      label: 'Pending Verification',
      value: stats.pendingVerification,
      icon: ShieldCheck,
      tone: 'bg-amber-50 text-amber-800 border-amber-200',
      to: '/super-admin/equipment-verification',
    },
    {
      label: 'Total Bookings',
      value: stats.totalBookings,
      icon: CalendarCheck,
      tone: 'bg-slate-100 text-[#1e293b] border-slate-200',
      to: '/super-admin/bookings',
    },
    {
      label: 'Pending Bookings',
      value: stats.pendingBookings,
      icon: Clock,
      tone: 'bg-amber-50 text-amber-800 border-amber-200',
      to: '/super-admin/bookings',
    },
    {
      label: 'Active Rentals',
      value: stats.activeRentals,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-[#166534] border-green-200',
      to: '/super-admin/bookings',
    },
    {
      label: 'Completed Rentals',
      value: stats.completedRentals,
      icon: CheckCircle2,
      tone: 'bg-teal-50 text-teal-800 border-teal-200',
      to: '/super-admin/bookings',
    },
    {
      label: 'Pending Complaints',
      value: stats.pendingComplaints,
      icon: AlertCircle,
      tone: 'bg-orange-50 text-orange-800 border-orange-200',
      to: '/super-admin/complaints',
    },
    {
      label: 'Unresolved Escalations',
      value: stats.unresolvedEscalations,
      icon: ArrowUpRight,
      tone: 'bg-red-50 text-red-700 border-red-200',
      to: '/super-admin/escalations',
    },
    {
      label: 'Unassigned Users',
      value: stats.unassignedUsers,
      icon: AlertTriangle,
      tone: 'bg-amber-50 text-amber-800 border-amber-200',
      to: '/super-admin/allocations',
    },
    {
      label: 'Pending AA Applications',
      value: stats.pendingAreaAdminApps,
      icon: ShieldCheck,
      tone: 'bg-emerald-50 text-[#166534] border-green-200',
      to: '/super-admin/area-admin-applications',
    },
    {
      label: 'Rejected AA Applications',
      value: stats.rejectedAreaAdminApps,
      icon: AlertCircle,
      tone: 'bg-red-50 text-red-700 border-red-200',
      to: '/super-admin/area-admin-applications',
    },
    {
      label: 'Driver Service Overview',
      value: stats.driverBookings,
      icon: Tractor,
      tone: 'bg-sky-50 text-sky-800 border-sky-200',
      to: '/super-admin/bookings',
    },
  ]

  return (
    <div className="space-y-6 sm:space-y-8 text-left">
      {/* Welcome Banner */}
      <div className="rounded-3xl bg-[#166534] text-white p-6 sm:p-8 shadow-sm relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <UserAvatar user={user} size="lg" className="border-2 border-white/30 shadow-md hidden sm:flex" />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold text-[#f0fdf4]">
                  <Shield className="w-3.5 h-3.5 text-[#22c55e]" />
                  <span>Platform Governance &bull; SUPER_ADMIN</span>
                </div>
                <SpeakButton text={`${t('common.welcome', { name: user?.full_name || user?.fullName || 'Super Admin' })}. ${t('sa.dash.subtitle')}`} size="sm" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                {t('common.welcome', { name: user?.full_name || user?.fullName || 'Super Administrator' })}
              </h1>
              <p className="text-sm text-emerald-100 max-w-2xl leading-relaxed">
                {t('sa.dash.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t('common.refresh')}</span>
            </button>
            <Link
              to="/super-admin/escalations"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#22c55e] hover:bg-green-400 text-[#14532d] text-sm font-black transition-colors shadow-xs"
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>{t('sa.sec.disputes')} ({stats.unresolvedEscalations})</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Important Updates & Critical Platform Alerts */}
      <DashboardImportantUpdates
        role="SUPER_ADMIN"
        actionAlerts={[
          ...(stats.unresolvedEscalations > 0
            ? [
                {
                  id: 'sa-escalations',
                  priority: 'HIGH',
                  title: `${stats.unresolvedEscalations} Escalated Problem(s) Need Final Decision`,
                  message: 'Problems escalated by Area Admins await your binding resolution.',
                  to: '/super-admin/escalations',
                  ctaLabel: 'Review Escalations',
                },
              ]
            : []),
          ...(stats.pendingAreaAdminApps > 0
            ? [
                {
                  id: 'sa-aa-apps',
                  priority: 'HIGH',
                  title: `${stats.pendingAreaAdminApps} Area Admin Application(s) Pending Verification`,
                  message: 'Review self-registered Area Admin applicants and assign jurisdictions.',
                  to: '/super-admin/area-admin-applications',
                  ctaLabel: 'Review Applications',
                },
              ]
            : []),
          ...(stats.unassignedUsers > 0
            ? [
                {
                  id: 'sa-unassigned',
                  priority: 'HIGH',
                  title: `${stats.unassignedUsers} Farmer/Owner(s) Awaiting Area Admin Assignment`,
                  message: 'Assign an eligible Area Admin or adjust workload limits.',
                  to: '/super-admin/allocations',
                  ctaLabel: 'Assign Area Admins',
                },
              ]
            : []),
          ...(stats.pendingVerification > 0
            ? [
                {
                  id: 'sa-pending-eq',
                  priority: 'INFO',
                  title: `${stats.pendingVerification} Equipment Listing(s) Pending Approval`,
                  message: 'Review equipment approvals across regional jurisdictions.',
                  to: '/super-admin/equipment-verification',
                  ctaLabel: 'View Approvals',
                },
              ]
            : []),
        ]}
      />

      {/* Clear 10-Section Admin Navigation Strip (Section 8) */}
      <div className="bg-white rounded-3xl border border-[#e2e8f0] p-4 sm:p-5 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-slate-900">
            {t('sa.sec.overview')} — {language === 'te' ? 'ప్రధాన విభాగాలు' : 'Platform Sections'}
          </h2>
          <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
            {t('sa.dangerNote')}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {[
            { label: t('sa.sec.overview'), to: '/super-admin/dashboard' },
            { label: t('sa.sec.areaAdmins'), to: '/super-admin/area-admins' },
            { label: 'AREA ADMIN APPLICATIONS', to: '/super-admin/area-admin-applications' },
            { label: t('nav.sa.allocations'), to: '/super-admin/allocations' },
            { label: t('sa.sec.owners'), to: '/super-admin/users?role=OWNER' },
            { label: t('sa.sec.farmers'), to: '/super-admin/users?role=FARMER' },
            { label: t('sa.sec.equipment'), to: '/super-admin/equipment' },
            { label: t('sa.sec.bookings'), to: '/super-admin/bookings' },
            { label: t('sa.sec.disputes'), to: '/super-admin/escalations' },
            { label: t('sa.sec.refunds'), to: '/super-admin/payments' },
            { label: t('sa.sec.reports'), to: '/super-admin/complaints' },
            { label: t('sa.sec.activity'), to: '/super-admin/activity' },
          ].map((sec) => (
            <Link
              key={sec.label}
              to={sec.to}
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-[#f0fdf4] border border-slate-200 hover:border-[#166534] text-sm font-bold text-slate-800 hover:text-[#166534] text-center transition-colors"
            >
              {sec.label}
            </Link>
          ))}
        </div>
      </div>

      {/* 12 Platform-Wide KPI Stat Cards */}
      <div>
        <h2 className="text-sm font-bold text-[#64748b] uppercase tracking-wider mb-3">
          {t('sa.pendingHeading')} &amp; {language === 'te' ? 'లైవ్ గణాంకాలు' : 'Live Platform Numbers'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {statCards.map((card) => {
            const Icon = card.icon
            return (
              <Link
                key={card.label}
                to={card.to}
                className="bg-white p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] hover:border-[#22c55e] shadow-2xs hover:shadow-sm transition-all flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#64748b] truncate">{card.label}</p>
                  <p className="text-2xl font-black text-[#1e293b] mt-1">{card.value}</p>
                </div>
                <div
                  className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${card.tone}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </Link>
            )
          })}
        </div>
      </div>

      {/* Main Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pending Administrative Tasks (6 cols) */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-[#e2e8f0] shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#1e293b] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#166534]" />
              <span>Pending Administrative Tasks</span>
            </h3>
            <Link
              to="/super-admin/equipment-verification"
              className="text-xs font-bold text-[#166534] hover:underline flex items-center gap-1"
            >
              <span>All Queues</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {/* Area Admin Applications Queue Alert */}
            <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#166534]">
                  {stats.pendingAreaAdminApps} Pending Area Admin Applications ({stats.totalAreaAdminApps} Total)
                </p>
                <p className="text-[11px] text-[#475569] mt-0.5">
                  Verify applicant location & office details before granting Area Admin access.
                </p>
              </div>
              <Link
                to="/super-admin/area-admin-applications"
                className="px-3 py-1.5 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] shrink-0"
              >
                Review Apps
              </Link>
            </div>

            {/* Escalated Disputes Alert */}
            <div className="p-3.5 rounded-2xl bg-red-50/70 border border-red-200 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-red-900">
                  {stats.unresolvedEscalations} Escalated Disputes Requiring Final Ruling
                </p>
                <p className="text-[11px] text-red-700 mt-0.5">
                  Cases escalated by Area Admins await Super Admin binding decision.
                </p>
              </div>
              <Link
                to="/super-admin/escalations"
                className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 shrink-0"
              >
                Adjudicate
              </Link>
            </div>

            {/* Equipment Verification Alert */}
            <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-amber-900">
                  {stats.pendingVerification} Machinery Listings Awaiting Verification
                </p>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  Pending inspection & verification before farmers can book.
                </p>
              </div>
              <Link
                to="/super-admin/equipment-verification"
                className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 shrink-0"
              >
                Inspect Queue
              </Link>
            </div>

            {/* Priority Escalated Cases List */}
            {escalatedList.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-bold text-[#64748b] uppercase">
                  Priority Escalations
                </p>
                {escalatedList.map((esc) => (
                  <Link
                    key={esc.disputeId}
                    to={`/super-admin/escalations?dispute_id=${esc.disputeId}`}
                    className="flex items-center justify-between p-3 rounded-xl border border-[#e2e8f0] hover:border-[#166534] bg-[#f8fafc] transition-colors gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1e293b] truncate">
                        Case #{esc.disputeId}: {esc.disputeCategory}
                      </p>
                      <p className="text-[11px] text-[#64748b] truncate">
                        {esc.equipment?.name} &bull; Farmer: {esc.farmer?.name}
                      </p>
                    </div>
                    <Badge variant="danger" size="sm">
                      ESCALATED
                    </Badge>
                  </Link>
                ))}
              </div>
            )}

            {/* Pending Equipment Preview */}
            {pendingEquipmentList.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-bold text-[#64748b] uppercase">
                  Awaiting Verification
                </p>
                {pendingEquipmentList.slice(0, 3).map((eq) => (
                  <Link
                    key={eq.id}
                    to="/super-admin/equipment-verification"
                    className="flex items-center justify-between p-3 rounded-xl border border-[#e2e8f0] hover:border-[#166534] bg-[#f8fafc] transition-colors gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1e293b] truncate">{eq.name}</p>
                      <p className="text-[11px] text-[#64748b] truncate">
                        Owner: {eq.owner_name} &bull; {eq.district || 'Area N/A'}
                      </p>
                    </div>
                    <Badge variant="warning" size="sm">
                      PENDING
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Platform Activities (6 cols) */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-[#e2e8f0] shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#1e293b] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#166534]" />
              <span>Recent Platform Activity</span>
            </h3>
            <Link
              to="/super-admin/activity"
              className="text-xs font-bold text-[#166534] hover:underline flex items-center gap-1"
            >
              <span>View Stream</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentActivities.length === 0 ? (
            <p className="text-xs text-[#64748b] py-6 text-center">
              No recent platform activity recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentActivities.map((act) => (
                <Link
                  key={act.id}
                  to={act.to}
                  className="flex items-start justify-between gap-3 p-3 rounded-2xl border border-[#e2e8f0] hover:bg-[#f0fdf4]/50 transition-colors"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-bold text-[#1e293b] truncate">{act.title}</p>
                    <p className="text-[11px] text-[#64748b] truncate">{act.subtitle}</p>
                  </div>
                  <span className="text-[10px] font-medium text-[#64748b] shrink-0 whitespace-nowrap">
                    {new Date(act.timestamp).toLocaleDateString()}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Recently Registered Users + Recent Booking Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recently Registered Users */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-[#e2e8f0] shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#1e293b] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#166534]" />
              <span>Recently Registered Users</span>
            </h3>
            <Link
              to="/super-admin/users"
              className="text-xs font-bold text-[#166534] hover:underline flex items-center gap-1"
            >
              <span>Manage Users</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentUsers.length === 0 ? (
            <p className="text-xs text-[#64748b] py-6 text-center">No users found.</p>
          ) : (
            <>
              <div className="md:hidden space-y-2.5">
                {recentUsers.map((u) => (
                  <div key={`sau-${u.id}`} className="p-3.5 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1e293b] truncate">{u.full_name}</span>
                      <Badge
                        variant={u.status === 'ACTIVE' ? 'success' : u.status === 'SUSPENDED' ? 'warning' : 'danger'}
                        size="sm"
                      >
                        {u.status}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-[#64748b] truncate">{u.email}</p>
                    <p className="text-[11px] font-semibold text-[#166534]">{u.role}</p>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] text-[#64748b] font-bold">
                      <th className="py-2.5 pr-3">User</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {recentUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-bold text-[#1e293b]">{u.full_name}</p>
                          <p className="text-[11px] text-[#64748b]">{u.email}</p>
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge variant="neutral" size="sm">
                            {u.role}
                          </Badge>
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <Badge
                            variant={
                              u.status === 'ACTIVE'
                                ? 'success'
                                : u.status === 'SUSPENDED'
                                ? 'warning'
                                : 'danger'
                            }
                            size="sm"
                          >
                            {u.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Recent Booking Activities */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-[#e2e8f0] shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#1e293b] flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-[#166534]" />
              <span>Recent Booking Activities</span>
            </h3>
            <Link
              to="/super-admin/bookings"
              className="text-xs font-bold text-[#166534] hover:underline flex items-center gap-1"
            >
              <span>All Bookings</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentBookings.length === 0 ? (
            <p className="text-xs text-[#64748b] py-6 text-center">No bookings recorded yet.</p>
          ) : (
            <>
              <div className="md:hidden space-y-2.5">
                {recentBookings.map((b) => (
                  <div key={`sab-${b.booking_id}`} className="p-3.5 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1e293b] truncate">
                        #{b.booking_id} &bull; {b.equipment_name}
                      </span>
                      <Badge
                        variant={
                          b.status === 'COMPLETED' || b.status === 'CONFIRMED'
                            ? 'success'
                            : b.status === 'CANCELLED' || b.status === 'REJECTED' || b.status === 'DISPUTED'
                            ? 'danger'
                            : 'warning'
                        }
                        size="sm"
                      >
                        {getFriendlyBookingStatus(b.status, language).label}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-[#64748b]">
                      {b.farmer_name} &bull; ₹{Number(b.total_amount || 0).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] text-[#64748b] font-bold">
                      <th className="py-2.5 pr-3">Booking & Equipment</th>
                      <th className="py-2.5 px-3">Farmer</th>
                      <th className="py-2.5 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {recentBookings.map((b) => (
                      <tr key={b.booking_id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-bold text-[#1e293b]">
                            #{b.booking_id} &bull; {b.equipment_name}
                          </p>
                          <p className="text-[11px] text-[#64748b]">
                            ₹{Number(b.total_amount || 0).toLocaleString()}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 text-[#64748b]">{b.farmer_name}</td>
                        <td className="py-2.5 pl-3 text-right">
                          <Badge
                            variant={
                              b.status === 'COMPLETED' || b.status === 'CONFIRMED'
                                ? 'success'
                                : b.status === 'CANCELLED' || b.status === 'REJECTED' || b.status === 'DISPUTED'
                                ? 'danger'
                                : 'warning'
                            }
                            size="sm"
                          >
                            {getFriendlyBookingStatus(b.status, language).label}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
