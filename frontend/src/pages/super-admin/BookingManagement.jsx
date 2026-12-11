import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarCheck,
  Search,
  RotateCcw,
  Eye,
  X,
  ClipboardList,
  IndianRupee,
  ChevronLeft,
  ChevronRight,
  Ban,
  ExternalLink,
} from 'lucide-react'
import toast from 'react-hot-toast'
import superAdminService from '../../services/superAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'
import InspectionHistory from '../../components/inspections/InspectionHistory'

const STATUS_TABS = [
  { key: 'ALL', label: 'All Bookings' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'DISPUTED', label: 'Disputed' },
]

export default function BookingManagement() {
  const [bookings, setBookings] = useState([])
  const [locations, setLocations] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  // Filters & Pagination
  const [selectedStatus, setSelectedStatus] = useState('ALL')
  const [locationFilter, setLocationFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 })

  // Details Modal
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [bookingPayments, setBookingPayments] = useState([])
  const [inspections, setInspections] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)

  // Cancel Modal (Allowed only for PENDING / ACCEPTED)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelReason, setCancelReason] = useState('')
  const [isCancelling, setIsCancelling] = useState(false)

  useEffect(() => {
    let isMounted = true
    Promise.all([
      superAdminService.getLocations({ limit: 200 }).catch(() => ({ data: [] })),
      superAdminService.getCategories({ status: 'ACTIVE' }).catch(() => ({ data: [] })),
    ]).then(([locRes, catRes]) => {
      if (!isMounted) return
      setLocations(Array.isArray(locRes?.data) ? locRes.data : [])
      setCategories(Array.isArray(catRes?.data) ? catRes.data : [])
    })
    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    let isMounted = true
    const hasClientFilter = Boolean(locationFilter || categoryFilter || searchTerm.trim())

    superAdminService
      .getBookings({
        status: selectedStatus === 'ALL' ? undefined : selectedStatus,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        page,
        limit: hasClientFilter ? 100 : 25,
      })
      .then((res) => {
        if (!isMounted) return
        if (res?.success && Array.isArray(res.data)) {
          setBookings(res.data)
          if (res.pagination) setPagination(res.pagination)
        } else {
          setBookings([])
        }
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load bookings:', err)
        setError(err?.message || 'Unable to load platform bookings.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [selectedStatus, startDate, endDate, page, locationFilter, categoryFilter, searchTerm, refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  const locationMap = useMemo(() => {
    const map = new Map()
    locations.forEach((l) => map.set(Number(l.id), l))
    return map
  }, [locations])

  const formatLocation = (locId) => {
    if (!locId) return 'N/A'
    const loc = locationMap.get(Number(locId))
    if (!loc) return `Location #${locId}`
    return [loc.mandal, loc.district].filter(Boolean).join(', ')
  }

  const visibleBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (locationFilter && String(b.equipment_location_id) !== String(locationFilter)) return false
      if (
        categoryFilter &&
        b.equipment_type?.toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false
      }
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase()
        const match =
          b.equipment_name?.toLowerCase().includes(term) ||
          b.farmer_name?.toLowerCase().includes(term) ||
          b.owner_name?.toLowerCase().includes(term) ||
          String(b.booking_id).includes(term)
        if (!match) return false
      }
      return true
    })
  }, [bookings, locationFilter, categoryFilter, searchTerm])

  const handleOpenDetails = async (b) => {
    setSelectedBooking(b)
    setDetailsLoading(true)
    setBookingPayments([])
    setInspections(null)

    try {
      const [payRes, inspRes] = await Promise.all([
        superAdminService.getBookingPayments(b.booking_id).catch(() => ({ data: [] })),
        superAdminService.getBookingInspections(b.booking_id).catch(() => null),
      ])
      setBookingPayments(Array.isArray(payRes?.data) ? payRes.data : [])
      setInspections(inspRes?.success && inspRes.data ? inspRes.data : null)
    } finally {
      setDetailsLoading(false)
    }
  }

  const handleCancelBooking = async (e) => {
    e.preventDefault()
    if (!cancelTarget || !cancelReason.trim()) {
      toast.error('Please enter a cancellation reason.')
      return
    }

    try {
      setIsCancelling(true)
      const res = await superAdminService.cancelBooking(cancelTarget.booking_id, cancelReason.trim())
      if (res?.success) {
        toast.success(`Booking #${cancelTarget.booking_id} cancelled.`)
        setCancelTarget(null)
        setCancelReason('')
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Cancellation failed.')
      }
    } catch (err) {
      console.error('Cancel booking error:', err)
      toast.error(err?.message || 'Unable to cancel this booking.')
    } finally {
      setIsCancelling(false)
    }
  }

  const bookingBadgeVariant = (status) => {
    switch (status) {
      case 'COMPLETED':
      case 'CONFIRMED':
        return 'success'
      case 'IN_PROGRESS':
      case 'ACCEPTED':
        return 'info'
      case 'PENDING':
        return 'warning'
      case 'CANCELLED':
      case 'REJECTED':
      case 'DISPUTED':
        return 'danger'
      default:
        return 'neutral'
    }
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Platform Booking Management
            </h1>
            <Badge variant="success" size="sm">
              {pagination.total} Bookings
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Full visibility into equipment reservations, advance payments, and 2-stage field handovers across all areas.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 shadow-2xs shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Status Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#e2e8f0] scrollbar-none">
        {STATUS_TABS.map((tab) => {
          const isActive = selectedStatus === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setLoading(true)
                setSelectedStatus(tab.key)
                setPage(1)
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#166534] text-white shadow-2xs'
                  : 'bg-white text-[#64748b] border border-[#e2e8f0] hover:bg-slate-50 hover:text-[#1e293b]'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Filters Row */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search ID, equipment, farmer..."
            className="w-full pl-9 pr-8 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
        >
          <option value="">All Locations</option>
          {locations.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {[loc.mandal, loc.district].filter(Boolean).join(', ')}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setLoading(true)
            setStartDate(e.target.value)
            setPage(1)
          }}
          title="Filter from start date"
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534]"
        />

        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setLoading(true)
            setEndDate(e.target.value)
            setPage(1)
          }}
          title="Filter up to end date"
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534]"
        />
      </div>

      {/* Bookings Table */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading platform bookings..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : visibleBookings.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <CalendarCheck className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1e293b]">No bookings match your filters</p>
          <p className="text-xs text-[#64748b]">Adjust status, date range, location, or search terms.</p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                  <th className="py-3.5 px-4 sm:px-5">Booking & Machinery</th>
                  <th className="py-3.5 px-4">Farmer</th>
                  <th className="py-3.5 px-4">Owner</th>
                  <th className="py-3.5 px-4">Rental Dates</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 sm:px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {visibleBookings.map((b) => (
                  <tr key={b.booking_id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 sm:px-5">
                      <p className="font-bold text-[#1e293b]">
                        #{b.booking_id} &bull; {b.equipment_name}
                      </p>
                      <p className="text-[11px] text-[#64748b]">
                        {b.equipment_type} &bull; {formatLocation(b.equipment_location_id)}
                      </p>
                      {b.assisted_by_name && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                          Assisted by {b.assisted_by_name}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1e293b]">{b.farmer_name}</p>
                      <p className="text-[11px] text-[#64748b]">{b.farmer_phone}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1e293b]">{b.owner_name}</p>
                      <p className="text-[11px] text-[#64748b]">{b.owner_phone}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-[#64748b]">
                      <p>{new Date(b.start_date).toLocaleDateString()}</p>
                      <p className="text-[11px]">to {new Date(b.end_date).toLocaleDateString()}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-bold text-[#166534]">
                        ₹{Number(b.total_amount || 0).toLocaleString()}
                      </p>
                      <p className="text-[10px] text-[#64748b]">
                        20% Adv: ₹{Number(b.advance_amount || 0).toLocaleString()}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={bookingBadgeVariant(b.status)} size="sm">
                        {b.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 sm:px-5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] text-[#1e293b] hover:bg-slate-100 font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                        {(b.status === 'PENDING' || b.status === 'ACCEPTED') && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(b)
                              setCancelReason('')
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 font-bold cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Cancel</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="px-5 py-3.5 border-t border-[#e2e8f0] flex items-center justify-between text-xs bg-slate-50/50">
              <span className="text-[#64748b] font-medium">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setLoading(true)
                    setPage((p) => Math.max(1, p - 1))
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#e2e8f0] bg-white text-[#1e293b] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => {
                    setLoading(true)
                    setPage((p) => p + 1)
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#e2e8f0] bg-white text-[#1e293b] disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Booking Details Modal */}
      <Modal
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={selectedBooking ? `Booking Dossier #${selectedBooking.booking_id}` : ''}
        size="lg"
      >
        {selectedBooking && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0]">
              <div className="space-y-1">
                <p className="text-[11px] font-bold text-[#64748b] uppercase">Rental Summary</p>
                <p className="font-bold text-sm text-[#1e293b]">{selectedBooking.equipment_name}</p>
                <p className="text-[#64748b]">
                  Dates: {new Date(selectedBooking.start_date).toLocaleDateString()} &rarr;{' '}
                  {new Date(selectedBooking.end_date).toLocaleDateString()}
                </p>
                <p className="font-bold text-[#166534]">
                  Total: ₹{Number(selectedBooking.total_amount || 0).toLocaleString()} (20% Adv: ₹
                  {Number(selectedBooking.advance_amount || 0).toLocaleString()})
                </p>
                <p className="text-[11px] text-[#64748b]">
                  Created: {new Date(selectedBooking.created_at).toLocaleString()}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-bold text-[#64748b] uppercase">Parties & Status</p>
                <Badge variant={bookingBadgeVariant(selectedBooking.status)} size="sm">
                  {selectedBooking.status}
                </Badge>
                <p className="text-[#1e293b] pt-1">
                  <strong>Farmer:</strong> {selectedBooking.farmer_name} ({selectedBooking.farmer_phone})
                </p>
                <p className="text-[#1e293b]">
                  <strong>Owner:</strong> {selectedBooking.owner_name} ({selectedBooking.owner_phone})
                </p>
                {selectedBooking.cancellation_reason && (
                  <p className="text-red-700 font-medium pt-1">
                    Cancellation Note: {selectedBooking.cancellation_reason}
                  </p>
                )}
              </div>
            </div>

            {detailsLoading ? (
              <LoadingSpinner size="sm" label="Loading payment & inspection records..." />
            ) : (
              <>
                {/* Payments & Refund Status */}
                <div className="space-y-2">
                  <p className="font-bold text-sm text-[#1e293b] flex items-center gap-1.5">
                    <IndianRupee className="w-4 h-4 text-[#166534]" />
                    <span>Advance Payment & Refund Records ({bookingPayments.length})</span>
                  </p>
                  {bookingPayments.length === 0 ? (
                    <p className="p-3 rounded-xl bg-slate-50 border border-[#e2e8f0] text-[#64748b]">
                      No advance payment transactions submitted for this booking yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {bookingPayments.map((p) => (
                        <div
                          key={p.payment_id}
                          className="p-3 rounded-xl border border-[#e2e8f0] bg-white flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-bold text-[#1e293b]">
                              Payment #{p.payment_id} &bull; ₹{Number(p.amount).toLocaleString()} ({p.payment_method})
                            </p>
                            <p className="text-[11px] text-[#64748b]">
                              Txn ID: {p.transaction_id} &bull; Submitted:{' '}
                              {new Date(p.submitted_at).toLocaleString()}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="info" size="sm">
                              {p.payment_status}
                            </Badge>
                            {p.refund_status && p.refund_status !== 'NOT_REQUIRED' && (
                              <Badge variant="warning" size="sm">
                                {p.refund_status}
                              </Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Inspection Checklists */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-sm text-[#1e293b] flex items-center gap-1.5">
                      <ClipboardList className="w-4 h-4 text-[#166534]" />
                      <span>2-Stage Inspection Status</span>
                    </p>
                    <Link
                      to={`/super-admin/inspections/${selectedBooking.booking_id}`}
                      onClick={() => setSelectedBooking(null)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#166534] hover:underline"
                    >
                      <span>Full Inspection Workspace</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                  {inspections ? (
                    <InspectionHistory history={inspections} />
                  ) : (
                    <p className="p-3 rounded-xl bg-slate-50 border border-[#e2e8f0] text-[#64748b]">
                      No inspection records created for this booking yet.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Cancel Booking Confirmation Modal */}
      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => !isCancelling && setCancelTarget(null)}
        title={cancelTarget ? `Cancel Booking #${cancelTarget.booking_id}` : ''}
        size="sm"
      >
        {cancelTarget && (
          <form onSubmit={handleCancelBooking} className="space-y-4 text-xs">
            <p className="text-[#64748b]">
              Cancel reservation for <strong>{cancelTarget.equipment_name}</strong> (Farmer:{' '}
              {cancelTarget.farmer_name})? Both parties will receive email notifications.
            </p>
            <div className="space-y-1">
              <label className="block font-bold text-[#1e293b]">Cancellation Reason *</label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="State administrative cancellation reason..."
                className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-red-500 focus:outline-none"
                required
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-xl font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="submit"
                disabled={isCancelling || !cancelReason.trim()}
                className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
