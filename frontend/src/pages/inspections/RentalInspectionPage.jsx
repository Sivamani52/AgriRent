import { useState, useEffect, useCallback, useMemo } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ClipboardCheck,
  ArrowLeft,
  RotateCcw,
  AlertCircle,
  Search,
  Tractor,
  Calendar,
  ShieldAlert,
  Scale,
  ArrowRight,
  Clock,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import bookingService from '../../services/bookingService'
import areaAdminService from '../../services/areaAdminService'
import superAdminService from '../../services/superAdminService'
import inspectionService from '../../services/inspectionService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import RentalStatusCard from '../../components/inspections/RentalStatusCard'
import InitialInspectionForm from '../../components/inspections/InitialInspectionForm'
import HandoverConfirmation from '../../components/inspections/HandoverConfirmation'
import ReturnInspectionForm from '../../components/inspections/ReturnInspectionForm'
import ReturnConfirmation from '../../components/inspections/ReturnConfirmation'
import InspectionHistory from '../../components/inspections/InspectionHistory'

const PORTAL_BASE_BY_ROLE = {
  FARMER: '/farmer',
  OWNER: '/owner',
  AREA_ADMIN: '/area-admin',
  SUPER_ADMIN: '/super-admin',
}

const INSPECTABLE_STATUSES = ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'DISPUTED']

const STATUS_BADGE_VARIANT = {
  CONFIRMED: 'info',
  IN_PROGRESS: 'warning',
  COMPLETED: 'success',
  DISPUTED: 'danger',
}

function getActionLabel(status, role) {
  if (status === 'CONFIRMED') {
    return role === 'FARMER' ? 'Check & Confirm Before Receiving' : 'Check Before Giving Equipment'
  }
  if (status === 'IN_PROGRESS') {
    return role === 'FARMER' ? 'Return Equipment & Check Condition' : 'Check After Returning Equipment'
  }
  return 'View Equipment Condition Report'
}

