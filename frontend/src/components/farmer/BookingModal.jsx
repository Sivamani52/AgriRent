import { useState, useMemo } from 'react'
import {
  Calendar,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Tractor,
  Clock,
  ShieldCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import bookingService from '../../services/bookingService'

export default function BookingModal({ equipment, isOpen, onClose, onSuccess }) {
  // Format today's date in YYYY-MM-DD format for HTML date picker min attribute
  const todayStr = useMemo(() => {
    const d = new Date()
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }, [])

  // Tomorrow's date for recommended default start
  const tomorrowStr = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }, [])

  const [startDate, setStartDate] = useState(tomorrowStr)
  const [endDate, setEndDate] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [bookingSuccessData, setBookingSuccessData] = useState(null)

  // Calculate rental duration in days
  const rentalCalculation = useMemo(() => {
    if (!startDate || !endDate) return null

    const start = new Date(startDate)
    const end = new Date(endDate)

    if (isNaN(start.getTime()) || isNaN(end.getTime())) return null
    if (end <= start) return null

    const msPerDay = 1000 * 60 * 60 * 24
    const days = Math.ceil((end - start) / msPerDay)
    const pricePerDay = Number(equipment?.price_per_day || 0)
    const totalAmount = days * pricePerDay
    const advanceAmount = Number((totalAmount * 0.2).toFixed(2))

    return {
      days,
      pricePerDay,
      totalAmount,
      advanceAmount,
    }
  }, [startDate, endDate, equipment])

  if (!isOpen || !equipment) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (!startDate || !endDate) {
      setError('Please select both rental start and end dates.')
      return
    }

    if (!rentalCalculation || rentalCalculation.days <= 0) {
      setError('End date must be after the rental start date.')
      return
    }

    try {
      setIsSubmitting(true)
      const res = await bookingService.createBooking({
        equipment_id: equipment.id,
        start_date: startDate,
        end_date: endDate,
      })

      if (res.success && res.data) {
        toast.success('Booking request placed successfully!')
        setBookingSuccessData(res.data)
        if (onSuccess) {
          onSuccess(res.data)
        }
      } else {
        setError(res.message || 'Failed to submit booking request.')
        toast.error(res.message || 'Failed to submit booking request.')
      }
    } catch (err) {
      const msg = err.message || 'Unable to place booking request. Please check equipment availability.'
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleModalClose = () => {
    setError(null)
    setBookingSuccessData(null)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-150 my-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <Calendar className="w-5 h-5 text-emerald-700" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Request Equipment Rental</h3>
              <p className="text-xs text-slate-500">Review schedule and daily rental rates</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleModalClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success View */}
        {bookingSuccessData ? (
          <div className="space-y-4 py-2 text-center">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-slate-900">Booking Request Submitted!</h4>
              <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto">
                Your request has been dispatched to <strong>{equipment.owner_name || 'the equipment owner'}</strong>. You will be notified once the owner confirms.
              </p>
            </div>

            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-left space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Booking Reference:</span>
                <span className="font-mono font-bold text-slate-900">
                  #BK-{String(bookingSuccessData.bookingId || bookingSuccessData.id).padStart(5, '0')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Total Rental Days:</span>
                <span className="font-semibold text-slate-900">{bookingSuccessData.rentalDays || rentalCalculation?.days} Days</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Total Estimated Price:</span>
                <span className="font-bold text-slate-900">₹{bookingSuccessData.totalAmount || rentalCalculation?.totalAmount}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-emerald-200/60 font-semibold text-emerald-900">
                <span>Required 20% Advance:</span>
                <span>₹{bookingSuccessData.advanceAmount || rentalCalculation?.advanceAmount}</span>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={handleModalClose}
                className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
              >
                Close & View My Bookings
              </button>
            </div>
          </div>
        ) : (
          /* Form View */
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Equipment Quick Summary */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                  <Tractor className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 line-clamp-1">{equipment.name}</h4>
                  <span className="text-xs text-slate-500">
                    {equipment.category_name || equipment.equipment_type} • ₹
                    {Number(equipment.price_per_day).toLocaleString('en-IN')}/day
                  </span>
                </div>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Date Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Start Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  min={todayStr}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  End Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  min={startDate || todayStr}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Calculation Card */}
            {rentalCalculation && (
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-2 text-xs">
                <div className="flex justify-between text-slate-700">
                  <span>Rental Duration:</span>
                  <span className="font-bold text-slate-900">{rentalCalculation.days} Day(s)</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Daily Rate:</span>
                  <span className="font-semibold text-slate-900">
                    ₹{rentalCalculation.pricePerDay.toLocaleString('en-IN')} / day
                  </span>
                </div>
                <div className="flex justify-between text-slate-700 pt-1 border-t border-emerald-100">
                  <span>Total Rental Price:</span>
                  <span className="font-bold text-slate-900 text-sm">
                    ₹{rentalCalculation.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-950 font-bold bg-emerald-100/80 p-2 rounded-xl">
                  <span className="flex items-center">
                    <ShieldCheck className="w-3.5 h-3.5 mr-1 text-emerald-700" />
                    20% Advance Payable Upon Confirmation:
                  </span>
                  <span>₹{rentalCalculation.advanceAmount.toLocaleString('en-IN')}</span>
                </div>
              </div>
            )}

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-500 flex items-start space-x-2">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span>
                Owner has 4 hours to review and accept your booking request. Advance payment will only be requested after owner acceptance.
              </span>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex items-center justify-end space-x-2">
              <button
                type="button"
                onClick={handleModalClose}
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting || !rentalCalculation}
                className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center space-x-1.5 disabled:bg-slate-300 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Submitting Request...</span>
                  </>
                ) : (
                  <span>Send Rental Request</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
