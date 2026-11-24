import { useState } from 'react'
import { X, CheckCircle2, XCircle, AlertTriangle, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import bookingService from '../../services/bookingService'

export default function BookingActionModal({
  booking,
  actionType, // 'ACCEPT' | 'REJECT'
  isOpen,
  onClose,
  onSuccess,
}) {
  const [reason, setReason] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)

  if (!isOpen || !booking) return null

  const isAccept = actionType === 'ACCEPT'
  const bookingId = booking.booking_id || booking.id

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (!isAccept && (!reason || !reason.trim())) {
      setError('Please provide a reason for rejecting this booking request.')
      return
    }

    try {
      setIsSubmitting(true)
      let res
      if (isAccept) {
        res = await bookingService.acceptBooking(bookingId)
      } else {
        res = await bookingService.rejectBooking(bookingId, reason.trim())
      }

      if (res?.success) {
        toast.success(
          isAccept
            ? `Booking #BK-${bookingId} accepted successfully`
            : `Booking #BK-${bookingId} rejected`
        )
        onSuccess(bookingId, isAccept ? 'ACCEPTED' : 'REJECTED')
        onClose()
      } else {
        const msg = res?.message || `Failed to ${isAccept ? 'accept' : 'reject'} booking`
        setError(msg)
        toast.error(msg)
      }
    } catch (err) {
      console.error('Booking action error:', err)
      const msg =
        err.response?.data?.message || err.message || `Failed to ${isAccept ? 'accept' : 'reject'} booking`
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative my-8 animate-in fade-in zoom-in-95 duration-150 text-left">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
          <div className="flex items-center space-x-2">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                isAccept ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'
              }`}
            >
              {isAccept ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isAccept ? 'Accept Booking Request' : 'Reject Booking Request'}
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                #BK-{String(bookingId).padStart(5, '0')}
              </p>
            </div>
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

        {/* Content Info */}
        <div className="space-y-4">
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-1">
            <div className="flex justify-between text-slate-600">
              <span>Machinery:</span>
              <span className="font-bold text-slate-900">{booking.equipment_name}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Farmer Name:</span>
              <span className="font-semibold text-slate-800">{booking.farmer_name || 'Farmer'}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Rental Total:</span>
              <span className="font-bold text-slate-900">
                ₹{Number(booking.total_amount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>20% Advance:</span>
              <span className="font-bold text-emerald-800">
                ₹{Number(booking.advance_amount || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {isAccept ? (
            <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-2xl text-xs text-blue-900 space-y-1.5">
              <div className="flex items-center space-x-1.5 font-bold">
                <AlertTriangle className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Next Stage: Advance Payment Window</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                By accepting this booking, you reserve the equipment for the farmer. The farmer will be notified to submit their 20% advance payment within the 6-hour window.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <label htmlFor="reject-reason" className="block text-xs font-bold text-slate-800">
                Reason for Rejection <span className="text-red-500">*</span>
              </label>
              <textarea
                id="reject-reason"
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain why you cannot fulfill this booking (e.g. machinery undergoing maintenance, schedule conflict)..."
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-red-500/20 focus:border-red-500 transition-colors"
              />
              <p className="text-[10px] text-slate-500">
                This reason will be emailed to the farmer and logged on their booking dashboard.
              </p>
            </div>
          )}

          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmit}
              className={`px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center space-x-1.5 shadow-xs transition-colors ${
                isAccept
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : isAccept ? (
                <span>Confirm Acceptance</span>
              ) : (
                <span>Confirm Rejection</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
