import { useState, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  CalendarCheck,
  Search,
  RotateCcw,
  Tractor,
  X,
  ClipboardList,
  ExternalLink,
} from 'lucide-react'
import toast from 'react-hot-toast'
import areaAdminService from '../../services/areaAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'
import InspectionHistory from '../../components/inspections/InspectionHistory'

const STATUS_TABS = [
  { key: 'ALL', label: 'All Bookings' },
  { key: 'PENDING', label: 'Pending Owner Approval' },
  { key: 'ACCEPTED', label: 'Accepted (Awaiting Payment)' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'CONFIRMED', label: 'Payment Confirmed' },
  { key: 'IN_PROGRESS', label: 'Active Rentals' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
  { key: 'DISPUTED', label: 'Disputed' },
]

export default function BookingMonitoring() {
  const [searchParams] = useSearchParams()
  const initialStatus = searchParams.get('status') || 'ALL'
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  // Filtering
  const [selectedStatus, setSelectedStatus] = useState(initialStatus)
  const [assistedOnly, setAssistedOnly] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')

  // Booking Details Modal
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [inspectionHistory, setInspectionHistory] = useState(null)
  const [inspectionsLoading, setInspectionsLoading] = useState(false)

  // Cancel Modal
  const [cancelBookingItem, setCancelBookingItem] = useState(null)
  const [cancelReason, setCancelReason] = useState('')
  const [isCancelling, setIsCancelling] = useState(false)

  useEffect(() => {
    let isMounted = true
    areaAdminService
      .getBookings({
        status: selectedStatus === 'ALL' ? undefined : selectedStatus,
        limit: 100,
      })
      .then((res) => {
        if (!isMounted) return
        if (res?.success && Array.isArray(res.data)) {
          setBookings(res.data)
        } else {
          setBookings([])
        }
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load bookings:', err)
        setError(err?.message || 'Unable to fetch regional bookings.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [selectedStatus, refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  // Open booking details & fetch 2-stage inspection reports if available
  const handleOpenDetails = async (b) => {
    setSelectedBooking(b)
    setIsDetailsOpen(true)
    setInspectionsLoading(true)
    setInspectionHistory(null)

    try {
      const res = await areaAdminService.getInspectionHistory(b.booking_id)
      if (res?.success && res.data) {
        setInspectionHistory(res.data)
      }
    } catch {
      // Inspection not created yet
    } finally {
      setInspectionsLoading(false)
    }
  }

  // Handle Cancellation
  const handleCancelBooking = async () => {
    if (!cancelReason.trim()) {
      toast.error('Please enter a cancellation reason.')
      return
    }

    try {
      setIsCancelling(true)
      const res = await areaAdminService.cancelBooking(
        cancelBookingItem.booking_id,
        cancelReason.trim()
      )
      if (res?.success) {
        toast.success(`Booking #${cancelBookingItem.booking_id} cancelled.`)
        setCancelBookingItem(null)
        setCancelReason('')
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Cancellation failed.')
      }
    } catch (err) {
      console.error('Cancel booking error:', err)
      toast.error(err?.message || 'Failed to cancel booking.')
    } finally {
      setIsCancelling(false)
    }
  }

  // Search & Assisted filtering
  const filteredBookings = useMemo(() => {
    let list = bookings
    if (assistedOnly) {
      list = list.filter((b) => b.booking_source === 'AREA_ADMIN_ASSISTED' || Boolean(b.assisted_by_user_id))
    }
    if (!searchTerm.trim()) return list
    const term = searchTerm.toLowerCase()
    return list.filter(
      (b) =>
        b.equipment_name?.toLowerCase().includes(term) ||
        b.farmer_name?.toLowerCase().includes(term) ||
        b.owner_name?.toLowerCase().includes(term) ||
        String(b.booking_id).includes(term) ||
        b.farmer_phone?.includes(term) ||
        b.owner_phone?.includes(term)
    )
  }, [bookings, searchTerm, assistedOnly])

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Booking Monitoring
            </h1>
            <Badge variant="success" size="sm">
              Area Jurisdiction
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Live monitoring of equipment rental reservations, handover statuses, and returns in your area.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/area-admin/assisted-bookings"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold shadow-xs transition-colors"
          >
            <span>+ Create Assisted Booking</span>
          </Link>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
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

      {/* Search Input */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search bookings by machinery name, farmer, owner, phone, or booking ID..."
            className="w-full pl-9 pr-4 py-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none bg-[#f8fafc]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#1e293b]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setAssistedOnly((p) => !p)}
          className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors shrink-0 cursor-pointer ${
            assistedOnly
              ? 'bg-[#166534] text-white border-[#166534]'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#166534]'
          }`}
        >
          {assistedOnly ? 'Showing Assisted Only' : 'Filter: Assisted Bookings'}
        </button>
        <span className="text-xs text-[#64748b] shrink-0 font-medium">
          Showing {filteredBookings.length} {filteredBookings.length === 1 ? 'booking' : 'bookings'}
        </span>
      </div>

      {/* Bookings Table */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading area booking records..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <CalendarCheck className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1e293b]">No bookings found</p>
          <p className="text-xs text-[#64748b]">
            No records matched your status filter in your assigned jurisdiction.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                  <th className="py-3.5 px-4 sm:px-6">Booking & Machinery</th>
                  <th className="py-3.5 px-4">Farmer</th>
                  <th className="py-3.5 px-4">Equipment Owner</th>
                  <th className="py-3.5 px-4">Rental Window</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {filteredBookings.map((b) => (
                  <tr key={b.booking_id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Booking ID & Equipment */}
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-emerald-100 text-[#166534] flex items-center justify-center font-bold text-xs shrink-0">
                          <Tractor className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#1e293b] truncate">
                              {b.equipment_name}
                            </span>
                            <span className="text-[10px] text-[#94a3b8] font-mono">
                              #{b.booking_id}
                            </span>
                          </div>
                          {(b.booking_source === 'AREA_ADMIN_ASSISTED' || b.assisted_by_user_id) && (
                            <span className="inline-block mt-0.5 text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded">
                              AREA_ADMIN_ASSISTED{b.assisted_by_name ? ` (${b.assisted_by_name})` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Farmer */}
                    <td className="py-3.5 px-4">
                      <div className="min-w-0">
                        <p className="font-bold text-[#1e293b] truncate">{b.farmer_name}</p>
                        <p className="text-[10px] text-[#64748b]">{b.farmer_phone}</p>
                      </div>
                    </td>

                    {/* Owner */}
                    <td className="py-3.5 px-4">
                      <div className="min-w-0">
                        <p className="font-bold text-[#1e293b] truncate">{b.owner_name}</p>
                        <p className="text-[10px] text-[#64748b]">{b.owner_phone}</p>
                      </div>
                    </td>

                    {/* Schedule */}
                    <td className="py-3.5 px-4">
                      <div className="text-[11px] text-[#1e293b] font-medium whitespace-nowrap">
                        {b.start_date}
                      </div>
                      <div className="text-[10px] text-[#94a3b8] whitespace-nowrap">
                        to {b.end_date}
                      </div>
                    </td>

                    {/* Amount */}
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#1e293b]">
                        ₹{Number(b.total_amount).toLocaleString()}
                      </div>
                      <div className="text-[10px] text-emerald-700 font-semibold">
                        20% Adv: ₹{Number(b.advance_amount).toLocaleString()}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          ['COMPLETED', 'CONFIRMED'].includes(b.status)
                            ? 'success'
                            : b.status === 'PENDING'
                            ? 'warning'
                            : b.status === 'CANCELLED'
                            ? 'danger'
                            : b.status === 'DISPUTED'
                            ? 'danger'
                            : 'default'
                        }
                        size="sm"
                      >
                        {b.status}
                      </Badge>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 sm:px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(b)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] text-xs font-semibold text-[#1e293b] hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          Details
                        </button>

                        {['PENDING', 'ACCEPTED'].includes(b.status) && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelBookingItem(b)
                              setCancelReason('')
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {selectedBooking && (
        <Modal
          isOpen={isDetailsOpen}
          onClose={() => setIsDetailsOpen(false)}
          title={`Booking Details #${selectedBooking.booking_id}`}
          size="lg"
        >
          <div className="space-y-4 py-1 text-left text-xs">
            {/* Summary Strip */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-[#e2e8f0] flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-[#1e293b]">
                  {selectedBooking.equipment_name}
                </h4>
                <p className="text-[11px] text-[#64748b]">
                  Created {new Date(selectedBooking.created_at).toLocaleString()}
                </p>
              </div>
              <Badge variant="success" size="md">
                {selectedBooking.status}
              </Badge>
            </div>

            {/* Farmer and Owner Pair */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 bg-[#f8fafc] rounded-2xl border border-[#e2e8f0] space-y-1">
                <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Farmer Details</span>
                <p className="font-bold text-xs text-[#1e293b]">{selectedBooking.farmer_name}</p>
                <p className="text-[11px] text-[#64748b]">Phone: {selectedBooking.farmer_phone}</p>
                {selectedBooking.farmer_email && (
                  <p className="text-[11px] text-[#64748b]">Email: {selectedBooking.farmer_email}</p>
                )}
              </div>

              <div className="p-3.5 bg-[#f8fafc] rounded-2xl border border-[#e2e8f0] space-y-1">
                <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Owner Details</span>
                <p className="font-bold text-xs text-[#1e293b]">{selectedBooking.owner_name}</p>
                <p className="text-[11px] text-[#64748b]">Phone: {selectedBooking.owner_phone}</p>
                {selectedBooking.owner_email && (
                  <p className="text-[11px] text-[#64748b]">Email: {selectedBooking.owner_email}</p>
                )}
              </div>
            </div>

            {/* Financials & Rental Window */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Rental Window</span>
                <p className="font-bold text-[#1e293b] mt-0.5">
                  {selectedBooking.start_date} to {selectedBooking.end_date}
                </p>
              </div>

              <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Daily Rate</span>
                <p className="font-bold text-[#1e293b] mt-0.5">
                  ₹{Number(selectedBooking.price_per_day).toLocaleString()}/day
                </p>
              </div>

              <div className="p-3 bg-[#f0fdf4] rounded-xl border border-green-200">
                <span className="text-[10px] uppercase font-bold text-[#166534]">Total Amount</span>
                <p className="font-bold text-[#166534] mt-0.5">
                  ₹{Number(selectedBooking.total_amount).toLocaleString()}
                </p>
              </div>
            </div>

            {/* Assisted Metadata */}
            {selectedBooking.assisted_by_user_id && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <strong>Assisted Booking:</strong> Placed by Area Administrator (#{selectedBooking.assisted_by_user_id}).
              </div>
            )}

            {/* 2-Stage Inspection History */}
            <div className="space-y-3 pt-2 border-t border-[#e2e8f0]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1e293b] uppercase tracking-wider flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4 text-[#166534]" />
                  <span>Handover & Return Inspections</span>
                </span>
                <Link
                  to={`/area-admin/inspections/${selectedBooking.booking_id}`}
                  onClick={() => setIsDetailsOpen(false)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#166534] hover:underline"
                >
                  <span>Full Inspection Workspace</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>

              {inspectionsLoading ? (
                <div className="p-4 text-center">
                  <LoadingSpinner size="sm" label="Checking inspection checklists..." />
                </div>
              ) : inspectionHistory ? (
                <InspectionHistory history={inspectionHistory} />
              ) : (
                <div className="p-3.5 bg-[#f8fafc] rounded-2xl border border-[#e2e8f0] text-[#64748b] text-[11px]">
                  No inspection records submitted yet. Digital handover checklists occur upon physical machinery release.
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                onClick={() => setIsDetailsOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Cancellation Modal */}
      {cancelBookingItem && (
        <Modal
          isOpen={Boolean(cancelBookingItem)}
          onClose={() => setCancelBookingItem(null)}
          title={`Cancel Booking #${cancelBookingItem.booking_id}`}
          size="sm"
        >
          <div className="space-y-3 py-1 text-left text-xs">
            <p className="text-[#64748b]">
              Are you sure you want to cancel booking <strong>#{cancelBookingItem.booking_id}</strong> for{' '}
              <strong>{cancelBookingItem.farmer_name}</strong>?
            </p>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1e293b]">Cancellation Reason *</label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Enter cancellation reason..."
                className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-red-500 focus:outline-none"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                onClick={() => setCancelBookingItem(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Go Back
              </button>
              <button
                type="button"
                disabled={isCancelling || !cancelReason.trim()}
                onClick={handleCancelBooking}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
