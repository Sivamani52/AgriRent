import { useState, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  CalendarCheck,
  Search,
  Calendar,
  Tractor,
  Phone,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ShieldCheck,
  Loader2,
  Trash2,
  ClipboardCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import bookingService from '../../services/bookingService'
import BookingDetailsModal from '../../components/farmer/BookingDetailsModal'

const STATUS_TABS = [
  { key: 'all', label: 'All Bookings' },
  { key: 'pending', label: 'Pending', statuses: ['PENDING'] },
  { key: 'accepted', label: 'Accepted', statuses: ['ACCEPTED'] },
  { key: 'active', label: 'Active Rentals', statuses: ['CONFIRMED', 'IN_PROGRESS'] },
  { key: 'completed', label: 'Completed', statuses: ['COMPLETED'] },
  { key: 'cancelled', label: 'Cancelled / Rejected', statuses: ['CANCELLED', 'REJECTED'] },
]

export default function FarmerBookings() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const currentTabParam = searchParams.get('status') || 'all'

  const farmerId = user?.farmerId || user?.farmer_id

  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(Boolean(farmerId))
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [cancellingId, setCancellingId] = useState(null)

  useEffect(() => {
    let isMounted = true
    if (!farmerId) {
      return
    }

    bookingService
      .getFarmerBookings(farmerId)
      .then((res) => {
        if (isMounted) {
          if (res?.success && Array.isArray(res.data)) {
            setBookings(res.data)
          } else {
            setBookings([])
          }
          setLoading(false)
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Failed to load bookings:', err)
          setError(err.message || 'Unable to load bookings from server')
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [farmerId])

  const handleRetry = async () => {
    if (!farmerId) return
    setLoading(true)
    setError(null)
    try {
      const res = await bookingService.getFarmerBookings(farmerId)
      if (res.success && Array.isArray(res.data)) {
        setBookings(res.data)
      } else {
        setBookings([])
      }
    } catch (err) {
      console.error('Failed to load bookings:', err)
      setError(err.message || 'Unable to load bookings from server')
    } finally {
      setLoading(false)
    }
  }

  // Derive active tab from query param
  const activeTab = useMemo(() => {
    if (currentTabParam === 'history') return 'completed'
    const found = STATUS_TABS.find((t) => t.key === currentTabParam)
    return found ? found.key : 'all'
  }, [currentTabParam])

  const handleTabChange = (key) => {
    if (key === 'all') {
      searchParams.delete('status')
      setSearchParams(searchParams)
    } else {
      setSearchParams({ status: key })
    }
  }

  // Filter bookings by active tab and search query
  const filteredBookings = useMemo(() => {
    let result = bookings

    // Tab filter
    if (activeTab !== 'all') {
      const tabConfig = STATUS_TABS.find((t) => t.key === activeTab)
      if (tabConfig?.statuses) {
        result = result.filter((b) => tabConfig.statuses.includes(b.status))
      }
    }

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      result = result.filter(
        (b) =>
          b.equipment_name?.toLowerCase().includes(q) ||
          b.owner_name?.toLowerCase().includes(q) ||
          String(b.booking_id || b.id).includes(q)
      )
    }

    return result
  }, [bookings, activeTab, searchQuery])

  // Quick stats calculation
  const stats = useMemo(() => {
    const total = bookings.length
    const pending = bookings.filter((b) => b.status === 'PENDING').length
    const accepted = bookings.filter((b) => b.status === 'ACCEPTED').length
    const active = bookings.filter((b) => ['CONFIRMED', 'IN_PROGRESS'].includes(b.status)).length
    const completed = bookings.filter((b) => b.status === 'COMPLETED').length
    return { total, pending, accepted, active, completed }
  }, [bookings])

  const handleBookingUpdated = (bookingId, newStatus) => {
    setBookings((prev) =>
      prev.map((b) => {
        const id = b.booking_id || b.id
        if (id === Number(bookingId)) {
          return { ...b, status: newStatus }
        }
        return b
      })
    )
  }

  const handleQuickCancel = async (booking) => {
    const id = booking.booking_id || booking.id
    if (!window.confirm(`Are you sure you want to cancel booking #BK-${id}?`)) {
      return
    }

    try {
      setCancellingId(id)
      const res = await bookingService.cancelBooking(id, 'Cancelled by farmer from bookings list')
      if (res.success) {
        toast.success(`Booking #BK-${id} has been cancelled`)
        handleBookingUpdated(id, 'CANCELLED')
      } else {
        toast.error(res.message || 'Failed to cancel booking')
      }
    } catch (err) {
      toast.error(err.message || 'Failed to cancel booking')
    } finally {
      setCancellingId(null)
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A'
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return {
          label: 'Pending Owner',
          classes: 'bg-amber-50 text-amber-800 border-amber-200',
          dot: 'bg-amber-500',
          icon: Clock,
        }
      case 'ACCEPTED':
        return {
          label: 'Accepted by Owner',
          classes: 'bg-blue-50 text-blue-800 border-blue-200',
          dot: 'bg-blue-500',
          icon: CheckCircle2,
        }
      case 'CONFIRMED':
        return {
          label: 'Confirmed',
          classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          dot: 'bg-emerald-500',
          icon: ShieldCheck,
        }
      case 'IN_PROGRESS':
        return {
          label: 'Rental Active',
          classes: 'bg-green-50 text-green-800 border-green-200',
          dot: 'bg-green-500',
          icon: Tractor,
        }
      case 'COMPLETED':
        return {
          label: 'Completed',
          classes: 'bg-purple-50 text-purple-800 border-purple-200',
          dot: 'bg-purple-500',
          icon: CheckCircle2,
        }
      case 'CANCELLED':
        return {
          label: 'Cancelled',
          classes: 'bg-slate-100 text-slate-700 border-slate-200',
          dot: 'bg-slate-400',
          icon: XCircle,
        }
      case 'REJECTED':
      default:
        return {
          label: status || 'Rejected',
          classes: 'bg-red-50 text-red-800 border-red-200',
          dot: 'bg-red-500',
          icon: XCircle,
        }
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">
              <CalendarCheck className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              My Equipment Bookings
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Track your equipment rental requests, approvals, handover schedules, and advance payment status.
          </p>
        </div>

        <Link
          to="/farmer/equipment"
          className="inline-flex items-center justify-center px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors shrink-0"
        >
          <Search className="w-4 h-4 mr-2" />
          <span>Find More Equipment</span>
        </Link>
      </div>

      {/* Quick Stats Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => handleTabChange('all')}
          className={`p-3.5 rounded-2xl border text-left transition-all ${
            activeTab === 'all'
              ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-500">Total Bookings</div>
          <div className="text-xl font-extrabold text-slate-900 mt-0.5">{stats.total}</div>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('pending')}
          className={`p-3.5 rounded-2xl border text-left transition-all ${
            activeTab === 'pending'
              ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="text-[11px] font-semibold text-amber-700">Pending Requests</div>
          <div className="text-xl font-extrabold text-amber-900 mt-0.5">{stats.pending}</div>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('accepted')}
          className={`p-3.5 rounded-2xl border text-left transition-all ${
            activeTab === 'accepted'
              ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="text-[11px] font-semibold text-blue-700">Accepted by Owner</div>
          <div className="text-xl font-extrabold text-blue-900 mt-0.5">{stats.accepted}</div>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('active')}
          className={`p-3.5 rounded-2xl border text-left transition-all ${
            activeTab === 'active'
              ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="text-[11px] font-semibold text-emerald-700">Active Rentals</div>
          <div className="text-xl font-extrabold text-emerald-950 mt-0.5">{stats.active}</div>
        </button>
      </div>

      {/* Tabs and Search Controls */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center overflow-x-auto pb-1 md:pb-0 scrollbar-none gap-1">
            {STATUS_TABS.map((tab) => {
              const isActive = activeTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTabChange(tab.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          {/* Search Box */}
          <div className="relative min-w-[220px] sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search equipment or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 bg-white border border-slate-200 rounded-2xl animate-pulse p-4 flex flex-col justify-between"
            >
              <div className="h-4 bg-slate-200 rounded w-1/3" />
              <div className="h-3 bg-slate-100 rounded w-2/3" />
              <div className="h-6 bg-slate-200 rounded w-1/4" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <h4 className="text-sm font-bold text-red-900">Failed to load bookings</h4>
          <p className="text-xs text-red-700 max-w-md mx-auto">{error}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            <span>Try Again</span>
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredBookings.length === 0 && (
        <div className="p-8 sm:p-12 bg-white border border-slate-200 rounded-3xl text-center space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <CalendarCheck className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="text-base font-bold text-slate-900">No bookings found</h3>
            <p className="text-xs text-slate-500 mt-1">
              {searchQuery
                ? 'No bookings matched your search query. Try clearing the filter.'
                : activeTab === 'all'
                ? "You haven't requested any machinery rentals yet. Browse available equipment to place your first booking!"
                : `You currently do not have any ${activeTab} bookings.`}
            </p>
          </div>
          {activeTab === 'all' && (
            <Link
              to="/farmer/equipment"
              className="inline-flex items-center px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-colors"
            >
              <Tractor className="w-4 h-4 mr-2" />
              <span>Browse Available Equipment</span>
            </Link>
          )}
        </div>
      )}

      {/* Bookings List */}
      {!loading && !error && filteredBookings.length > 0 && (
        <div className="space-y-3">
          {filteredBookings.map((b) => {
            const id = b.booking_id || b.id
            const badgeMeta = getStatusBadge(b.status)
            const BadgeIcon = badgeMeta.icon
            const canCancel = b.status === 'PENDING' || b.status === 'ACCEPTED'

            return (
              <div
                key={id}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-shadow space-y-3 sm:space-y-4"
              >
                {/* Top Row: Ref, Status, Dates */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2.5">
                    <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      #BK-{String(id).padStart(5, '0')}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${badgeMeta.classes}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${badgeMeta.dot}`} />
                      <BadgeIcon className="w-3 h-3 mr-1" />
                      {badgeMeta.label}
                    </span>
                  </div>

                  <div className="flex items-center text-xs text-slate-600 font-medium">
                    <Calendar className="w-3.5 h-3.5 mr-1 text-slate-400" />
                    <span>
                      {formatDate(b.start_date)} &mdash; {formatDate(b.end_date)}
                    </span>
                  </div>
                </div>

                {/* Middle Content */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4 items-center">
                  {/* Equipment Info */}
                  <div className="sm:col-span-6 space-y-1">
                    <div className="flex items-center space-x-2">
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <Tractor className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 truncate">
                          {b.equipment_name || 'Agricultural Machinery'}
                        </h4>
                        <p className="text-[11px] text-slate-500 truncate">
                          {b.equipment_type || 'Machinery'} &bull; Owner: {b.owner_name || 'Verified Owner'}
                        </p>
                      </div>
                    </div>

                    {b.owner_phone && (
                      <div className="flex items-center space-x-1.5 text-[11px] text-slate-500 pl-10">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>Owner Contact: +91 {b.owner_phone}</span>
                      </div>
                    )}
                  </div>

                  {/* Financials */}
                  <div className="sm:col-span-3 text-left sm:text-right">
                    <div className="text-[11px] text-slate-500">Total Rental</div>
                    <div className="text-sm font-extrabold text-slate-900">
                      ₹{Number(b.total_amount || 0).toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] font-semibold text-emerald-700">
                      20% Advance: ₹{Number(b.advance_amount || 0).toLocaleString('en-IN')}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="sm:col-span-3 flex items-center justify-end space-x-2 pt-2 sm:pt-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBooking(b)
                        setIsDetailsOpen(true)
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-colors"
                    >
                      View Details
                    </button>

                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === id}
                        onClick={() => handleQuickCancel(b)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                        title="Cancel Booking Request"
                      >
                        {cancellingId === id ? (
                          <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    )}

                    {['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'DISPUTED'].includes(b.status) && (
                      <Link
                        to={`/farmer/inspections/${id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#f0fdf4] hover:bg-emerald-100 text-[#166534] border border-green-200 rounded-xl text-xs font-bold transition-colors"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>
                          {b.status === 'CONFIRMED'
                            ? 'Handover'
                            : b.status === 'IN_PROGRESS'
                            ? 'Return'
                            : 'Inspections'}
                        </span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Advance Payment Action for Accepted Bookings */}
                {b.status === 'ACCEPTED' && (
                  <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900">
                    <div className="flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>
                        Owner has accepted your booking! Submit your 20% advance payment (₹
                        {Number(b.advance_amount || 0).toLocaleString('en-IN')}) to confirm.
                      </span>
                    </div>
                    <Link
                      to={`/farmer/payments?booking_id=${id}`}
                      className="px-3 py-1.5 rounded-lg bg-[#166534] text-white text-[11px] font-bold hover:bg-[#14532d] transition-colors shrink-0"
                    >
                      Pay 20% Advance
                    </Link>
                  </div>
                )}

                {/* Cancellation Note */}
                {b.cancellation_reason && (
                  <div className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-700">Reason: </span>
                    <span>{b.cancellation_reason}</span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Details Modal */}
      {selectedBooking && (
        <BookingDetailsModal
          booking={selectedBooking}
          isOpen={isDetailsOpen}
          onClose={() => {
            setIsDetailsOpen(false)
            setSelectedBooking(null)
          }}
          onBookingUpdated={handleBookingUpdated}
        />
      )}
    </div>
  )
}