export default function RentalInspectionPage() {
  const { bookingId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const role = user?.role || 'FARMER'
  const portalBase = PORTAL_BASE_BY_ROLE[role] || '/farmer'
  const isPartyRole = role === 'OWNER' || role === 'FARMER'

  // =========================================================================
  // HUB MODE (No bookingId in URL)
  // =========================================================================
  const [bookingsList, setBookingsList] = useState([])
  const [hubLoading, setHubLoading] = useState(!bookingId)
  const [hubError, setHubError] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchTerm, setSearchTerm] = useState('')

  const loadBookingsHub = useCallback(async () => {
    try {
      setHubLoading(true)
      setHubError('')
      let res = null
      if (role === 'FARMER') {
        const fid = user?.farmer_id || user?.farmerId
        res = await bookingService.getFarmerBookings(fid)
      } else if (role === 'OWNER') {
        const oid = user?.owner_id || user?.ownerId
        res = await bookingService.getOwnerBookings(oid)
      } else if (role === 'AREA_ADMIN' || role === 'SUPER_ADMIN') {
        const svc = role === 'AREA_ADMIN' ? areaAdminService : superAdminService
        const perStatus = await Promise.all(
          INSPECTABLE_STATUSES.map((st) =>
            svc.getBookings({ status: st, limit: 100 }).catch(() => ({ data: [] }))
          )
        )
        const merged = []
        const seen = new Set()
        perStatus.forEach((r) => {
          const list = Array.isArray(r?.data) ? r.data : r?.data?.bookings || []
          list.forEach((item) => {
            const key = item.booking_id || item.id
            if (!seen.has(key)) {
              seen.add(key)
              merged.push(item)
            }
          })
        })
        res = { success: true, data: merged.sort((a, b) => (b.booking_id || b.id) - (a.booking_id || a.id)) }
      }

      if (res?.success) {
        const raw = Array.isArray(res.data) ? res.data : res.data?.bookings || []
        const relevant = raw.filter((b) => INSPECTABLE_STATUSES.includes(b.status))
        setBookingsList(relevant)
      } else {
        setHubError(res?.message || 'Unable to load bookings for inspection')
      }
    } catch (err) {
      setHubError(err?.message || 'Failed to load inspectable bookings')
    } finally {
      setHubLoading(false)
    }
  }, [role, user])

  // =========================================================================
  // DETAIL WORKSPACE MODE (With bookingId)
  // =========================================================================
  const [booking, setBooking] = useState(null)
  const [history, setHistory] = useState(null)
  const [detailLoading, setDetailLoading] = useState(Boolean(bookingId))
  const [detailError, setDetailError] = useState('')
  const [activeStageTab, setActiveStageTab] = useState('stage1')

  const loadBookingWorkspace = useCallback(async (keepTab = false) => {
    if (!bookingId) return
    try {
      setDetailLoading(true)
      setDetailError('')
      const [bkRes, histRes] = await Promise.all([
        bookingService.getBookingById(bookingId),
        inspectionService.getFullInspectionHistory(bookingId),
      ])

      const bkData = bkRes?.data || null
      const histData = histRes?.data || null

      setBooking(bkData)
      setHistory(histData)

      if (!keepTab) {
        const st = bkData?.status || histData?.bookingStatus
        if (st === 'CONFIRMED') {
          setActiveStageTab('stage1')
        } else if (st === 'IN_PROGRESS') {
          setActiveStageTab('stage2')
        } else {
          setActiveStageTab('history')
        }
      }
    } catch (err) {
      setDetailError(err?.message || 'Unable to load inspection record for this booking')
    } finally {
      setDetailLoading(false)
    }
  }, [bookingId])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (!active) return
      if (bookingId) {
        loadBookingWorkspace(false)
      } else {
        loadBookingsHub()
      }
    })
    return () => {
      active = false
    }
  }, [bookingId, loadBookingWorkspace, loadBookingsHub])

  const filteredHubBookings = useMemo(() => {
    return bookingsList.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false
      if (!searchTerm.trim()) return true
      const q = searchTerm.toLowerCase()
      const idStr = String(b.booking_id || b.id)
      return (
        idStr.includes(q) ||
        b.equipment_name?.toLowerCase().includes(q) ||
        b.farmer_name?.toLowerCase().includes(q) ||
        b.owner_name?.toLowerCase().includes(q)
      )
    })
  }, [bookingsList, statusFilter, searchTerm])

  // =========================================================================
  // RENDER: HUB MODE
  // =========================================================================
  if (!bookingId) {
    return (
      <div className="space-y-6 text-left">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="p-2 bg-[#f0fdf4] border border-green-200 text-[#166534] rounded-xl">
                <ClipboardCheck className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
                Equipment Condition Check
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#64748b] mt-1">
              Before receiving equipment, check its condition with the owner. After returning it, check its condition again to avoid problems.
            </p>
          </div>
        </div>

        {/* Role Scope Banner */}
        {(role === 'AREA_ADMIN' || role === 'SUPER_ADMIN') && (
          <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
            <div>
              <strong>
                {role === 'AREA_ADMIN' ? 'Area Admin Read-Only Review:' : 'Super Admin Oversight:'}
              </strong>{' '}
              Inspect handover checklists, return checklists, and photo/video evidence{' '}
              {role === 'AREA_ADMIN' ? 'for bookings within your assigned area' : 'across all regions'}.
              Admin accounts cannot modify submitted inspection evidence.
            </div>
          </div>
        )}

        {/* Filter Bar */}
        <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center overflow-x-auto gap-1.5 pb-1 md:pb-0">
            {[
              { key: 'ALL', label: `All (${bookingsList.length})` },
              { key: 'CONFIRMED', label: 'Awaiting Handover' },
              { key: 'IN_PROGRESS', label: 'Active / Return' },
              { key: 'COMPLETED', label: 'Completed' },
              { key: 'DISPUTED', label: 'Disputed' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-[#166534] text-white'
                    : 'text-[#64748b] hover:bg-slate-100 hover:text-[#1e293b]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px] sm:w-64">
            <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search booking ID, equipment..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
            />
          </div>
        </div>

        {/* List Content */}
        {hubLoading ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
            <LoadingSpinner size="md" label="Loading inspectable bookings..." />
          </div>
        ) : hubError ? (
          <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
            <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
            <p className="text-sm font-bold">{hubError}</p>
            <button
              type="button"
              onClick={loadBookingsHub}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : filteredHubBookings.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] space-y-2">
            <ClipboardCheck className="w-10 h-10 text-[#94a3b8] mx-auto" />
            <p className="text-sm font-bold text-[#1e293b]">No inspectable rentals found</p>
            <p className="text-xs text-[#64748b] max-w-md mx-auto">
              Bookings become eligible for digital handover inspection once confirmed via 20% advance payment verification.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredHubBookings.map((b) => {
              const id = b.booking_id || b.id
              return (
                <div
                  key={id}
                  className="bg-white rounded-2xl border border-[#e2e8f0] p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#64748b] bg-slate-100 px-2 py-0.5 rounded">
                        #BK-{String(id).padStart(5, '0')}
                      </span>
                      <Badge variant={STATUS_BADGE_VARIANT[b.status] || 'neutral'} size="sm">
                        {b.status}
                      </Badge>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                        <Tractor className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#1e293b] truncate">
                          {b.equipment_name || 'Agricultural Equipment'}
                        </h3>
                        <p className="text-[11px] text-[#64748b] truncate">
                          Farmer: {b.farmer_name || 'Farmer'} &bull; Owner: {b.owner_name || 'Owner'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-[#64748b]">
                      <Calendar className="w-3.5 h-3.5 text-[#166534]" />
                      <span>
                        {new Date(b.start_date).toLocaleDateString('en-IN')} &mdash;{' '}
                        {new Date(b.end_date).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <Link
                    to={`${portalBase}/inspections/${id}`}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold transition-colors"
                  >
                    <span>{getActionLabel(b.status, role)}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // =========================================================================
  // RENDER: SINGLE BOOKING INSPECTION WORKSPACE
  // =========================================================================
  const bookingStatus = booking?.status || history?.bookingStatus || ''
  const initialMyRecord =
    role === 'OWNER' ? history?.stage1?.owner : role === 'FARMER' ? history?.stage1?.farmer : null
  const finalMyRecord =
    role === 'OWNER' ? history?.stage2?.owner : role === 'FARMER' ? history?.stage2?.farmer : null

  return (
    <div className="space-y-6 text-left">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(`${portalBase}/inspections`)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e2e8f0] bg-white hover:bg-slate-50 text-xs font-bold text-[#1e293b] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>All Condition Checks</span>
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#1e293b]">
              Equipment Condition Check
            </h1>
            <p className="text-xs text-[#64748b]">Booking #{bookingId}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadBookingWorkspace(true)}
          disabled={detailLoading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e2e8f0] bg-white hover:bg-slate-50 text-xs font-semibold text-[#64748b] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {detailLoading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading booking inspection records..." />
        </div>
      ) : detailError ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <AlertCircle className="w-9 h-9 text-red-600 mx-auto" />
          <h3 className="text-base font-bold">Unable to Open Inspection Workspace</h3>
          <p className="text-xs max-w-md mx-auto">{detailError}</p>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => loadBookingWorkspace(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            <Link
              to={`${portalBase}/inspections`}
              className="px-4 py-2 rounded-xl border border-red-300 bg-white text-red-800 text-xs font-bold"
            >
              Back to Inspections
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Summary Status Card */}
          <RentalStatusCard booking={booking} history={history} />

          {/* Booking Eligibility Warning (if PENDING / ACCEPTED / CANCELLED) */}
          {!INSPECTABLE_STATUSES.includes(bookingStatus) && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong>Inspection Not Active Yet:</strong> Digital handover inspection begins once the booking reaches <strong>CONFIRMED</strong> status (after owner acceptance and 20% advance verification). Current status: <strong>{bookingStatus}</strong>.
              </div>
            </div>
          )}

          {/* Stage Selector Tabs */}
          <div className="flex items-center overflow-x-auto gap-2 pb-1">
            {[
              { id: 'stage1', label: '1. Check Before Giving Equipment' },
              { id: 'stage2', label: '2. Check After Returning Equipment' },
              { id: 'history', label: 'Equipment Condition Report' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveStageTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  activeStageTab === tab.id
                    ? 'bg-[#166534] text-white shadow-2xs'
                    : 'bg-white border border-[#e2e8f0] text-[#64748b] hover:text-[#1e293b] hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Stage 1 Tab */}
          {activeStageTab === 'stage1' && (
            <div className="space-y-6">
              {isPartyRole && (
                <InitialInspectionForm
                  key={`initial-${bookingId}-${initialMyRecord?.updated_at || initialMyRecord?.id || 'new'}`}
                  bookingId={bookingId}
                  existingRecord={initialMyRecord}
                  bookingStatus={bookingStatus}
                  onSubmitted={() => loadBookingWorkspace(true)}
                />
              )}

              <HandoverConfirmation
                bookingId={bookingId}
                bookingStatus={bookingStatus}
                handoverCompletedAt={history?.handoverCompletedAt}
                ownerInspection={history?.stage1?.owner}
                farmerInspection={history?.stage1?.farmer}
                userRole={role}
                onConfirmed={() => loadBookingWorkspace(true)}
              />
            </div>
          )}

          {/* Stage 2 Tab */}
          {activeStageTab === 'stage2' && (
            <div className="space-y-6">
              {isPartyRole && (
                <ReturnInspectionForm
                  key={`final-${bookingId}-${finalMyRecord?.updated_at || finalMyRecord?.id || 'new'}`}
                  bookingId={bookingId}
                  existingRecord={finalMyRecord}
                  bookingStatus={bookingStatus}
                  userRole={role}
                  onSubmitted={() => loadBookingWorkspace(true)}
                />
              )}

              <ReturnConfirmation
                bookingId={bookingId}
                bookingStatus={bookingStatus}
                returnCompletedAt={history?.returnCompletedAt}
                initialOwner={history?.stage1?.owner}
                initialFarmer={history?.stage1?.farmer}
                finalOwner={history?.stage2?.owner}
                finalFarmer={history?.stage2?.farmer}
                userRole={role}
                onConfirmed={() => loadBookingWorkspace(true)}
              />

              {/* Farmer / Owner Dispute Link if Booking Disputed or Concern Raised */}
              {(role === 'FARMER' || role === 'OWNER') && bookingStatus === 'DISPUTED' && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-[#e2e8f0] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-start gap-2.5 text-[#1e293b]">
                    <Scale className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                    <div>
                      <strong>Damage Dispute Routed:</strong> Inspection evidence has been locked for Area Admin review. You can monitor dispute and refund status in your Refunds & Disputes portal.
                    </div>
                  </div>
                  <Link
                    to={`${portalBase}/refunds`}
                    className="px-3.5 py-2 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d]"
                  >
                    View Refunds & Disputes
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Full History & Comparison Tab */}
          {activeStageTab === 'history' && <InspectionHistory history={history} />}
        </>
      )}
    </div>
  )
}
