import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Tractor,
  PlusCircle,
  Inbox,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Layers,
  AlertTriangle,
  RotateCcw,
  ChevronRight,
  ArrowRight,
  User,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import equipmentService from '../../services/equipmentService'
import bookingService from '../../services/bookingService'
import BookingActionModal from '../../components/owner/BookingActionModal'
import OwnerBookingDetailsModal from '../../components/owner/OwnerBookingDetailsModal'

export default function OwnerDashboard() {
  const { user } = useAuth()

  const ownerId = user?.owner_id || user?.ownerId
  const ownerName = user?.full_name || user?.fullName || 'Equipment Owner'
  const isVerifiedOwner = (user?.verification_status || user?.verificationStatus) === 'VERIFIED'

  const [equipmentList, setEquipmentList] = useState([])
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(Boolean(ownerId))
  const [error, setError] = useState(null)

  // Modals
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [actionModal, setActionModal] = useState({ isOpen: false, booking: null, type: 'ACCEPT' })

  useEffect(() => {
    let isMounted = true
    if (!ownerId) {
      return
    }

    Promise.all([
      equipmentService.getEquipmentByOwner(ownerId),
      bookingService.getOwnerBookings(ownerId),
    ])
      .then(([eqRes, bkRes]) => {
        if (isMounted) {
          if (eqRes?.success && Array.isArray(eqRes.data)) {
            setEquipmentList(eqRes.data)
          } else {
            setEquipmentList([])
          }

          if (bkRes?.success && Array.isArray(bkRes.data)) {
            setBookings(bkRes.data)
          } else {
            setBookings([])
          }
          setLoading(false)
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Failed to load owner dashboard data:', err)
          setError(err.message || 'Unable to load dashboard data')
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [ownerId])

  const handleRetry = async () => {
    if (!ownerId) return
    setLoading(true)
    setError(null)
    try {
      const [eqRes, bkRes] = await Promise.all([
        equipmentService.getEquipmentByOwner(ownerId),
        bookingService.getOwnerBookings(ownerId),
      ])
      if (eqRes?.success && Array.isArray(eqRes.data)) setEquipmentList(eqRes.data)
      if (bkRes?.success && Array.isArray(bkRes.data)) setBookings(bkRes.data)
    } catch (err) {
      console.error('Retry error:', err)
      setError(err.message || 'Unable to load dashboard data')
    } finally {
      setLoading(false)
    }
  }

  // Derived metrics from actual backend data
  const metrics = useMemo(() => {
    const totalEquipment = equipmentList.length
    const availableEquipment = equipmentList.filter((e) => e.status === 'AVAILABLE').length
    const bookedEquipment = equipmentList.filter((e) => e.status === 'BOOKED').length
    const inUseEquipment = equipmentList.filter((e) => e.status === 'IN_USE').length
    const pendingVerification = equipmentList.filter((e) => e.verification_status === 'PENDING').length
    const pendingRequests = bookings.filter((b) => b.status === 'PENDING').length
    const acceptedBookings = bookings.filter((b) => b.status === 'ACCEPTED').length

    return {
      totalEquipment,
      availableEquipment,
      bookedEquipment,
      inUseEquipment,
      pendingVerification,
      pendingRequests,
      acceptedBookings,
    }
  }, [equipmentList, bookings])

  // Recent 5 booking requests/activity
  const recentBookings = useMemo(() => {
    return [...bookings].slice(0, 5)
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

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* 1. Welcome Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white p-6 sm:p-8 shadow-sm relative overflow-hidden text-left">
        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs text-xs font-semibold text-emerald-300 border border-white/10">
            {isVerifiedOwner ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Verified Machinery Owner &bull; ID: #{ownerId}</span>
              </>
            ) : (
              <>
                <Clock className="w-3.5 h-3.5 text-amber-300" />
                <span>Owner Account &bull; Verification in Review</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Welcome back, {ownerName}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Monitor your machinery listings, approve incoming farmer rental requests, manage availability, and review fleet performance.
          </p>
        </div>

        {/* Decorative background element */}
        <div className="absolute right-0 bottom-0 translate-x-8 translate-y-8 opacity-10 pointer-events-none hidden sm:block">
          <Tractor className="w-64 h-64 text-emerald-400" />
        </div>
      </div>

      {/* 2. Action Alerts: Pending verification or pending bookings */}
      {metrics.pendingRequests > 0 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Inbox className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-amber-950">
                You have {metrics.pendingRequests} pending rental {metrics.pendingRequests === 1 ? 'request' : 'requests'}!
              </h4>
              <p className="text-xs text-amber-800">
                Farmers are awaiting your confirmation. Review rental dates and accept or reject.
              </p>
            </div>
          </div>

          <Link
            to="/owner/bookings?tab=requests"
            className="inline-flex items-center px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shrink-0 transition-colors shadow-xs"
          >
            <span>Review Requests</span>
            <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Link>
        </div>
      )}

      {/* 3. Live Metrics Grid */}
      <div>
        <div className="flex items-center justify-between mb-3 text-left">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
            Fleet & Rental Overview
          </h3>
          <Link
            to="/owner/equipment"
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center"
          >
            <span>Manage Equipment</span>
            <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {/* Total Equipment */}
          <Link
            to="/owner/equipment"
            className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500">Total Machinery</span>
              <div className="w-7 h-7 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                <Layers className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900 mt-2">
              {loading ? '-' : metrics.totalEquipment}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">Total listings</span>
          </Link>

          {/* Available Equipment */}
          <Link
            to="/owner/equipment?tab=available"
            className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-emerald-700">Available</span>
              <div className="w-7 h-7 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-2xl font-black text-emerald-950 mt-2">
              {loading ? '-' : metrics.availableEquipment}
            </div>
            <span className="text-[10px] text-emerald-700/80 mt-0.5 block">Ready for rent</span>
          </Link>

          {/* Booked Equipment */}
          <Link
            to="/owner/equipment?tab=booked"
            className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-blue-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-blue-700">Booked</span>
              <div className="w-7 h-7 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                <CalendarCheck className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-2xl font-black text-blue-900 mt-2">
              {loading ? '-' : metrics.bookedEquipment}
            </div>
            <span className="text-[10px] text-blue-700/80 mt-0.5 block">Scheduled advance</span>
          </Link>

          {/* Equipment Currently in Use */}
          <Link
            to="/owner/equipment?tab=booked"
            className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-purple-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-purple-700">In Field Use</span>
              <div className="w-7 h-7 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                <Tractor className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-2xl font-black text-purple-900 mt-2">
              {loading ? '-' : metrics.inUseEquipment}
            </div>
            <span className="text-[10px] text-purple-700/80 mt-0.5 block">Currently working</span>
          </Link>

          {/* Pending Verification */}
          <Link
            to="/owner/equipment?tab=pending"
            className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-amber-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-amber-700">Under Review</span>
              <div className="w-7 h-7 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Clock className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-2xl font-black text-amber-900 mt-2">
              {loading ? '-' : metrics.pendingVerification}
            </div>
            <span className="text-[10px] text-amber-700/80 mt-0.5 block">Pending admin check</span>
          </Link>

          {/* Pending Booking Requests */}
          <Link
            to="/owner/bookings?tab=requests"
            className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-amber-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-amber-700">Requests</span>
              <div className="w-7 h-7 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Inbox className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-2xl font-black text-amber-900 mt-2">
              {loading ? '-' : metrics.pendingRequests}
            </div>
            <span className="text-[10px] text-amber-700/80 mt-0.5 block">Require your action</span>
          </Link>

          {/* Accepted Bookings */}
          <Link
            to="/owner/bookings?tab=accepted"
            className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-emerald-700">Accepted</span>
              <div className="w-7 h-7 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-2xl font-black text-emerald-950 mt-2">
              {loading ? '-' : metrics.acceptedBookings}
            </div>
            <span className="text-[10px] text-emerald-700/80 mt-0.5 block">Awaiting advance</span>
          </Link>
        </div>
      </div>

      {/* 4. Quick Actions Banner */}
      <div className="p-6 bg-gradient-to-br from-emerald-50 via-white to-green-50/50 rounded-3xl border border-emerald-200 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-2xs text-left">
        <div className="space-y-1.5 max-w-xl">
          <div className="inline-flex items-center space-x-1.5 text-xs font-bold text-emerald-800 bg-emerald-100/70 px-2.5 py-0.5 rounded-full">
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Expand Your Machinery Fleet</span>
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            Have more tractors, tillers, or harvesters available?
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            List additional machinery with photographs, specifications, and daily rates to earn steady rental income from nearby verified farmers.
          </p>
        </div>

        <Link
          to="/owner/equipment/new"
          className="inline-flex items-center justify-center px-5 py-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl text-xs font-bold shadow-xs hover:shadow-md transition-all shrink-0"
        >
          <PlusCircle className="w-4 h-4 mr-2" />
          <span>Add New Equipment</span>
        </Link>
      </div>

      {/* 5. Recent Booking Activity */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden text-left">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Recent Booking Requests & Activity</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Review farmer rental requests and track rental schedules.
            </p>
          </div>

          <Link
            to="/owner/bookings"
            className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center"
          >
            <span>View All ({bookings.length})</span>
            <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
          </Link>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-16 bg-slate-100 rounded-2xl animate-pulse" />
            ))}
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="p-8 text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
            <h4 className="text-sm font-bold text-slate-900">Failed to load booking activity</h4>
            <p className="text-xs text-slate-500">{error}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center px-4 py-2 bg-emerald-700 text-white rounded-xl text-xs font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && recentBookings.length === 0 && (
          <div className="p-10 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
              <CalendarCheck className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-bold text-slate-900">No booking requests yet</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              When farmers in your district submit rental requests for your machinery, they will appear right here for approval.
            </p>
          </div>
        )}

        {/* Recent Bookings List */}
        {!loading && !error && recentBookings.length > 0 && (
          <div className="divide-y divide-slate-100">
            {recentBookings.map((b) => {
              const id = b.booking_id || b.id
              const isPending = b.status === 'PENDING'

              return (
                <div
                  key={id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <Tractor className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-sm text-slate-900 truncate">
                          {b.equipment_name || 'Machinery'}
                        </span>
                        <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                          #BK-{String(id).padStart(5, '0')}
                        </span>
                      </div>
                      <div className="flex items-center text-xs text-slate-500 space-x-2 mt-0.5">
                        <span>
                          {formatDate(b.start_date)} &mdash; {formatDate(b.end_date)}
                        </span>
                        <span>&bull;</span>
                        <span className="flex items-center space-x-1">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>Farmer: {b.farmer_name || 'Verified Farmer'}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end space-x-3">
                    <div className="text-left sm:text-right">
                      <div className="text-xs font-bold text-slate-900">
                        ₹{Number(b.total_amount || 0).toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-emerald-700 font-semibold">
                        Advance: ₹{Number(b.advance_amount || 0).toLocaleString('en-IN')}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBooking(b)
                        setIsDetailsOpen(true)
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-colors"
                    >
                      Details
                    </button>

                    {isPending && (
                      <div className="flex items-center space-x-1.5">
                        <button
                          type="button"
                          onClick={() => setActionModal({ isOpen: true, booking: b, type: 'REJECT' })}
                          className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl text-xs font-bold border border-red-200 transition-colors"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => setActionModal({ isOpen: true, booking: b, type: 'ACCEPT' })}
                          className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
                        >
                          Accept
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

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
