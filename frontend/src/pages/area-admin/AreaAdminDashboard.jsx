import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  Tractor,
  ShieldCheck,
  PhoneCall,
  CalendarCheck,
  Scale,
  ArrowUpRight,
  MapPin,
  Clock,
  RotateCcw,
  AlertTriangle,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import useLanguage from '../../hooks/useLanguage'
import areaAdminService from '../../services/areaAdminService'
import locationService from '../../services/locationService'
import allocationService from '../../services/allocationService'
import Badge from '../../components/common/Badge'
import SpeakButton from '../../components/common/SpeakButton'
import DashboardImportantUpdates from '../../components/notifications/DashboardImportantUpdates'
import { getFriendlyBookingStatus } from '../../i18n/statusLabels'
import { DashboardSkeleton } from '../../components/common/Skeleton'
import UserAvatar from '../../components/common/UserAvatar'

export default function AreaAdminDashboard() {
  const { user } = useAuth()
  const { language, t } = useLanguage()
  const adminLocationId = user?.location_id || user?.locationId

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Data states
  const [jurisdiction, setJurisdiction] = useState(null)
  const [farmers, setFarmers] = useState([])
  const [pendingEquipment, setPendingEquipment] = useState([])
  const [bookings, setBookings] = useState([])
  const [bookingTotals, setBookingTotals] = useState({ total: null, pending: 0, active: 0, completed: 0 })
  const [disputes, setDisputes] = useState([])
  const [assistanceRequests, setAssistanceRequests] = useState([])

  const loadData = useCallback(() => {
    let isMounted = true
    Promise.all([
      areaAdminService.getFarmers({ limit: 100 }).catch(() => ({ data: [] })),
      areaAdminService.getPendingEquipment().catch(() => ({ data: [] })),
      areaAdminService.getBookings({ limit: 100 }).catch(() => ({ data: [] })),
      areaAdminService.getBookings({ status: 'PENDING', limit: 1 }).catch(() => null),
      areaAdminService.getBookings({ status: 'CONFIRMED', limit: 1 }).catch(() => null),
      areaAdminService.getBookings({ status: 'IN_PROGRESS', limit: 1 }).catch(() => null),
      areaAdminService.getBookings({ status: 'COMPLETED', limit: 1 }).catch(() => null),
      areaAdminService.getRefundDisputes().catch(() => ({ data: [] })),
      allocationService.getAssignedAssistanceRequests().catch(() => ({ data: [] })),
      adminLocationId
        ? locationService.getLocationById(adminLocationId).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([farmersRes, pendingEqRes, bookingsRes, pendingBRes, confBRes, progBRes, compBRes, disputesRes, assistRes, locRes]) => {
        if (!isMounted) return
        const bList = Array.isArray(bookingsRes?.data) ? bookingsRes.data : []
        setFarmers(Array.isArray(farmersRes?.data) ? farmersRes.data : [])
        setPendingEquipment(Array.isArray(pendingEqRes?.data) ? pendingEqRes.data : [])
        setBookings(bList)
        setBookingTotals({
          total: bookingsRes?.pagination?.total ?? bList.length,
          pending: pendingBRes?.pagination?.total ?? bList.filter((b) => b.status === 'PENDING').length,
          active:
            confBRes && progBRes
              ? (confBRes?.pagination?.total ?? 0) + (progBRes?.pagination?.total ?? 0)
              : bList.filter((b) => ['CONFIRMED', 'IN_PROGRESS', 'IN_USE'].includes(b.status)).length,
          completed: compBRes?.pagination?.total ?? bList.filter((b) => b.status === 'COMPLETED').length,
        })
        setDisputes(Array.isArray(disputesRes?.data) ? disputesRes.data : [])
        setAssistanceRequests(Array.isArray(assistRes?.data) ? assistRes.data : [])
        if (locRes?.success && locRes.data) {
          setJurisdiction(locRes.data)
        }
        setLoading(false)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load Area Admin dashboard:', err)
        setError(err?.message || 'Failed to load regional dashboard metrics. Please try again.')
        setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [adminLocationId])

  useEffect(() => {
    const cleanup = loadData()
    return cleanup
  }, [loadData])

  const handleRetry = () => {
    setLoading(true)
    setError(null)
    loadData()
  }

  // Computed metrics strictly from actual backend responses
  const metrics = useMemo(() => {
    const ownerIds = new Set()
    bookings.forEach((b) => {
      if (b.owner_id) ownerIds.add(b.owner_id)
    })
    pendingEquipment.forEach((e) => {
      if (e.owner_id) ownerIds.add(e.owner_id)
    })

    const pendingRequests = bookingTotals.pending
    const activeRentals = bookingTotals.active
    const completedRentals = bookingTotals.completed

    const openDisputes = disputes.filter((d) =>
      ['OPEN', 'UNDER_ADMIN_REVIEW', 'EVIDENCE_REQUESTED'].includes(d.case_status)
    ).length
    const escalatedDisputes = disputes.filter(
      (d) => d.case_status === 'ESCALATED_TO_SUPER_ADMIN'
    ).length

    const openAssistFarmer = assistanceRequests.filter(
      (a) => a.requester_role === 'FARMER' && ['PENDING', 'IN_PROGRESS'].includes(a.status)
    ).length
    const openAssistOwner = assistanceRequests.filter(
      (a) => a.requester_role === 'OWNER' && ['PENDING', 'IN_PROGRESS'].includes(a.status)
    ).length

    return {
      totalFarmers: farmers.length,
      totalOwners: ownerIds.size,
      pendingEquipmentCount: pendingEquipment.length,
      totalBookings: bookingTotals.total ?? bookings.length,
      assistedBookingsCount: bookings.filter(
        (b) => b.booking_source === 'AREA_ADMIN_ASSISTED' || Boolean(b.assisted_by_user_id)
      ).length,
      assistedPendingCount: bookings.filter(
        (b) => (b.booking_source === 'AREA_ADMIN_ASSISTED' || Boolean(b.assisted_by_user_id)) && b.status === 'PENDING'
      ).length,
      assistedAcceptedCount: bookings.filter(
        (b) => (b.booking_source === 'AREA_ADMIN_ASSISTED' || Boolean(b.assisted_by_user_id)) && b.status === 'ACCEPTED'
      ).length,
      assistedRejectedCount: bookings.filter(
        (b) => (b.booking_source === 'AREA_ADMIN_ASSISTED' || Boolean(b.assisted_by_user_id)) && b.status === 'REJECTED'
      ).length,
      driverBookingsCount: bookings.filter((b) => b.booking_type === 'EQUIPMENT_WITH_DRIVER').length,
      pendingRequests,
      activeRentals,
      completedRentals,
      openDisputes,
      escalatedDisputes,
      openAssistFarmer,
      openAssistOwner,
      openAssistTotal: openAssistFarmer + openAssistOwner,
    }
  }, [farmers, pendingEquipment, bookings, bookingTotals, disputes, assistanceRequests])

  if (loading) {
    return <DashboardSkeleton cards={8} />
  }

  if (error) {
    return (
      <div className="p-6 rounded-3xl bg-red-50 border border-red-200 text-red-900 max-w-2xl mx-auto my-12 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
        <h3 className="text-lg font-bold">Dashboard Error</h3>
        <p className="text-sm text-red-700">{error}</p>
        <button
          type="button"
          onClick={handleRetry}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Retry</span>
        </button>
      </div>
    )
  }

  const jurisdictionTitle = jurisdiction
    ? `${jurisdiction.mandal ? `${jurisdiction.mandal} Mandal, ` : ''}${jurisdiction.district || ''}${
        jurisdiction.state ? ` (${jurisdiction.state})` : ''
      }`
    : `Assigned Area (Location #${adminLocationId || 1})`

  return (
    <div className="space-y-6 sm:space-y-8 text-left">
      {/* 1. Welcome Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#14532d] via-[#166534] to-[#1e3a29] text-white p-6 sm:p-8 shadow-sm relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-64 h-64 bg-emerald-400/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-2xl">
            <UserAvatar user={user} size="lg" className="border-2 border-white/30 shadow-md hidden sm:flex" />
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-emerald-200 text-xs font-semibold">
                <MapPin className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>{jurisdictionTitle}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Welcome, {user?.full_name || user?.fullName || 'Area Administrator'}
              </h1>

              <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
                Regional administration desk for <strong>{jurisdictionTitle}</strong>. Verify local equipment, assist farmers with reservations, monitor field rentals, and investigate condition disputes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2.5 shrink-0">
            <Link
              to="/area-admin/equipment-verification"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#166534] text-xs font-bold hover:bg-emerald-50 transition-all shadow-xs"
            >
              <ShieldCheck className="w-4 h-4 text-[#166534]" />
              <span>Verify Equipment ({metrics.pendingEquipmentCount})</span>
            </Link>

            <Link
              to="/area-admin/assisted-bookings"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#22c55e] text-white text-xs font-bold hover:bg-[#16a34a] transition-all shadow-xs"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Assist Booking</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 1B. Important Updates & Next Actions */}
      <DashboardImportantUpdates
        role="AREA_ADMIN"
        actionAlerts={[
          ...(metrics.pendingEquipmentCount > 0
            ? [
                {
                  id: 'aa-eq-pending',
                  priority: 'ACTION',
                  title: `New Equipment Waiting for Approval (${metrics.pendingEquipmentCount})`,
                  message:
                    'Equipment submissions with photos/videos are waiting for your inspection and approval.',
                  to: '/area-admin/equipment-verification',
                  ctaLabel: 'Review Equipment',
                },
              ]
            : []),
          ...(metrics.openAssistTotal > 0
            ? [
                {
                  id: 'aa-assist-open',
                  priority: 'ACTION',
                  title: `Help Requests Waiting (${metrics.openAssistFarmer} Farmer, ${metrics.openAssistOwner} Owner)`,
                  message: 'Assigned farmers or owners asked for assistance. Respond and resolve.',
                  to: '/area-admin/assistance',
                  ctaLabel: 'Open Help Requests',
                },
              ]
            : []),
          ...(metrics.openDisputes > 0
            ? [
                {
                  id: 'aa-prob-open',
                  priority: 'HIGH',
                  title: `Reported Problems Waiting Review (${metrics.openDisputes})`,
                  message: 'Review booking evidence and notes or escalate unresolved issues.',
                  to: '/area-admin/complaints',
                  ctaLabel: 'Review Problems',
                },
              ]
            : []),
          ...(metrics.driverBookingsCount > 0
            ? [
                {
                  id: 'aa-driver-bookings',
                  priority: 'INFO',
                  title: `Local Driver-Assisted Bookings (${metrics.driverBookingsCount})`,
                  message: 'Monitor Equipment + Driver bookings within your authorized jurisdiction.',
                  to: '/area-admin/bookings',
                  ctaLabel: 'Monitor Bookings',
                },
              ]
            : []),
        ]}
      />

      {/* 2. Stats Grid */}
      <div>
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="text-sm font-bold text-[#64748b] uppercase tracking-wider">
            Assigned Area Key Metrics
          </h2>
          <span className="text-xs text-[#94a3b8]">Live backend synchronization</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <Link
            to="/area-admin/farmers"
            className="group bg-white p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] hover:border-green-300 hover:shadow-xs transition-all space-y-2 block"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748b]">Local Farmers</span>
              <div className="w-8 h-8 rounded-xl bg-green-50 text-[#166534] flex items-center justify-center group-hover:bg-[#166534] group-hover:text-white transition-colors">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-[#1e293b]">
              {metrics.totalFarmers}
            </div>
            <p className="text-[11px] text-[#64748b]">Registered in area</p>
          </Link>

          <Link
            to="/area-admin/owners"
            className="group bg-white p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] hover:border-green-300 hover:shadow-xs transition-all space-y-2 block"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748b]">Equipment Owners</span>
              <div className="w-8 h-8 rounded-xl bg-green-50 text-[#166534] flex items-center justify-center group-hover:bg-[#166534] group-hover:text-white transition-colors">
                <Tractor className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-[#1e293b]">
              {metrics.totalOwners}
            </div>
            <p className="text-[11px] text-[#64748b]">Machinery owners</p>
          </Link>

          <Link
            to="/area-admin/equipment-verification"
            className="group bg-white p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] hover:border-amber-300 hover:shadow-xs transition-all space-y-2 block"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748b]">Pending Verifications</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center group-hover:bg-amber-600 group-hover:text-white transition-colors">
                <ShieldAlert className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-amber-600">
              {metrics.pendingEquipmentCount}
            </div>
            <p className="text-[11px] text-[#64748b]">Awaiting physical inspection</p>
          </Link>

          <Link
            to="/area-admin/bookings"
            className="group bg-white p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] hover:border-blue-300 hover:shadow-xs transition-all space-y-2 block"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748b]">Total Bookings</span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <CalendarCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-[#1e293b]">
              {metrics.totalBookings}
            </div>
            <p className="text-[11px] text-[#64748b]">Reservations in area</p>
          </Link>

          <Link
            to="/area-admin/bookings?status=PENDING"
            className="group bg-white p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] hover:border-slate-300 hover:shadow-xs transition-all space-y-2 block"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748b]">Awaiting Owner</span>
              <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-[#1e293b]">
              {metrics.pendingRequests}
            </div>
            <p className="text-[11px] text-[#64748b]">Pending owner approval</p>
          </Link>

          <Link
            to="/area-admin/bookings?status=IN_PROGRESS"
            className="group bg-white p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] hover:border-green-300 hover:shadow-xs transition-all space-y-2 block"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748b]">Active Rentals</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Tractor className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-emerald-700">
              {metrics.activeRentals}
            </div>
            <p className="text-[11px] text-[#64748b]">Handover completed</p>
          </Link>

          <Link
            to="/area-admin/complaints"
            className="group bg-white p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] hover:border-amber-300 hover:shadow-xs transition-all space-y-2 block"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748b]">Pending Disputes</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Scale className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-amber-700">
              {metrics.openDisputes}
            </div>
            <p className="text-[11px] text-[#64748b]">Under regional review</p>
          </Link>

          <Link
            to="/area-admin/escalations"
            className="group bg-white p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] hover:border-purple-300 hover:shadow-xs transition-all space-y-2 block"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748b]">Super Admin Escalations</span>
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-purple-700">
              {metrics.escalatedDisputes}
            </div>
            <p className="text-[11px] text-[#64748b]">Escalated cases</p>
          </Link>
        </div>
      </div>

      {/* 3. Task-First Quick Cards (Section 7) */}
      <div className="bg-white rounded-3xl border border-[#e2e8f0] p-4 sm:p-5 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#1e293b]">
            {t('aa.pendingHeading')} ({jurisdiction?.district || 'Your Area'})
          </h2>
          <SpeakButton
            text={`${t('aa.dash.subtitle', { area: jurisdiction?.district || 'your assigned area' })}`}
            size="sm"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <Link
            to="/area-admin/equipment-verification"
            className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 hover:border-amber-400 flex items-center justify-between transition-colors"
          >
            <span className="text-sm font-bold text-amber-950">{t('aa.card.waiting')}</span>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-600 text-white text-xs font-black">
              {pendingEquipment.length}
            </span>
          </Link>
          <Link
            to="/area-admin/assisted-bookings"
            className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 hover:border-[#166534] flex items-center justify-between transition-colors"
          >
            <span className="text-sm font-bold text-[#166534]">{t('aa.card.assistance')}</span>
            <PhoneCall className="w-4 h-4 text-[#166534]" />
          </Link>
          <Link
            to="/area-admin/farmers"
            className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-[#166534] flex items-center justify-between transition-colors"
          >
            <span className="text-sm font-bold text-slate-800">{t('aa.card.farmers')}</span>
            <span className="text-xs font-black text-slate-700">{farmers.length}</span>
          </Link>
          <Link
            to="/area-admin/complaints"
            className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-[#166534] flex items-center justify-between transition-colors"
          >
            <span className="text-sm font-bold text-slate-800">{t('aa.card.disputes')}</span>
            <span className="text-xs font-black text-slate-700">{disputes.length}</span>
          </Link>
          <Link
            to="/area-admin/assistance"
            className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 hover:border-[#166534] flex items-center justify-between transition-colors"
          >
            <span className="text-sm font-bold text-[#166534]">{t('nav.aa.assistance')}</span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#166534] text-white text-xs font-black">
              {metrics.openAssistTotal}
            </span>
          </Link>
        </div>
      </div>

      {/* 3B. Assisted Booking & Public Profile Management Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white rounded-3xl border-2 border-emerald-200 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#f0fdf4] text-[#166534] border border-green-200 text-[11px] font-extrabold uppercase">
                Farmer Facilitation Desk
              </span>
              <h2 className="text-lg font-black text-slate-900 mt-1">Assisted Booking</h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Help farmers book agricultural machinery in 4 simple steps. Bookings belong to the farmer and still require owner acceptance.
              </p>
            </div>
            <Link
              to="/area-admin/assisted-bookings"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#166534] hover:bg-[#14532d] text-white text-sm font-black shadow-xs shrink-0"
            >
              <span>+ Create Assisted Booking</span>
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <Link to="/area-admin/bookings" className="p-3 rounded-2xl bg-slate-50 border border-slate-200 hover:border-[#166534]">
              <span className="block text-[11px] text-slate-600 font-semibold">Assisted Total</span>
              <span className="text-xl font-black text-slate-900">{metrics.assistedBookingsCount}</span>
            </Link>
            <Link to="/area-admin/bookings?status=PENDING" className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
              <span className="block text-[11px] text-amber-800 font-semibold">Pending Owner</span>
              <span className="text-xl font-black text-amber-900">{metrics.assistedPendingCount}</span>
            </Link>
            <Link to="/area-admin/bookings?status=ACCEPTED" className="p-3 rounded-2xl bg-blue-50 border border-blue-200">
              <span className="block text-[11px] text-blue-800 font-semibold">Accepted / Pay Due</span>
              <span className="text-xl font-black text-blue-900">{metrics.assistedAcceptedCount}</span>
            </Link>
            <Link to="/area-admin/bookings?status=REJECTED" className="p-3 rounded-2xl bg-red-50 border border-red-200">
              <span className="block text-[11px] text-red-800 font-semibold">Rejected</span>
              <span className="text-xl font-black text-red-900">{metrics.assistedRejectedCount}</span>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-4 bg-gradient-to-br from-[#f0fdf4] to-white rounded-3xl border border-green-300 p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-white text-[#166534] border border-green-200 text-[11px] font-extrabold">
              Visible to Assigned Farmers &amp; Owners
            </span>
            <h2 className="text-lg font-black text-slate-900">My Public Profile</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Manage your optional Cloudinary photo, official phone/email, working hours, and separate office address + GPS coordinates.
            </p>
          </div>
          <Link
            to="/area-admin/public-profile"
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-white hover:bg-green-50 text-[#166534] border-2 border-[#166534] text-sm font-black transition-colors"
          >
            <span>Manage Public Profile</span>
          </Link>
        </div>
      </div>

      {/* 4. Activity Streams */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#1e293b]">Recent Area Bookings</h3>
              <p className="text-xs text-[#64748b]">Latest machinery rental activities</p>
            </div>
            <Link
              to="/area-admin/bookings"
              className="text-xs font-semibold text-[#166534] hover:underline flex items-center gap-1"
            >
              <span>View All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {bookings.length === 0 ? (
            <div className="p-8 text-center bg-[#f8fafc] rounded-2xl border border-dashed border-[#cbd5e1] text-[#64748b] text-xs">
              No recent bookings found in your assigned area.
            </div>
          ) : (
            <div className="space-y-2.5">
              {bookings.slice(0, 5).map((b) => (
                <div
                  key={b.booking_id}
                  className="flex items-center justify-between p-3.5 rounded-2xl border border-[#e2e8f0] hover:bg-slate-50 transition-colors gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-[#1e293b] truncate">
                        {b.equipment_name}
                      </span>
                      <span className="text-[10px] text-[#94a3b8]">#{b.booking_id}</span>
                      {b.assisted_by_user_id && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[10px] font-bold">
                          Assisted
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#64748b] truncate mt-0.5">
                      Farmer: <strong>{b.farmer_name}</strong> &bull; Owner: {b.owner_name}
                    </p>
                    <p className="text-[10px] text-[#94a3b8] mt-0.5">
                      {b.start_date} &rarr; {b.end_date} &bull; ₹{Number(b.total_amount).toLocaleString()}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <Badge
                      variant={
                        ['COMPLETED', 'CONFIRMED'].includes(b.status)
                          ? 'success'
                          : b.status === 'PENDING'
                          ? 'warning'
                          : b.status === 'CANCELLED'
                          ? 'danger'
                          : 'default'
                      }
                      size="sm"
                    >
                      {getFriendlyBookingStatus(b.status, language).label}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#1e293b]">Equipment Verification</h3>
                <p className="text-xs text-[#64748b]">Pending physical inspection</p>
              </div>
              <Link
                to="/area-admin/equipment-verification"
                className="text-xs font-semibold text-[#166534] hover:underline flex items-center gap-1"
              >
                <span>Queue ({pendingEquipment.length})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {pendingEquipment.length === 0 ? (
              <div className="p-6 text-center bg-[#f0fdf4] rounded-2xl border border-green-200 text-[#166534] text-xs">
                All registered equipment in your area is verified!
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingEquipment.slice(0, 3).map((eq) => (
                  <div
                    key={eq.id}
                    className="p-3 rounded-2xl border border-amber-200 bg-amber-50/50 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#1e293b] truncate">{eq.name}</p>
                      <p className="text-[11px] text-[#64748b] truncate">
                        Owner: {eq.owner_name} &bull; ₹{eq.price_per_day}/day
                      </p>
                    </div>
                    <Link
                      to="/area-admin/equipment-verification"
                      className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold text-[10px] hover:bg-amber-700 transition-colors shrink-0"
                    >
                      Review
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#1e293b]">Complaints & Disputes</h3>
                <p className="text-xs text-[#64748b]">Regional condition disputes</p>
              </div>
              <Link
                to="/area-admin/complaints"
                className="text-xs font-semibold text-[#166534] hover:underline flex items-center gap-1"
              >
                <span>View All ({disputes.length})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {disputes.length === 0 ? (
              <div className="p-6 text-center bg-[#f8fafc] rounded-2xl border border-dashed border-[#cbd5e1] text-[#64748b] text-xs">
                No active complaints or condition disputes in this area.
              </div>
            ) : (
              <div className="space-y-2.5">
                {disputes.slice(0, 3).map((d) => (
                  <div
                    key={d.dispute_id}
                    className="p-3 rounded-2xl border border-[#e2e8f0] hover:bg-slate-50 transition-colors text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#1e293b]">
                        #{d.dispute_id} &bull; {d.dispute_category}
                      </span>
                      <Badge
                        variant={
                          d.case_status === 'RESOLVED'
                            ? 'success'
                            : d.case_status === 'ESCALATED_TO_SUPER_ADMIN'
                            ? 'danger'
                            : 'warning'
                        }
                        size="sm"
                      >
                        {d.case_status}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-[#64748b] line-clamp-1">
                      {d.dispute_reason}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
