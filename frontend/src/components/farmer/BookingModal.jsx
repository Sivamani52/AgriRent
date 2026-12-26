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
import useLanguage from '../../hooks/useLanguage'
import bookingService from '../../services/bookingService'
import BookingProgressSteps from './BookingProgressSteps'

export default function BookingModal({ equipment, isOpen, onClose, onSuccess }) {
  const { language, t } = useLanguage()

  const todayStr = useMemo(() => {
    const d = new Date()
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }, [])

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
    const remainingAmount = Number((totalAmount - advanceAmount).toFixed(2))

    return {
      days,
      pricePerDay,
      totalAmount,
      advanceAmount,
      remainingAmount,
    }
  }, [startDate, endDate, equipment])

  if (!isOpen || !equipment) return null

  const activeStep = bookingSuccessData ? 5 : rentalCalculation ? 4 : 2

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (!startDate || !endDate) {
      setError(
        language === 'te'
          ? 'దయచేసి ప్రారంభ మరియు ముగింపు తేదీలను ఎంచుకోండి.'
          : 'Please pick both start and end dates.'
      )
      return
    }

    if (!rentalCalculation || rentalCalculation.days <= 0) {
      setError(
        language === 'te'
          ? 'ముగింపు తేదీ ప్రారంభ తేదీ తర్వాత ఉండాలి.'
          : 'End date must be after the start date.'
      )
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
        toast.success(t('booking.modal.sentTitle'))
        setBookingSuccessData(res.data)
        if (onSuccess) {
          onSuccess(res.data)
        }
      } else {
        const msg = res.message || t('common.retry')
        setError(msg)
        toast.error(msg)
      }
    } catch (err) {
      const msg = err.message || t('common.retry')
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
      <div className="bg-white rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 relative my-8 text-left space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                {t('farmer.search.bookNow')}
              </h3>
              <p className="text-xs text-slate-500">{equipment.name}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleModalClose}
            aria-label={t('common.close')}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <BookingProgressSteps currentStep={activeStep} compact />

        {bookingSuccessData ? (
          <div className="space-y-4 py-3 text-center">
            <div className="w-16 h-16 bg-emerald-100 text-[#166534] rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <h4 className="text-xl font-black text-slate-900">{t('booking.modal.sentTitle')}</h4>
              <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">{t('booking.modal.sentDesc')}</p>
            </div>

            <div className="p-4 bg-[#f0fdf4] rounded-2xl border border-green-200 text-left space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">{language === 'te' ? 'మొత్తం రోజులు' : 'Total Days'}:</span>
                <span className="font-bold text-slate-900">{bookingSuccessData.rentalDays || rentalCalculation?.days}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t('booking.modal.totalPrice')}:</span>
                <span className="font-bold text-slate-900">₹{Number(bookingSuccessData.totalAmount || rentalCalculation?.totalAmount).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-green-200 font-bold text-[#166534]">
                <span>{t('booking.modal.advance20')}:</span>
                <span>₹{Number(bookingSuccessData.advanceAmount || rentalCalculation?.advanceAmount).toLocaleString('en-IN')}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleModalClose}
              className="w-full py-3.5 bg-[#166534] hover:bg-[#14532d] text-white rounded-2xl text-sm font-extrabold transition-all min-h-[48px] cursor-pointer"
            >
              {t('common.close')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center space-x-3">
              <div className="w-11 h-11 rounded-xl bg-[#166534] text-white flex items-center justify-center shrink-0">
                <Tractor className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900">{equipment.name}</h4>
                <span className="text-xs sm:text-sm font-semibold text-[#166534]">
                  ₹{Number(equipment.price_per_day).toLocaleString('en-IN')} / {t('common.perDay')}
                </span>
              </div>
            </div>

            {error && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-sm text-red-800 flex items-start space-x-2">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5">
                  {t('booking.modal.startDate')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  min={todayStr}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full px-3.5 py-3 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#166534] focus:border-[#166534] min-h-[46px]"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5">
                  {t('booking.modal.endDate')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  min={startDate || todayStr}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full px-3.5 py-3 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#166534] focus:border-[#166534] min-h-[46px]"
                />
              </div>
            </div>

            {rentalCalculation && (
              <div className="p-4 bg-[#f0fdf4] border border-green-200 rounded-2xl space-y-2.5 text-sm">
                <div className="flex justify-between text-slate-700">
                  <span>{language === 'te' ? 'అద్దె రోజులు' : 'Rental Days'}:</span>
                  <span className="font-bold text-slate-900">{rentalCalculation.days}</span>
                </div>
                <div className="flex justify-between text-slate-900 pt-2 border-t border-green-200">
                  <span className="font-bold">{t('booking.modal.totalPrice')}:</span>
                  <span className="font-black text-lg">
                    ₹{rentalCalculation.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-[#14532d] font-bold bg-green-100/80 p-3 rounded-xl">
                  <span className="flex items-center gap-1.5 text-xs sm:text-sm">
                    <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0" />
                    <span>{t('booking.modal.advance20')}:</span>
                  </span>
                  <span className="shrink-0 ml-2">₹{rentalCalculation.advanceAmount.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>{t('booking.modal.remaining80')}:</span>
                  <span className="font-semibold">₹{rentalCalculation.remainingAmount.toLocaleString('en-IN')}</span>
                </div>
              </div>
            )}

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-start space-x-2">
              <Clock className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
              <span>
                {language === 'te'
                  ? 'యజమాని ఆమోదించిన తర్వాత మాత్రమే మీరు 20% అడ్వాన్స్ చెల్లించాల్సి ఉంటుంది.'
                  : 'You pay the 20% advance only after the equipment owner accepts your booking.'}
              </span>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleModalClose}
                disabled={isSubmitting}
                className="px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors min-h-[46px] cursor-pointer"
              >
                {t('common.cancel')}
              </button>

              <button
                type="submit"
                disabled={isSubmitting || !rentalCalculation}
                className="px-6 py-3 bg-[#166534] hover:bg-[#14532d] text-white rounded-xl text-sm font-extrabold transition-all shadow-xs flex items-center space-x-2 disabled:bg-slate-300 disabled:cursor-not-allowed min-h-[46px] cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>{t('common.loading')}</span>
                  </>
                ) : (
                  <span>{t('booking.modal.sendBtn')}</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
