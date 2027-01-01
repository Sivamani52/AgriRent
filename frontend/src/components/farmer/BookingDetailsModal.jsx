import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  X,
  Calendar,
  Tractor,
  User,
  Phone,
  AlertCircle,
  Loader2,
  Trash2,
  ClipboardCheck,
  MapPin,
  Navigation,
  ExternalLink,
  CheckCircle2,
  ShieldCheck,
  Users,
  Edit3,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useLanguage from '../../hooks/useLanguage'
import bookingService from '../../services/bookingService'
import BookingDriverSelector from './BookingDriverSelector'
import { BookingRatingWidget } from '../common/StarRating'

export default function BookingDetailsModal({ booking, isOpen, onClose, onBookingUpdated }) {
  const { language } = useLanguage()
  const isTe = language === 'te'
  const [isCancelling, setIsCancelling] = useState(false)
  const [showCancelPrompt, setShowCancelPrompt] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [confirmingPickup, setConfirmingPickup] = useState(false)
  const [resolvingDriver, setResolvingDriver] = useState(false)

  // Change dates + driver option inline editor
  const [showDateChange, setShowDateChange] = useState(false)
  const [editStartDate, setEditStartDate] = useState('')
  const [editEndDate, setEditEndDate] = useState('')
  const [editBookingType, setEditBookingType] = useState('EQUIPMENT_ONLY')
  const [savingDates, setSavingDates] = useState(false)

  if (!isOpen || !booking) return null

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return {
          label: 'Awaiting Owner Confirmation',
          classes: 'bg-amber-100 text-amber-900 border-amber-300',
          dot: 'bg-amber-500',
        }
      case 'ACCEPTED':
        return {
          label: 'Accepted by Owner',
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
          label: 'Rental In Progress',
          classes: 'bg-green-100 text-green-900 border-green-300',
          dot: 'bg-green-500',
        }
      case 'COMPLETED':
        return {
          label: 'Completed',
          classes: 'bg-purple-100 text-purple-900 border-purple-300',
          dot: 'bg-purple-500',
        }
      case 'CANCELLED':
        return {
          label: 'Cancelled',
          classes: 'bg-red-100 text-red-900 border-red-300',
          dot: 'bg-red-500',
        }
      case 'REJECTED':
      default:
        return {
          label: status || 'Rejected',
          classes: 'bg-slate-100 text-slate-800 border-slate-300',
          dot: 'bg-slate-400',
        }
    }
  }

  const badgeMeta = getStatusBadge(booking.status)
  const canCancel = booking.status === 'PENDING' || booking.status === 'ACCEPTED'

  const handleCancelSubmit = async () => {
    try {
      setIsCancelling(true)
      const res = await bookingService.cancelBooking(
        booking.booking_id || booking.id,
        cancelReason || 'Cancelled by farmer'
      )
      if (res.success) {
        toast.success('Booking cancelled successfully')
        if (onBookingUpdated) {
          onBookingUpdated(booking.booking_id || booking.id, 'CANCELLED')
        }
        setShowCancelPrompt(false)
        onClose()
      } else {
        toast.error(res.message || 'Failed to cancel booking')
      }
    } catch (err) {
      toast.error(err.message || 'Failed to cancel booking')
    } finally {
      setIsCancelling(false)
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

  const canSeePickup = ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'DISPUTED'].includes(
    String(booking.status || '').toUpperCase()
  )
  const hasPickupCoords =
    booking.pickup_latitude !== null &&
    booking.pickup_latitude !== undefined &&
    booking.pickup_latitude !== '' &&
    booking.pickup_longitude !== null &&
    booking.pickup_longitude !== undefined &&
    booking.pickup_longitude !== ''

  const formattedPickupLine = [
    booking.pickup_address,
    booking.pickup_village,
    booking.pickup_mandal,
    booking.pickup_district,
    booking.pickup_pin_code,
  ]
    .filter(Boolean)
    .join(', ')

  const directionsUrl = hasPickupCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
        `${booking.pickup_latitude},${booking.pickup_longitude}`
      )}`
    : formattedPickupLine
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(formattedPickupLine)}`
    : null

  const mapEmbedUrl = hasPickupCoords
    ? `https://maps.google.com/maps?q=${encodeURIComponent(
        `${booking.pickup_latitude},${booking.pickup_longitude}`
      )}&z=15&output=embed`
    : null

  const handleConfirmNewPickup = async () => {
    try {
      setConfirmingPickup(true)
      const id = booking.booking_id || booking.id
      const res = await bookingService.confirmPickupLocation(id)
      if (res?.success) {
        toast.success(
          isTe ? 'కొత్త పికప్ చిరునామా నిర్ధారించబడింది!' : 'New pickup location confirmed!'
        )
        if (onBookingUpdated) {
          onBookingUpdated(id, booking.status, res.data)
        }
      } else {
        toast.error(res?.message || 'Failed to confirm pickup location')
      }
    } catch (err) {
      toast.error(err.message || 'Failed to confirm pickup location')
    } finally {
      setConfirmingPickup(false)
    }
  }

  const handleOpenDateChange = () => {
    const s = booking.start_date ? String(booking.start_date).slice(0, 10) : ''
    const e = booking.end_date ? String(booking.end_date).slice(0, 10) : ''
    setEditStartDate(s)
    setEditEndDate(e)
    setEditBookingType(booking.booking_type || 'EQUIPMENT_ONLY')
    setShowDateChange((prev) => !prev)
  }

  const handleSaveDateChange = async () => {
    const id = booking.booking_id || booking.id
    try {
      setSavingDates(true)
      const res = await bookingService.updateBookingDates(id, {
        start_date: editStartDate,
        end_date: editEndDate,
        booking_type: editBookingType,
      })
      if (res?.success) {
        toast.success('Booking dates & pricing updated!')
        setShowDateChange(false)
        onBookingUpdated?.(id, booking.status, {
          start_date: editStartDate,
          end_date: editEndDate,
          booking_type: res.data.bookingType,
          equipment_rental_amount: res.data.equipmentRentalAmount,
          driver_charge_amount: res.data.driverChargeAmount,
          total_amount: res.data.totalAmount,
          advance_amount: res.data.advanceAmount,
          driver_assignment_status: res.data.driverAssignmentStatus,
          driver_assigned_label: res.data.driverAssignedLabel,
        })
      } else {
        toast.error(res?.message || 'Failed to update dates')
      }
    } catch (err) {
      toast.error(err?.message || 'Could not update booking dates')
    } finally {
      setSavingDates(false)
    }
  }

  const handleDriverResolution = async (action) => {
    const id = booking.booking_id || booking.id
    try {
      setResolvingDriver(true)
      const res = await bookingService.resolveDriverUnavailability(id, action)
      if (res?.success) {
        toast.success(res.message || 'Booking updated')
        if (action === 'CANCEL_BOOKING') {
          onBookingUpdated?.(id, 'CANCELLED', { driver_assignment_status: 'CANCELLED' })
        } else {
          onBookingUpdated?.(id, booking.status, {
            booking_type: 'EQUIPMENT_ONLY',
            driver_charge_amount: 0,
            total_amount: res.data.totalAmount,
            advance_amount: res.data.advanceAmount,
            driver_assignment_status: 'CANCELLED',
            driver_assigned_label: null,
          })
        }
      } else {
        toast.error(res?.message || 'Action failed')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to update booking')
    } finally {
      setResolvingDriver(false)
    }
  }

  const canChangeDates =
    ['PENDING', 'ACCEPTED'].includes(booking.status) &&
    !['PAYMENT_PENDING', 'PAYMENT_VERIFIED'].includes(booking.latest_payment_status)

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 relative my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs font-bold bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                #BK-{String(booking.booking_id || booking.id).padStart(5, '0')}
              </span>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${badgeMeta.classes}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${badgeMeta.dot}`} />
                {badgeMeta.label}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-1">
              {booking.equipment_name || 'Machinery Rental'}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Details Grid */}
        <div className="space-y-4 text-xs">
          {/* Equipment & Owner */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 font-semibold text-slate-800">
                <Tractor className="w-4 h-4 text-emerald-600" />
                <span>{booking.equipment_name}</span>
              </div>
              <span className="text-slate-500 font-medium">
                {booking.equipment_type || 'Agricultural Equipment'}
              </span>
            </div>

            {booking.owner_name && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-slate-600">
                <div className="flex items-center space-x-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>Owner: {booking.owner_name}</span>
                </div>
                {booking.owner_phone && (
                  <div className="flex items-center space-x-1 text-slate-500">
                    <Phone className="w-3.5 h-3.5" />
                    <span>+91 {booking.owner_phone}</span>
                  </div>
                )}
              </div>
            )}

            {(booking.booking_source === 'AREA_ADMIN_ASSISTED' || booking.assisted_by_user_id) && (
              <div className="pt-2 border-t border-slate-200/60 text-emerald-900 bg-emerald-50/80 px-2.5 py-2 rounded-xl text-[11px] font-semibold">
                Booked with Area Admin assistance{booking.assisted_by_name ? `: ${booking.assisted_by_name}` : ''}
                {booking.assisted_by_phone ? ` (${booking.assisted_by_phone})` : ''}
              </div>
            )}
          </div>

          {/* Post-Acceptance Driver Unavailability Action Prompt */}
          {booking.driver_assignment_status === 'UNAVAILABLE_AFTER_BOOKING' && (
            <div className="p-4 rounded-2xl bg-red-50 border-2 border-red-300 space-y-2.5 text-red-950">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-black">Driver Became Unavailable</p>
                  <p className="text-xs text-red-900 mt-0.5">
                    {booking.driver_status_notes || 'Owner reported the assigned driver is unavailable.'}{' '}
                    Choose whether to continue with Equipment Only (removing the ₹
                    {Number(booking.driver_charge_amount || 0).toLocaleString('en-IN')} driver charge) or cancel your booking cleanly.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={resolvingDriver}
                  onClick={() => handleDriverResolution('ACCEPT_EQUIPMENT_ONLY')}
                  className="px-3.5 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold cursor-pointer"
                >
                  Accept Equipment Only
                </button>
                <button
                  type="button"
                  disabled={resolvingDriver}
                  onClick={() => handleDriverResolution('CANCEL_BOOKING')}
                  className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                >
                  Cancel Booking
                </button>
              </div>
            </div>
          )}

          {/* Pickup Location Card (Shown ONLY after owner accepts booking) */}
          {canSeePickup ? (
            <div className="p-4 rounded-2xl bg-[#f0fdf4] border-2 border-emerald-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-[#166534] flex items-center gap-2">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>
                    {isTe ? 'యంత్రం తీసుకునే చిరునామా (పికప్)' : 'Equipment Pickup Location'}
                  </span>
                </h4>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-[#166534] border border-green-200 text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  {isTe ? 'ఆమోదించిన చిరునామా' : 'Verified Booking Pickup'}
                </span>
              </div>

              {booking.pickup_address && (
                <p className="text-sm font-bold text-slate-900 leading-snug">
                  {booking.pickup_address}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 bg-white/80 p-3 rounded-xl border border-green-100">
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {isTe ? 'గ్రామం, మండలం, జిల్లా' : 'Village, Mandal & District'}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {[booking.pickup_village, booking.pickup_mandal, booking.pickup_district]
                      .filter(Boolean)
                      .join(', ') || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {isTe ? 'పిన్ కోడ్' : 'PIN Code'}
                  </span>
                  <span className="font-semibold text-slate-900 font-mono">
                    {booking.pickup_pin_code || '—'}
                  </span>
                </div>
                {hasPickupCoords && (
                  <div className="sm:col-span-2 pt-1 border-t border-slate-100 text-[11px] text-slate-600 font-mono">
                    {isTe ? 'కోఆర్డినేట్లు' : 'Coordinates'}: {booking.pickup_latitude}, {booking.pickup_longitude}
                  </div>
                )}
              </div>

              {/* Owner Updated Pickup Location Confirmation Banner */}
              {booking.pickup_change_pending && (
                <div className="p-3.5 rounded-xl bg-amber-50 border-2 border-amber-300 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-xs font-extrabold text-amber-950">
                        {isTe
                          ? 'యజమాని కొత్త పికప్ చిరునామాను ప్రతిపాదించారు'
                          : 'Owner Proposed a New Pickup Location'}
                      </p>
                      <p className="text-[11px] text-amber-900">
                        {isTe
                          ? 'మీరు నిర్ధారించే వరకు పాత చిరునామా అలాగే ఉంటుంది:'
                          : 'Your original pickup address stays locked until you confirm this new location:'}
                      </p>
                      <p className="text-xs font-bold text-slate-900 bg-white/90 p-2 rounded-lg border border-amber-200">
                        {[
                          booking.pending_pickup_address,
                          booking.pending_pickup_village,
                          booking.pending_pickup_mandal,
                          booking.pending_pickup_district,
                          booking.pending_pickup_pin_code,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={confirmingPickup}
                    onClick={handleConfirmNewPickup}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {confirmingPickup ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>
                      {isTe ? 'కొత్త చిరునామాను నిర్ధారించండి' : 'Confirm New Pickup Location'}
                    </span>
                  </button>
                </div>
              )}

              {/* Compact Map Preview */}
              {mapEmbedUrl && (
                <div className="rounded-xl overflow-hidden border border-green-200 bg-white h-36">
                  <iframe
                    title="Equipment Pickup Location Map Preview"
                    src={mapEmbedUrl}
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              )}

              {/* Large Get Directions & Call Owner CTAs */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                {directionsUrl && (
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-3.5 px-4 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-sm font-black flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <Navigation className="w-4 h-4 shrink-0" />
                    <span>{isTe ? 'గూగుల్ మ్యాప్స్‌లో దిశలు చూడండి (Get Directions)' : 'Get Directions'}</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}

                {booking.owner_phone && (
                  <a
                    href={`tel:+91${String(booking.owner_phone).replace(/\D/g, '').slice(-10)}`}
                    className="sm:w-auto py-3.5 px-4 rounded-xl bg-white hover:bg-green-50 text-[#166534] border-2 border-[#166534] text-sm font-black flex items-center justify-center gap-2 shadow-xs transition-colors"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>{isTe ? 'యజమానికి కాల్ చేయండి' : 'Call Owner'}</span>
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-slate-600">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span>
                {isTe
                  ? 'యజమాని బుకింగ్‌ను ఆమోదించిన తర్వాత యంత్రం తీసుకునే పూర్తి చిరునామా ఇక్కడ కనిపిస్తుంది.'
                  : 'Exact pickup location and Google Maps directions unlock automatically once the owner accepts your booking.'}
              </span>
            </div>
          )}

          {/* Schedule */}
          <div className="grid grid-cols-2 gap-3 p-3.5 bg-emerald-50/50 rounded-2xl border border-emerald-100">
            <div>
              <span className="text-[11px] font-medium text-emerald-800 block">Start Date</span>
              <span className="text-sm font-bold text-emerald-950 mt-0.5 block flex items-center">
                <Calendar className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                {formatDate(booking.start_date)}
              </span>
            </div>

            <div>
              <span className="text-[11px] font-medium text-emerald-800 block">End Date</span>
              <span className="text-sm font-bold text-emerald-950 mt-0.5 block flex items-center">
                <Calendar className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                {formatDate(booking.end_date)}
              </span>
            </div>
          </div>

          {/* Driver Service Summary */}
          <div className="p-3.5 bg-white rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#166534]" />
              <div>
                <span className="text-[11px] text-slate-500 block">Booking Type</span>
                <span className="text-xs font-extrabold text-slate-900">
                  {booking.booking_type === 'EQUIPMENT_WITH_DRIVER'
                    ? 'Equipment with Driver'
                    : 'Equipment Only'}
                </span>
              </div>
            </div>
            {booking.booking_type === 'EQUIPMENT_WITH_DRIVER' && (
              <div className="text-right">
                <span className="text-[11px] text-slate-500 block">Driver Assignment</span>
                <span className="text-xs font-bold text-[#166534]">
                  {booking.driver_assigned_label || booking.driver_assignment_status || 'PENDING_ASSIGNMENT'}
                </span>
              </div>
            )}
          </div>

          {/* Inline Change Dates & Driver Recheck */}
          {canChangeDates && !showDateChange && (
            <button
              type="button"
              onClick={handleOpenDateChange}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#166534] hover:underline cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Change Booking Dates or Driver Option</span>
            </button>
          )}

          {showDateChange && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-300 space-y-3">
              <p className="text-xs font-extrabold text-slate-900">Update Dates &amp; Recheck Availability</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={editStartDate}
                  onChange={(e) => setEditStartDate(e.target.value)}
                  className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                />
                <input
                  type="date"
                  min={editStartDate}
                  value={editEndDate}
                  onChange={(e) => setEditEndDate(e.target.value)}
                  className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                />
              </div>
              <BookingDriverSelector
                equipmentId={booking.equipment_id}
                startDate={editStartDate}
                endDate={editEndDate}
                excludeBookingId={booking.booking_id || booking.id}
                selectedType={editBookingType}
                onSelectType={setEditBookingType}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDateChange(false)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingDates}
                  onClick={handleSaveDateChange}
                  className="px-4 py-1.5 rounded-xl bg-[#166534] text-white text-xs font-bold"
                >
                  {savingDates ? 'Updating...' : 'Confirm Date Change'}
                </button>
              </div>
            </div>
          )}

          {/* Financial Breakdown */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex justify-between text-slate-600">
              <span>Daily Rental Rate:</span>
              <span className="font-semibold text-slate-900">
                ₹{Number(booking.price_per_day || 0).toLocaleString('en-IN')} / day
              </span>
            </div>
            {booking.equipment_rental_amount != null && (
              <div className="flex justify-between text-slate-600">
                <span>Equipment Rental:</span>
                <span className="font-semibold text-slate-900">
                  ₹{Number(booking.equipment_rental_amount).toLocaleString('en-IN')}
                </span>
              </div>
            )}
            {Number(booking.driver_charge_amount || 0) > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Driver Charge:</span>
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
              <span>20% Advance Payable:</span>
              <span>₹{Number(booking.advance_amount || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>

          {/* 5-Star Rating Section for Completed Bookings */}
          {booking.status === 'COMPLETED' && (
            <BookingRatingWidget
              bookingId={booking.booking_id || booking.id}
              equipmentName={booking.equipment_name}
              initialRating={booking.farmer_rating || 0}
              initialReviewText={booking.farmer_review_text || ''}
              hasRated={Boolean(booking.rating_id)}
              isTe={isTe}
              onRated={(saved) => {
                onBookingUpdated?.(booking.booking_id || booking.id, booking.status, {
                  rating_id: saved?.id || booking.rating_id || true,
                  farmer_rating: saved?.rating,
                  farmer_review_text: saved?.review_text,
                })
              }}
            />
          )}

          {/* Cancellation reason if cancelled */}
          {booking.cancellation_reason && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">Cancellation Note:</span>
                <span>{booking.cancellation_reason}</span>
              </div>
            </div>
          )}

          {/* Cancellation Prompt */}
          {showCancelPrompt && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-3">
              <h5 className="font-bold text-amber-900 text-xs">Confirm Booking Cancellation</h5>
              <p className="text-[11px] text-amber-800">
                Are you sure you want to cancel this booking request? This action cannot be reversed.
              </p>
              <textarea
                rows={2}
                placeholder="Reason for cancellation (optional)..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full p-2 text-xs border border-amber-300 rounded-xl bg-white"
              />
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowCancelPrompt(false)}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
                >
                  Keep Booking
                </button>
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={handleCancelSubmit}
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1"
                >
                  {isCancelling ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <span>Confirm Cancel</span>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            {booking.status === 'ACCEPTED' && (
              <Link
                to={`/farmer/payments?booking_id=${booking.booking_id || booking.id}`}
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold transition-colors"
              >
                Pay 20% Advance
              </Link>
            )}
            {['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'DISPUTED'].includes(booking.status) && (
              <Link
                to={`/farmer/inspections/${booking.booking_id || booking.id}`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold transition-colors"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>
                  {booking.status === 'CONFIRMED'
                    ? 'Handover Inspection'
                    : booking.status === 'IN_PROGRESS'
                    ? 'Return & Inspection'
                    : 'Inspection Dossier'}
                </span>
              </Link>
            )}
            {canCancel && !showCancelPrompt && (
              <button
                type="button"
                onClick={() => setShowCancelPrompt(true)}
                className="text-xs font-semibold text-red-600 hover:text-red-700 flex items-center space-x-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Cancel Booking</span>
              </button>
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
