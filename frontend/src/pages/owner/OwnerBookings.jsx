import { useState, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Inbox,
  CalendarCheck,
  Search,
  Calendar,
  Tractor,
  Phone,
  User,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ShieldCheck,
  ClipboardCheck,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import useLanguage from '../../hooks/useLanguage'
import { getFriendlyBookingStatus, getFriendlyPaymentStatus } from '../../i18n/statusLabels'
import bookingService from '../../services/bookingService'
import BookingActionModal from '../../components/owner/BookingActionModal'
import OwnerBookingDetailsModal from '../../components/owner/OwnerBookingDetailsModal'

const TABS = [
  { key: 'requests', label: 'Booking Requests', statuses: ['PENDING'] },
  { key: 'accepted', label: 'Accepted (Awaiting Advance)', statuses: ['ACCEPTED'] },
  { key: 'active', label: 'Active Field Rentals', statuses: ['CONFIRMED', 'IN_PROGRESS'] },
  { key: 'completed', label: 'Completed History', statuses: ['COMPLETED'] },
  { key: 'cancelled', label: 'Cancelled / Rejected', statuses: ['CANCELLED', 'REJECTED'] },
  { key: 'all', label: 'All Bookings' },
]

export default function OwnerBookings() {
  const { user } = useAuth()
  const { language } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const currentTabParam = searchParams.get('tab') || 'requests'

  const ownerId = user?.owner_id || user?.ownerId

  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(Boolean(ownerId))
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Modals state
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [actionModal, setActionModal] = useState({ isOpen: false, booking: null, type: 'ACCEPT' })

  const fetchBookings = async () => {
    if (!ownerId) return
    try {
      setLoading(true)
      setError(null)
      const res = await bookingService.getOwnerBookings(ownerId)
      if (res?.success && Array.isArray(res.data)) {
        setBookings(res.data)
      } else {
        setBookings([])
      }
    } catch (err) {
      console.error('Failed to load owner bookings:', err)
      setError(err.message || 'Unable to load bookings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true
    if (!ownerId) return

    bookingService
      .getOwnerBookings(ownerId)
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
          setError(err.message || 'Unable to load bookings')
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [ownerId])

  const activeTab = useMemo(() => {
    const found = TABS.find((t) => t.key === currentTabParam)
    return found ? found.key : 'requests'
  }, [currentTabParam])

  const handleTabChange = (key) => {
    setSearchParams({ tab: key })
  }

  // Filtered Bookings
  const filteredBookings = useMemo(() => {
    let list = bookings

    if (activeTab !== 'all') {
      const tabConfig = TABS.find((t) => t.key === activeTab)
      if (tabConfig?.statuses) {
        list = list.filter((b) => tabConfig.statuses.includes(b.status))
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      list = list.filter(
        (b) =>
          b.equipment_name?.toLowerCase().includes(q) ||
          b.farmer_name?.toLowerCase().includes(q) ||
          b.farmer_phone?.includes(q) ||
          String(b.booking_id || b.id).includes(q)
      )
    }

    return list
  }, [bookings, activeTab, searchQuery])

  // Stats calculation
  const stats = useMemo(() => {
    const pending = bookings.filter((b) => b.status === 'PENDING').length
    const accepted = bookings.filter((b) => b.status === 'ACCEPTED').length
    const active = bookings.filter((b) => ['CONFIRMED', 'IN_PROGRESS'].includes(b.status)).length
    const completed = bookings.filter((b) => b.status === 'COMPLETED').length
    const total = bookings.length
    return { pending, accepted, active, completed, total }
  }, [bookings])

  const handleBookingActionComplete = (bookingId, newStatus) => {
    setBookings((prev) =>
      prev.map((b) =>
        (b.booking_id || b.id) === Number(bookingId) ? { ...b, status: newStatus } : b
      )
    )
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
          label: getFriendlyBookingStatus('PENDING', language).label,
          classes: 'bg-amber-50 text-amber-800 border-amber-200',
          dot: 'bg-amber-500',
          icon: Clock,
        }
      case 'ACCEPTED':
        return {
          label: getFriendlyBookingStatus('ACCEPTED', language).label,
          classes: 'bg-blue-50 text-blue-800 border-blue-200',
          dot: 'bg-blue-500',
          icon: CheckCircle2,
        }
      case 'CONFIRMED':
        return {
          label: getFriendlyBookingStatus('CONFIRMED', language).label,
          classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          dot: 'bg-emerald-500',
          icon: ShieldCheck,
        }
      case 'IN_PROGRESS':
        return {
          label: getFriendlyBookingStatus('IN_PROGRESS', language).label,
          classes: 'bg-green-50 text-green-800 border-green-200',
          dot: 'bg-green-500',
          icon: Tractor,
        }
      case 'COMPLETED':
        return {
          label: getFriendlyBookingStatus('COMPLETED', language).label,
          classes: 'bg-purple-50 text-purple-800 border-purple-200',
          dot: 'bg-purple-500',
          icon: CheckCircle2,
        }
      case 'CANCELLED':
        return {
          label: getFriendlyBookingStatus('CANCELLED', language).label,
          classes: 'bg-slate-100 text-slate-700 border-slate-200',
          dot: 'bg-slate-400',
          icon: XCircle,
        }
      case 'REJECTED':
      default:
        return {
          label: getFriendlyBookingStatus(status || 'REJECTED', language).label,
          classes: 'bg-red-50 text-red-800 border-red-200',
          dot: 'bg-red-500',
          icon: XCircle,
        }
    }
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div>
        <div className="flex items-center space-x-2">
          <span className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">
            <Inbox className="w-5 h-5" />
          </span>
                      <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {language === 'te' ? 'బుకింగ్ అభ్యర్థనలు & అద్దెల చరిత్ర' : 'Booking Requests & Rental History'}
          </h1>
        </div>
        <p className="text-sm text-slate-600 mt-1">
          {language === 'te'
            ? 'రైతుల బుకింగ్ అభ్యర్థనలను ఆమోదించండి లేదా కారణంతో తిరస్కరించండి, మరియు అద్దెల వివరాలు చూడండి.'
            : 'Accept booking requests or reject with a clear reason, and track active and completed machinery rentals.'}
        </p>
      </div>

      {/* Quick Stats Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => handleTabChange('requests')}
          className={`p-3.5 rounded-2xl border text-left transition-all ${
            activeTab === 'requests'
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
          <div className="text-[11px] font-semibold text-blue-700">Accepted by You</div>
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

        <button
          type="button"
          onClick={() => handleTabChange('all')}
          className={`p-3.5 rounded-2xl border text-left transition-all ${
            activeTab === 'all'
              ? 'bg-slate-100 border-slate-300 ring-2 ring-slate-400/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-600">Total All Time</div>
          <div className="text-xl font-extrabold text-slate-900 mt-0.5">{stats.total}</div>
        </button>
      </div>

      {/* Tabs and Search Controls */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center overflow-x-auto pb-1 md:pb-0 scrollbar-none gap-1">
            {TABS.map((tab) => {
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
              placeholder="Search farmer, machinery or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 bg-white border border-slate-200 rounded-2xl animate-pulse p-4 space-y-3"
            >
              <div className="h-4 bg-slate-200 rounded w-1/3" />
              <div className="h-3 bg-slate-100 rounded w-2/3" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="p-8 bg-red-50 border border-red-200 rounded-2xl text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <h4 className="text-sm font-bold text-red-900">Failed to load booking requests</h4>
          <p className="text-xs text-red-700 max-w-md mx-auto">{error}</p>
          <button
            type="button"
            onClick={fetchBookings}
            className="inline-flex items-center px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            <span>Try Again</span>
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredBookings.length === 0 && (
        <div className="p-10 sm:p-14 bg-white border border-slate-200 rounded-3xl text-center space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <CalendarCheck className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="text-base font-bold text-slate-900">No bookings in this tab</h3>
            <p className="text-xs text-slate-500 mt-1">
              {searchQuery
                ? 'No bookings matched your search query. Try clearing the filter.'
                : activeTab === 'requests'
                ? 'You do not have any pending booking requests awaiting review.'
                : `No bookings found under "${activeTab}".`}
            </p>
          </div>
        </div>
      )}

      {/* Bookings List */}
      {!loading && !error && filteredBookings.length > 0 && (
        <div className="space-y-3">
          {filteredBookings.map((b) => {
            const id = b.booking_id || b.id
            const badgeMeta = getStatusBadge(b.status)
            const BadgeIcon = badgeMeta.icon
            const isPending = b.status === 'PENDING'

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
                    {(b.booking_source === 'AREA_ADMIN_ASSISTED' || b.assisted_by_user_id) && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-[#166534] border border-emerald-200">
                        Booking created with Area Admin assistance{b.assisted_by_name ? ` (${b.assisted_by_name})` : ''}
                      </span>
                    )}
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
                  {/* Machinery & Farmer Info */}
                  <div className="sm:col-span-6 space-y-1">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <Tractor className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 truncate">
                          {b.equipment_name || 'Agricultural Machinery'}
                        </h4>
                        <p className="text-[11px] text-slate-500 truncate">
                          {b.equipment_type || 'Machinery'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 text-[11px] text-slate-600 pl-11">
                      <div className="flex items-center space-x-1">
                        <User className="w-3 h-3 text-slate-400" />
                        <span>Farmer: {b.farmer_name || 'Verified Farmer'}</span>
                      </div>
                      {b.farmer_phone && (
                        <>
                          <span>&bull;</span>
                          <a
                            href={`tel:${b.farmer_phone}`}
                            className="flex items-center space-x-1 text-emerald-700 hover:underline font-semibold"
                          >
                            <Phone className="w-3 h-3" />
                            <span>+91 {b.farmer_phone}</span>
                          </a>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Financials */}
                  <div className="sm:col-span-3 text-left sm:text-right">
                    <div className="text-[11px] text-slate-500">Total Rental</div>
                    <div className="text-sm font-extrabold text-slate-900">
                      ₹{Number(b.total_amount || 0).toLocaleString('en-IN')}
                    </div>
                    <div className="text-xs font-semibold text-emerald-700">
                      {language === 'te' ? '20% అడ్వాన్స్' : '20% Advance'}: ₹{Number(b.advance_amount || 0).toLocaleString('en-IN')}
                    </div>
                    {b.payment_status && (
                      <div className="text-[11px] font-medium text-slate-600 mt-0.5">
                        {getFriendlyPaymentStatus(b.payment_status, language)}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="sm:col-span-3 flex flex-wrap items-center justify-end gap-2 pt-2 sm:pt-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBooking(b)
                        setIsDetailsOpen(true)
                      }}
                      className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-sm font-bold transition-colors"
                    >
                      {language === 'te' ? 'వివరాలు' : 'Details'}
                    </button>

                    {isPending && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActionModal({ isOpen: true, booking: b, type: 'REJECT' })}
                          className="px-3.5 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-sm font-bold transition-colors"
                        >
                          {language === 'te' ? 'తిరస్కరించండి' : 'Reject Booking'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActionModal({ isOpen: true, booking: b, type: 'ACCEPT' })}
                          className="px-3.5 py-2.5 bg-[#166534] hover:bg-emerald-900 text-white rounded-xl text-sm font-bold transition-colors shadow-xs"
                        >
                          {language === 'te' ? 'ఆమోదించండి' : 'Accept Booking'}
                        </button>
                      </div>
                    )}

                    {['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'DISPUTED'].includes(b.status) && (
                      <Link
                        to={`/owner/inspections/${id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-[#f0fdf4] hover:bg-emerald-100 text-[#166534] border border-green-200 rounded-xl text-sm font-bold transition-colors"
                      >
                        <ClipboardCheck className="w-4 h-4" />
                        <span>
                          {b.status === 'CONFIRMED'
                            ? language === 'te' ? 'అప్పగింత' : 'Handover'
                            : b.status === 'IN_PROGRESS'
                            ? language === 'te' ? 'వాపసు తనిఖీ' : 'Return'
                            : language === 'te' ? 'తనిఖీలు' : 'Inspections'}
                        </span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Rejection / Cancellation Note */}
                {b.cancellation_reason && (
                  <div className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-700">Note: </span>
                    <span>{b.cancellation_reason}</span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Booking Details Modal */}
      {selectedBooking && (
        <OwnerBookingDetailsModal
          booking={selectedBooking}
          isOpen={isDetailsOpen}
          onClose={() => {
            setIsDetailsOpen(false)
            setSelectedBooking(null)
          }}
          onAcceptClick={(b) => setActionModal({ isOpen: true, booking: b, type: 'ACCEPT' })}
          onRejectClick={(b) => setActionModal({ isOpen: true, booking: b, type: 'REJECT' })}
        />
      )}

      {/* Booking Action Modal (Accept / Reject) */}
      {actionModal.isOpen && (
        <BookingActionModal
          booking={actionModal.booking}
          actionType={actionModal.type}
          isOpen={actionModal.isOpen}
          onClose={() => setActionModal({ isOpen: false, booking: null, type: 'ACCEPT' })}
          onSuccess={handleBookingActionComplete}
        />
      )}
    </div>
  )
}
