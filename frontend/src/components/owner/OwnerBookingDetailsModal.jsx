import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  X,
  Calendar,
  Tractor,
  User,
  Phone,
  CheckCircle2,
  AlertCircle,
  ClipboardCheck,
  Users,
} from 'lucide-react'
import toast from 'react-hot-toast'
import bookingService from '../../services/bookingService'
import equipmentService from '../../services/equipmentService'

export default function OwnerBookingDetailsModal({
  booking,
  isOpen,
  onClose,
  onAcceptClick,
  onRejectClick,
}) {
  const [drivers, setDrivers] = useState([])
  const [selectedDriverId, setSelectedDriverId] = useState('')
  const [unavailReason, setUnavailReason] = useState('')
  const [showUnavailBox, setShowUnavailBox] = useState(false)
  const [busyAction, setBusyAction] = useState(false)

  const bookingId = booking?.booking_id || booking?.id

  useEffect(() => {
    let isMounted = true
    if (isOpen && booking?.booking_type === 'EQUIPMENT_WITH_DRIVER') {
      equipmentService
        .getOwnerDrivers()
        .then((res) => {
          if (isMounted && res?.success && Array.isArray(res.data)) {
            setDrivers(res.data)
            setSelectedDriverId(booking.assigned_driver_id ? String(booking.assigned_driver_id) : '')
          }
        })
        .catch(() => {})
    }
    return () => {
      isMounted = false
    }
  }, [isOpen, booking?.booking_type, booking?.assigned_driver_id])

  if (!isOpen || !booking) return null

  const handleAssignDriver = async () => {
    if (!selectedDriverId || busyAction) return
    try {
      setBusyAction(true)
      const res = await bookingService.assignBookingDriver(bookingId, selectedDriverId)
      toast.success(res?.message || 'Driver updated cleanly')
      onClose()
    } catch (err) {
      toast.error(err?.message || 'Failed to assign driver')
    } finally {
      setBusyAction(false)
    }
  }

  const handleFlagUnavailable = async () => {
    if (!unavailReason.trim() || busyAction) {
      toast.error('Please enter why the driver became unavailable')
      return
    }
    try {
      setBusyAction(true)
      const res = await bookingService.reportDriverUnavailable(bookingId, unavailReason.trim())
      toast.success(res?.message || 'Farmer notified about driver availability')
      setShowUnavailBox(false)
      onClose()
    } catch (err) {
      toast.error(err?.message || 'Failed to report driver unavailability')
    } finally {
      setBusyAction(false)
    }
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return {
          label: 'Pending Owner Review',
          classes: 'bg-amber-100 text-amber-900 border-amber-300',
          dot: 'bg-amber-500',
        }
      case 'ACCEPTED':
        return {
          label: 'Accepted by You (Awaiting Advance)',
          classes: 'bg-blue-100 text-blue-900 border-blue-300',
          dot: 'bg-blue-500',
        }
      case 'CONFIRMED':
        return {
          label: 'Advance Confirmed',
          classes: 'bg-emerald-100 text-emerald-900 border-emerald-300',
          dot: 'bg-emerald-500',
        }
      case 'IN_PROGRESS':
        return {
          label: 'Rental Active in Field',
          classes: 'bg-green-100 text-green-900 border-green-300',
          dot: 'bg-green-500',
        }
      case 'COMPLETED':
        return {
          label: 'Completed & Returned',
          classes: 'bg-purple-100 text-purple-900 border-purple-300',
          dot: 'bg-purple-500',
        }
      case 'CANCELLED':
        return {
          label: 'Cancelled',
          classes: 'bg-slate-100 text-slate-800 border-slate-300',
          dot: 'bg-slate-400',
        }
      case 'REJECTED':
      default:
        return {
          label: status || 'Rejected',
          classes: 'bg-red-100 text-red-900 border-red-300',
          dot: 'bg-red-500',
        }
    }
  }

  const badgeMeta = getStatusBadge(booking.status)
  const isPending = booking.status === 'PENDING'

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A'
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 relative my-8 animate-in fade-in zoom-in-95 duration-150 text-left">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs font-bold bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                #BK-{String(bookingId).padStart(5, '0')}
              </span>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${badgeMeta.classes}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${badgeMeta.dot}`} />
                {badgeMeta.label}
              </span>
              {(booking.booking_source === 'AREA_ADMIN_ASSISTED' || booking.assisted_by_user_id) && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-[#166534] border border-emerald-200">
                  Booking created with Area Admin assistance
                </span>
              )}
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-1">
              {booking.equipment_name || 'Machinery Rental'}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Details Grid */}
        <div className="space-y-4 text-xs">
          {/* Equipment & Farmer Card */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 font-semibold text-slate-800">
                <Tractor className="w-4 h-4 text-emerald-600" />
                <span>{booking.equipment_name}</span>
              </div>
              <span className="text-slate-500 font-medium">
                {booking.equipment_type || 'Agricultural Machinery'}
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-slate-600">
              <div className="flex items-center space-x-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>Farmer: {booking.farmer_name || 'Farmer Demo'}</span>
              </div>
              {booking.farmer_phone && (
                <a
                  href={`tel:${booking.farmer_phone}`}
                  className="flex items-center space-x-1 text-emerald-700 hover:underline font-semibold"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>+91 {booking.farmer_phone}</span>
                </a>
              )}
            </div>

            {(booking.booking_source === 'AREA_ADMIN_ASSISTED' || booking.assisted_by_user_id) && (
              <div className="pt-2 border-t border-slate-200/60 text-emerald-900 bg-emerald-50/70 p-2 rounded-xl text-[11px] font-semibold">
                Booked via Area Admin assistance{booking.assisted_by_name ? `: ${booking.assisted_by_name}` : ''}
                {booking.assisted_by_phone ? ` (${booking.assisted_by_phone})` : ''}
              </div>
            )}
          </div>

          {/* Schedule */}
          <div className="grid grid-cols-2 gap-3 p-3.5 bg-emerald-50/50 rounded-2xl border border-emerald-100">
            <div>
              <span className="text-[11px] font-medium text-emerald-800 block">Start Date</span>
              <span className="text-sm font-bold text-emerald-950 mt-0.5 flex items-center">
                <Calendar className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                {formatDate(booking.start_date)}
              </span>
            </div>

            <div>
              <span className="text-[11px] font-medium text-emerald-800 block">End Date</span>
              <span className="text-sm font-bold text-emerald-950 mt-0.5 flex items-center">
                <Calendar className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                {formatDate(booking.end_date)}
              </span>
            </div>
          </div>

          {/* Financial Breakdown */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex justify-between text-slate-600">
              <span>Booking Type:</span>
              <span className="font-bold text-[#166534]">
                {booking.booking_type === 'EQUIPMENT_WITH_DRIVER'
                  ? 'Equipment with Driver'
                  : 'Equipment Only'}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Daily Rental Rate:</span>
              <span className="font-semibold text-slate-900">
                ₹{Number(booking.price_per_day || 0).toLocaleString('en-IN')} / day
              </span>
            </div>
            {Number(booking.driver_charge_amount || 0) > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Driver Service Charge:</span>
                <span className="font-semibold text-[#166534]">
                  + ₹{Number(booking.driver_charge_amount).toLocaleString('en-IN')}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Total Rental Amount:</span>
              <span className="font-bold text-slate-900">
                ₹{Number(booking.total_amount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between pt-1 border-t border-slate-200 font-bold text-emerald-900">
              <span>20% Advance Payable by Farmer:</span>
              <span>₹{Number(booking.advance_amount || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>

          {/* Driver Management for Accepted/Confirmed Driver Bookings */}
          {booking.booking_type === 'EQUIPMENT_WITH_DRIVER' && (
            <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#166534] flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  Driver Assignment Status
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white text-[#166534] border border-green-200 font-bold text-[10px]">
                  {booking.driver_assigned_label || booking.driver_assignment_status || 'PENDING_ASSIGNMENT'}
                </span>
              </div>

              {['ACCEPTED', 'CONFIRMED'].includes(booking.status) &&
                booking.driver_assignment_status !== 'UNAVAILABLE_AFTER_BOOKING' && (
                  <div className="space-y-2 pt-1">
                    {drivers.length > 0 && (
                      <div className="flex items-center gap-2">
                        <select
                          value={selectedDriverId}
                          onChange={(e) => setSelectedDriverId(e.target.value)}
                          className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                        >
                          <option value="">Select Driver from Pool</option>
                          {drivers.map((d) => (
                            <option key={d.id} value={String(d.id)}>
                              {d.driver_label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busyAction || !selectedDriverId}
                          onClick={handleAssignDriver}
                          className="px-3 py-1.5 rounded-xl bg-[#166534] text-white text-xs font-bold"
                        >
                          Update Driver
                        </button>
                      </div>
                    )}

                    {!showUnavailBox ? (
                      <button
                        type="button"
                        onClick={() => setShowUnavailBox(true)}
                        className="text-xs font-bold text-red-700 hover:underline cursor-pointer"
                      >
                        Report Driver Unavailable (Notify Farmer)
                      </button>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 space-y-2">
                        <input
                          type="text"
                          value={unavailReason}
                          onChange={(e) => setUnavailReason(e.target.value)}
                          placeholder="Reason driver became unavailable..."
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-red-300 bg-white"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowUnavailBox(false)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={handleFlagUnavailable}
                            className="px-3 py-1 rounded-lg bg-red-600 text-white text-xs font-bold"
                          >
                            Confirm &amp; Notify Farmer
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
            </div>
          )}

          {/* Cancellation or rejection note */}
          {booking.cancellation_reason && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">Note / Reason:</span>
                <span>{booking.cancellation_reason}</span>
              </div>
            </div>
          )}

          {/* Status contextual note */}
          {booking.status === 'ACCEPTED' && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900">
              <div className="font-bold flex items-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Awaiting Farmer Advance Payment</span>
              </div>
              <p className="text-[11px] mt-1 text-blue-800">
                You accepted this booking. The farmer has a payment window to deposit the 20% advance. Once deposited, the booking will transition to CONFIRMED.
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
          <div>
            {isPending && (
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onRejectClick(booking)
                  }}
                  className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition-colors"
                >
                  Reject Request
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onAcceptClick(booking)
                  }}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
                >
                  Accept Request
                </button>
              </div>
            )}

            {['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'DISPUTED'].includes(booking.status) && (
              <Link
                to={`/owner/inspections/${booking.booking_id || booking.id}`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold transition-colors"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>
                  {booking.status === 'CONFIRMED'
                    ? 'Start Initial Inspection'
                    : booking.status === 'IN_PROGRESS'
                    ? 'Final Return Inspection'
                    : 'View Inspection Dossier'}
                </span>
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
