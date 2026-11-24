import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Tractor,
  Search,
  CalendarCheck,
  Clock,
  CheckCircle2,
  Calendar,
  MapPin,
  Phone,
  Mail,
  AlertCircle,
  RotateCcw,
  ChevronRight,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import bookingService from '../../services/bookingService'
import locationService from '../../services/locationService'
import BookingDetailsModal from '../../components/farmer/BookingDetailsModal'

export default function FarmerDashboard() {
  const { user } = useAuth()

  const farmerId = user?.farmerId || user?.farmer_id
  const farmerName = user?.full_name || user?.fullName || 'Farmer'
  const farmerCode = user?.farmer_code || user?.farmerCode || `FAR-${String(farmerId || user?.id || 1).padStart(4, '0')}`

  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(Boolean(farmerId))
  const [error, setError] = useState(null)
  const [locationData, setLocationData] = useState(null)
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)

  // Fetch live bookings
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
          console.error('Failed to load farmer bookings:', err)
          setError(err.message || 'Unable to load dashboard bookings')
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
      console.error('Failed to load farmer bookings:', err)
      setError(err.message || 'Unable to load dashboard bookings')
    } finally {
      setLoading(false)
    }
  }

  // Load location info if available
  useEffect(() => {
    let isMounted = true
    if (user?.location_id) {
      locationService
        .getLocationById(user.location_id)
        .then((res) => {
          if (isMounted && res?.success && res.data) {
            setLocationData(res.data)
          }
        })
        .catch(() => {
          if (isMounted) setLocationData(null)
        })
    }
    return () => {
      isMounted = false
    }
  }, [user?.location_id])

  // Derive metrics from live data
  const metrics = useMemo(() => {
    const total = bookings.length
    const pending = bookings.filter((b) => b.status === 'PENDING').length
    const accepted = bookings.filter((b) => b.status === 'ACCEPTED').length
    const active = bookings.filter((b) => ['CONFIRMED', 'IN_PROGRESS'].includes(b.status)).length
    const completed = bookings.filter((b) => b.status === 'COMPLETED').length
    return { total, pending, accepted, active, completed }
  }, [bookings])

  // Recent 5 bookings
  const recentBookings = useMemo(() => {
    return [...bookings].slice(0, 5)
  }, [bookings])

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
        }
      case 'ACCEPTED':
        return {
          label: 'Accepted',
          classes: 'bg-blue-50 text-blue-800 border-blue-200',
          dot: 'bg-blue-500',
        }
      case 'CONFIRMED':
        return {
          label: 'Confirmed',
          classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          dot: 'bg-emerald-500',
        }
      case 'IN_PROGRESS':
        return {
          label: 'Active',
          classes: 'bg-green-50 text-green-800 border-green-200',
          dot: 'bg-green-500',
        }
      case 'COMPLETED':
        return {
          label: 'Completed',
          classes: 'bg-purple-50 text-purple-800 border-purple-200',
          dot: 'bg-purple-500',
        }
      case 'CANCELLED':
        return {
          label: 'Cancelled',
          classes: 'bg-slate-100 text-slate-700 border-slate-200',
          dot: 'bg-slate-400',
        }
      case 'REJECTED':
      default:
        return {
          label: status || 'Rejected',
          classes: 'bg-red-50 text-red-800 border-red-200',
          dot: 'bg-red-500',
        }
    }
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* 1. Welcome Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-green-800 text-white p-6 sm:p-8 shadow-sm relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-semibold text-emerald-100 border border-white/10">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
            <span>Verified Farmer Member &bull; {farmerCode}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Welcome back, {farmerName}!
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
            Manage your agricultural machinery rentals, review active booking statuses, and discover equipment available in your district.
          </p>
        </div>

        {/* Decorative background element */}
        <div className="absolute right-0 bottom-0 translate-x-8 translate-y-8 opacity-10 pointer-events-none hidden sm:block">
          <Tractor className="w-64 h-64 text-white" />
        </div>
      </div>

      {/* 2. Farmer Profile Summary Card */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center font-black text-lg shadow-xs shrink-0">
              {farmerName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-slate-900">{farmerName}</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase tracking-wide">
                  Farmer
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                Farmer ID: <span className="font-semibold text-slate-700">{farmerCode}</span>
              </p>
            </div>
          </div>

          <Link
            to="/profile"
            className="inline-flex items-center text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
          >
            <span>Update Profile & Location</span>
            <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
          </Link>
        </div>

        {/* Profile Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="flex items-center space-x-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <Phone className="w-4 h-4 text-slate-400 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] font-medium text-slate-400 block uppercase">Phone</span>
              <span className="font-semibold text-slate-800 truncate block">
                {user?.phone ? `+91 ${user.phone}` : 'Not provided'}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <Mail className="w-4 h-4 text-slate-400 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] font-medium text-slate-400 block uppercase">Email</span>
              <span className="font-semibold text-slate-800 truncate block">
                {user?.email || 'Not provided'}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] font-medium text-slate-400 block uppercase">Location</span>
              <span className="font-semibold text-slate-800 truncate block">
                {locationData
                  ? `${locationData.village || locationData.mandal}, ${locationData.district}`
                  : 'Assigned District Area'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Live Statistics Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
            Booking & Rental Overview
          </h3>
          <Link
            to="/farmer/bookings"
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center"
          >
            <span>View All</span>
            <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* Total Bookings */}
          <Link
            to="/farmer/bookings"
            className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Total Bookings</span>
              <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                <CalendarCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900 mt-2">
              {loading ? '-' : metrics.total}
            </div>
            <span className="text-[11px] text-slate-400 mt-0.5 block">Lifetime bookings</span>
          </Link>

          {/* Pending Requests */}
          <Link
            to="/farmer/bookings?status=pending"
            className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-amber-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-700">Pending</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-amber-900 mt-2">
              {loading ? '-' : metrics.pending}
            </div>
            <span className="text-[11px] text-amber-700/80 mt-0.5 block">Awaiting owner</span>
          </Link>

          {/* Accepted Bookings */}
          <Link
            to="/farmer/bookings?status=accepted"
            className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-blue-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-700">Accepted</span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-blue-900 mt-2">
              {loading ? '-' : metrics.accepted}
            </div>
            <span className="text-[11px] text-blue-700/80 mt-0.5 block">Ready for advance</span>
          </Link>

          {/* Active Rentals */}
          <Link
            to="/farmer/bookings?status=active"
            className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700">Active Rentals</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Tractor className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-emerald-950 mt-2">
              {loading ? '-' : metrics.active}
            </div>
            <span className="text-[11px] text-emerald-700/80 mt-0.5 block">Currently in field</span>
          </Link>

          {/* Completed Rentals */}
          <Link
            to="/farmer/bookings?status=completed"
            className="col-span-2 sm:col-span-1 p-4 bg-white rounded-2xl border border-slate-200 hover:border-purple-300 hover:shadow-2xs transition-all text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-purple-700">Completed</span>
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-purple-900 mt-2">
              {loading ? '-' : metrics.completed}
            </div>
            <span className="text-[11px] text-purple-700/80 mt-0.5 block">Finished rentals</span>
          </Link>
        </div>
      </div>

      {/* 4. Quick Action CTA to Find Equipment */}
      <div className="p-6 bg-gradient-to-br from-emerald-50 via-white to-green-50/50 rounded-3xl border border-emerald-200 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-2xs">
        <div className="space-y-1.5 max-w-xl text-left">
          <div className="inline-flex items-center space-x-1.5 text-xs font-bold text-emerald-800 bg-emerald-100/70 px-2.5 py-0.5 rounded-full">
            <Search className="w-3.5 h-3.5" />
            <span>Direct Farmer-to-Owner Machinery Rental</span>
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            Need equipment for your upcoming season?
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Browse verified tractors, harvesters, rotavators, and sprayers with transparent daily rates and local support from your Area Administrator.
          </p>
        </div>

        <Link
          to="/farmer/equipment"
          className="inline-flex items-center justify-center px-5 py-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl text-xs font-bold shadow-xs hover:shadow-md transition-all shrink-0"
        >
          <span>Find Equipment Now</span>
          <ArrowRight className="w-4 h-4 ml-2" />
        </Link>
      </div>

      {/* 5. Recent Booking Activity */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Recent Booking Activity</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Your latest rental requests and status updates from equipment owners.
            </p>
          </div>

          <Link
            to="/farmer/bookings"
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
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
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
              <Calendar className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-bold text-slate-900">No bookings yet</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              You haven&apos;t placed any rental requests yet. Explore available equipment to find what you need.
            </p>
            <Link
              to="/farmer/equipment"
              className="inline-flex items-center px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-colors"
            >
              <Search className="w-3.5 h-3.5 mr-1.5" />
              <span>Browse Equipment</span>
            </Link>
          </div>
        )}

        {/* List of Recent Bookings */}
        {!loading && !error && recentBookings.length > 0 && (
          <div className="divide-y divide-slate-100">
            {recentBookings.map((b) => {
              const id = b.booking_id || b.id
              const badgeMeta = getStatusBadge(b.status)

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
                        <span>Owner: {b.owner_name || 'Verified Owner'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end space-x-4">
                    <div className="text-left sm:text-right">
                      <div className="text-xs font-bold text-slate-900">
                        ₹{Number(b.total_amount || 0).toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-emerald-700 font-semibold">
                        Advance: ₹{Number(b.advance_amount || 0).toLocaleString('en-IN')}
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${badgeMeta.classes}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${badgeMeta.dot}`} />
                      {badgeMeta.label}
                    </span>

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
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Booking Details Modal */}
      {selectedBooking && (
        <BookingDetailsModal
          booking={selectedBooking}
          isOpen={isDetailsOpen}
          onClose={() => {
            setIsDetailsOpen(false)
            setSelectedBooking(null)
          }}
          onBookingUpdated={(bId, newStatus) => {
            setBookings((prev) =>
              prev.map((b) =>
                (b.booking_id || b.id) === Number(bId) ? { ...b, status: newStatus } : b
              )
            )
          }}
        />
      )}
    </div>
  )
}
