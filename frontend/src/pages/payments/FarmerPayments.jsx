import { useState, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  CreditCard,
  Smartphone,
  Landmark,
  IndianRupee,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search,
  RotateCcw,
  Phone,
  User,
  Info,
  ArrowRight,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import useLanguage from '../../hooks/useLanguage'
import SpeakButton from '../../components/common/SpeakButton'
import { getFriendlyBookingStatus } from '../../i18n/statusLabels'
import paymentService from '../../services/paymentService'
import bookingService from '../../services/bookingService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import PaymentStatsCards from '../../components/payments/PaymentStatsCards'
import { PaymentStatusBadge, RefundStatusBadge } from '../../components/payments/PaymentStatusBadge'

const HISTORY_STATUS_FILTERS = [
  { key: 'ALL', label: 'All Payments' },
  { key: 'PAYMENT_PENDING', label: 'Pending' },
  { key: 'PAYMENT_VERIFIED', label: 'Verified' },
  { key: 'PAYMENT_REJECTED', label: 'Rejected' },
]

export default function FarmerPayments() {
  const { user } = useAuth()
  const { language, t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialBookingId = searchParams.get('booking_id') || ''

  const farmerId = user?.farmer_id || user?.farmerId

  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  const [payments, setPayments] = useState([])
  const [refunds, setRefunds] = useState([])
  const [bookings, setBookings] = useState([])

  // Advance Payment Submission State
  const [selectedBookingId, setSelectedBookingId] = useState(initialBookingId)
  const [paymentMethod, setPaymentMethod] = useState('UPI')
  const [transactionId, setTransactionId] = useState('')
  const [transactionDate, setTransactionDate] = useState(() => new Date().toISOString().split('T')[0])
  const [paymentNotes, setPaymentNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // History Filters
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    let isMounted = true

    Promise.all([
      paymentService.getFarmerPayments({ limit: 100 }).catch(() => ({ data: [] })),
      paymentService.getRefunds({ limit: 100 }).catch(() => ({ data: [] })),
      farmerId
        ? bookingService.getFarmerBookings(farmerId).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
    ])
      .then(([payRes, refRes, bookRes]) => {
        if (!isMounted) return
        const payList = Array.isArray(payRes?.data) ? payRes.data : []
        const refList = Array.isArray(refRes?.data) ? refRes.data : []
        const bookList = Array.isArray(bookRes?.data) ? bookRes.data : []

        setPayments(payList)
        setRefunds(refList)
        setBookings(bookList)

        // Preselect first payable accepted booking if none chosen
        setSelectedBookingId((prev) => {
          if (prev) return prev
          const payable = bookList.find((b) => {
            if (b.status !== 'ACCEPTED') return false
            const bId = b.booking_id || b.id
            const hasActivePay = payList.some(
              (p) =>
                Number(p.booking_id) === Number(bId) &&
                ['PAYMENT_PENDING', 'PAYMENT_VERIFIED'].includes(p.payment_status)
            )
            return !hasActivePay
          })
          return payable ? String(payable.booking_id || payable.id) : ''
        })
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load farmer payments:', err)
        setError(err?.message || 'Unable to load payment records.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [farmerId, refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  // Accepted bookings awaiting advance payment submission
  const payableBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (b.status !== 'ACCEPTED') return false
      const bId = b.booking_id || b.id
      const hasSubmitted = payments.some(
        (p) =>
          Number(p.booking_id) === Number(bId) &&
          ['PAYMENT_PENDING', 'PAYMENT_VERIFIED'].includes(p.payment_status)
      )
      return !hasSubmitted
    })
  }, [bookings, payments])

  // Selected booking object (from payable list or all bookings if requested via query param)
  const activeBooking = useMemo(() => {
    if (!selectedBookingId) return null
    return (
      payableBookings.find((b) => String(b.booking_id || b.id) === String(selectedBookingId)) ||
      bookings.find((b) => String(b.booking_id || b.id) === String(selectedBookingId)) ||
      null
    )
  }, [payableBookings, bookings, selectedBookingId])

  const activeBookingPayments = useMemo(() => {
    if (!activeBooking) return []
    const id = activeBooking.booking_id || activeBooking.id
    return payments.filter((p) => Number(p.booking_id) === Number(id))
  }, [activeBooking, payments])

  const hasActivePaymentForSelected = activeBookingPayments.some((p) =>
    ['PAYMENT_PENDING', 'PAYMENT_VERIFIED'].includes(p.payment_status)
  )

  // Compute exact 20% advance metrics from actual booking
  const paymentCalc = useMemo(() => {
    if (!activeBooking) {
      return { total: 0, advance: 0, remaining: 0, pct: 20 }
    }
    const total = Number(activeBooking.total_amount || 0)
    const advance = Number(
      activeBooking.advance_amount !== undefined && activeBooking.advance_amount !== null
        ? activeBooking.advance_amount
        : (total * 0.2).toFixed(2)
    )
    const remaining = Math.max(0, Number((total - advance).toFixed(2)))
    const pct = total > 0 ? Math.round((advance / total) * 100) : 20
    return { total, advance, remaining, pct }
  }, [activeBooking])

  const handleSubmitPayment = async (e) => {
    e.preventDefault()
    if (!activeBooking) return

    if (!transactionId.trim() || transactionId.trim().length < 4) {
      toast.error('Please enter a valid UPI / Bank Transaction Reference ID (at least 4 characters).')
      return
    }

    try {
      setIsSubmitting(true)
      const bId = activeBooking.booking_id || activeBooking.id
      const res = await paymentService.submitPayment({
        booking_id: bId,
        transaction_id: transactionId.trim(),
        payment_method: paymentMethod,
      })

      if (res?.success) {
        toast.success(
          res.message ||
            'Payment transaction submitted! Status is now PENDING until the equipment owner verifies it.'
        )
        setTransactionId('')
        setPaymentNotes('')
        if (searchParams.has('booking_id')) {
          searchParams.delete('booking_id')
          setSearchParams(searchParams)
        }
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Payment submission failed.')
      }
    } catch (err) {
      console.error('Submit payment error:', err)
      toast.error(err?.message || 'Unable to submit payment details.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Filter payment history
  const filteredHistory = useMemo(() => {
    return payments.filter((p) => {
      if (statusFilter !== 'ALL' && p.payment_status !== statusFilter) return false
      if (startDate) {
        const subDate = p.submitted_at ? new Date(p.submitted_at).toISOString().split('T')[0] : ''
        if (subDate && subDate < startDate) return false
      }
      if (endDate) {
        const subDate = p.submitted_at ? new Date(p.submitted_at).toISOString().split('T')[0] : ''
        if (subDate && subDate > endDate) return false
      }
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase()
        const matches =
          p.transaction_id?.toLowerCase().includes(term) ||
          p.equipment_name?.toLowerCase().includes(term) ||
          p.owner_name?.toLowerCase().includes(term) ||
          String(p.booking_id).includes(term) ||
          String(p.payment_id).includes(term)
        if (!matches) return false
      }
      return true
    })
  }, [payments, statusFilter, startDate, endDate, searchTerm])

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-8">
        <LoadingSpinner size="lg" label="Loading your payments and accepted bookings..." />
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6 rounded-3xl bg-red-50 border border-red-200 text-red-900 max-w-xl mx-auto my-12 text-center space-y-3">
        <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
        <p className="text-sm font-bold">{error}</p>
        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6 sm:space-y-8 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              {language === 'te' ? 'నా చెల్లింపులు & 20% అడ్వాన్స్' : 'Payments & 20% Advance Desk'}
            </h1>
            <SpeakButton
              text={
                language === 'te'
                  ? 'యజమాని మీ బుకింగ్‌ను ఆమోదించిన తర్వాత మాత్రమే 20 శాతం అడ్వాన్స్ చెల్లించి ట్రాన్సాక్షన్ ఐడిని నమోదు చేయండి.'
                  : 'Pay the 20 percent advance only after the owner accepts your booking, then submit your transaction ID here.'
              }
              size="sm"
            />
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            {language === 'te'
              ? 'యజమాని ఆమోదించిన బుకింగ్‌లకు 20% అడ్వాన్స్ చెల్లించి ట్రాన్సాక్షన్ నంబర్ సమర్పించండి.'
              : 'Submit 20% advance payment references for owner-accepted bookings and track payment verification status.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/farmer/refunds"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs font-bold hover:bg-green-100"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Refund Tracking ({refunds.length})</span>
          </Link>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Payment Summary Dashboard */}
      <PaymentStatsCards payments={payments} refunds={refunds} />

      {/* Section 1: Accepted Bookings Ready for 20% Advance Payment */}
      <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e2e8f0] pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#1e293b] flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-[#166534]" />
              <span>{language === 'te' ? '20% బుకింగ్ అడ్వాన్స్ చెల్లించండి' : 'Pay 20% Booking Advance'}</span>
            </h2>
            <p className="text-xs text-[#64748b] mt-0.5">
              {language === 'te'
                ? 'కింద ఉన్న బుకింగ్‌ను ఎంచుకుని యజమానికి 20% అడ్వాన్స్ పంపి ట్రాన్సాక్షన్ నంబర్ రాయండి.'
                : 'Select an accepted booking below, transfer the 20% advance to the equipment owner, and submit your transaction reference.'}
            </p>
          </div>

          {payableBookings.length > 0 && (
            <select
              value={selectedBookingId}
              onChange={(e) => setSelectedBookingId(e.target.value)}
              className="p-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] font-bold text-[#1e293b] focus:ring-2 focus:ring-[#166534] focus:outline-none"
            >
              <option value="">-- Choose Accepted Booking --</option>
              {payableBookings.map((b) => {
                const id = b.booking_id || b.id
                return (
                  <option key={id} value={id}>
                    #BK-{id} &bull; {b.equipment_name} (Adv: ₹{Number(b.advance_amount || 0).toLocaleString('en-IN')})
                  </option>
                )
              })}
            </select>
          )}
        </div>

        {!activeBooking ? (
          <div className="p-8 text-center rounded-2xl bg-[#f8fafc] border border-dashed border-[#cbd5e1] space-y-2">
            <CheckCircle2 className="w-10 h-10 text-[#22c55e] mx-auto" />
            <p className="text-sm font-bold text-[#1e293b]">
              No accepted bookings pending advance submission
            </p>
            <p className="text-xs text-[#64748b] max-w-md mx-auto">
              Once an equipment owner accepts your booking request, it will appear here so you can submit the 20% advance payment.
            </p>
            <Link
              to="/farmer/bookings"
              className="inline-flex items-center gap-1.5 mt-2 px-4 py-2 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d]"
            >
              <span>View My Bookings</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Booking Cost Breakdown & Method Details (6 cols) */}
            <div className="lg:col-span-6 space-y-4">
              {/* Cost Summary */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#f0fdf4] border border-green-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#166534]">
                    Booking #BK-{activeBooking.booking_id || activeBooking.id}
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white text-[#166534] border border-green-200">
                    {getFriendlyBookingStatus(activeBooking.status, language).label}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#1e293b]">
                  {activeBooking.equipment_name}
                </h3>

                {/* Permitted Owner Contact Info */}
                <div className="flex flex-wrap items-center gap-4 text-xs text-emerald-900 pt-1">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <User className="w-3.5 h-3.5 text-[#166534]" />
                    <span>Owner: {activeBooking.owner_name || 'Verified Owner'}</span>
                  </span>
                  {activeBooking.owner_phone && (
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Phone className="w-3.5 h-3.5 text-[#166534]" />
                      <span>+91 {activeBooking.owner_phone}</span>
                    </span>
                  )}
                </div>

                {/* Financial Calculation */}
                <div className="p-3.5 rounded-xl bg-white border border-green-100 space-y-2 text-xs">
                  <div className="flex justify-between text-[#64748b]">
                    <span>{t('booking.modal.totalPrice')}:</span>
                    <span className="font-bold text-[#1e293b]">
                      ₹{paymentCalc.total.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#64748b]">
                    <span>{language === 'te' ? 'అడ్వాన్స్ శాతం' : 'Advance Percentage'}:</span>
                    <span className="font-bold text-[#1e293b]">{paymentCalc.pct}%</span>
                  </div>
                  <div className="flex justify-between text-[#166534] font-black text-sm pt-1.5 border-t border-slate-100">
                    <span>{language === 'te' ? 'ఇప్పుడు చెల్లించాల్సిన 20% అడ్వాన్స్' : 'Advance Amount Due Now'}:</span>
                    <span>₹{paymentCalc.advance.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-[#64748b] pt-0.5">
                    <span>{t('booking.modal.remaining80')}:</span>
                    <span className="font-semibold text-[#1e293b]">
                      ₹{paymentCalc.remaining.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Payment Deadline Notice */}
                <div className="flex items-center gap-2 text-[11px] text-amber-900 bg-amber-50 border border-amber-200 p-2.5 rounded-xl">
                  <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    {activeBooking.payment_deadline
                      ? `Payment Deadline: ${new Date(activeBooking.payment_deadline).toLocaleString()}`
                      : 'Advance payment must be submitted within the 6-hour payment window after owner acceptance.'}
                  </span>
                </div>
              </div>

              {/* Payment Method Details (Strict Backend Honesty — No Fake UPI/Bank Data) */}
              <div className="p-4 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] space-y-3 text-xs">
                <p className="font-bold text-[#1e293b]">Choose External Transfer Method</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('UPI')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      paymentMethod === 'UPI'
                        ? 'bg-[#166534] text-white border-[#166534]'
                        : 'bg-white text-[#64748b] border-[#e2e8f0] hover:bg-slate-100'
                    }`}
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>UPI Transfer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('BANK_TRANSFER')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      paymentMethod === 'BANK_TRANSFER'
                        ? 'bg-[#166534] text-white border-[#166534]'
                        : 'bg-white text-[#64748b] border-[#e2e8f0] hover:bg-slate-100'
                    }`}
                  >
                    <Landmark className="w-4 h-4" />
                    <span>Bank Transfer</span>
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-white border border-[#e2e8f0] space-y-2.5 text-xs">
                  {paymentMethod === 'UPI' ? (
                    activeBooking.owner_upi_id ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#f0fdf4] border border-green-200">
                          <div className="min-w-0">
                            <span className="block text-[10px] font-bold uppercase text-[#166534]">
                              Owner Verified UPI ID
                            </span>
                            <span className="font-mono font-bold text-sm text-[#1e293b] break-all">
                              {activeBooking.owner_upi_id}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(activeBooking.owner_upi_id)
                              toast.success('UPI ID copied to clipboard')
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#166534] text-white text-[11px] font-bold hover:bg-[#14532d] shrink-0 cursor-pointer"
                          >
                            Copy UPI ID
                          </button>
                        </div>
                        {activeBooking.owner_account_holder_name && (
                          <p className="text-[11px] text-[#64748b]">
                            Payee Name: <strong className="text-[#1e293b]">{activeBooking.owner_account_holder_name}</strong>
                          </p>
                        )}
                        <p className="text-[11px] text-[#64748b]">
                          Pay exact 20% advance (<strong>₹{paymentCalc.advance.toLocaleString('en-IN')}</strong>) via any UPI app and submit your 12-digit UTR / Transaction ID on the right.
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 text-amber-900 font-medium text-[11px]">
                        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          Owner has not added a UPI ID to their profile yet. Contact the owner directly using the phone number above, pay ₹{paymentCalc.advance.toLocaleString('en-IN')}, and submit your UPI Reference / UTR ID on the right.
                        </span>
                      </div>
                    )
                  ) : activeBooking.owner_bank_account_number ? (
                    <div className="space-y-2 text-[11px]">
                      <div className="p-3 rounded-xl bg-[#f0fdf4] border border-green-200 space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-[#64748b]">Account Holder:</span>
                          <strong className="text-[#1e293b]">{activeBooking.owner_account_holder_name || activeBooking.owner_name}</strong>
                        </div>
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-[#64748b]">Account Number:</span>
                          <span className="flex items-center gap-2">
                            <strong className="font-mono text-[#1e293b]">{activeBooking.owner_bank_account_number}</strong>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(activeBooking.owner_bank_account_number)
                                toast.success('Account number copied')
                              }}
                              className="px-2 py-0.5 rounded bg-[#166534] text-white text-[10px] font-bold hover:bg-[#14532d] cursor-pointer"
                            >
                              Copy
                            </button>
                          </span>
                        </div>
                        {activeBooking.owner_ifsc_code && (
                          <div className="flex justify-between">
                            <span className="text-[#64748b]">IFSC Code:</span>
                            <strong className="font-mono text-[#1e293b]">{activeBooking.owner_ifsc_code}</strong>
                          </div>
                        )}
                        {activeBooking.owner_bank_name && (
                          <div className="flex justify-between">
                            <span className="text-[#64748b]">Bank Name:</span>
                            <strong className="text-[#1e293b]">{activeBooking.owner_bank_name}</strong>
                          </div>
                        )}
                      </div>
                      <p className="text-[#64748b]">
                        Transfer ₹{paymentCalc.advance.toLocaleString('en-IN')} via NEFT/IMPS and submit the transaction reference on the right.
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 text-amber-900 font-medium text-[11px]">
                      <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        Owner has not added bank account details to their profile yet. Contact the owner directly using the phone number above, transfer ₹{paymentCalc.advance.toLocaleString('en-IN')} via NEFT/IMPS, and enter the transaction reference on the right.
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Transaction Submission Form (6 cols) */}
            <div className="lg:col-span-6">
              {hasActivePaymentForSelected ? (
                <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 space-y-3 text-xs h-full flex flex-col justify-center">
                  <div className="flex items-center gap-2 font-bold text-amber-900 text-sm">
                    <Clock className="w-5 h-5 text-amber-700" />
                    <span>Payment Already Submitted for Booking #BK-{activeBooking.booking_id || activeBooking.id}</span>
                  </div>
                  {activeBookingPayments.map((p) => (
                    <div
                      key={p.payment_id}
                      className="p-3.5 rounded-xl bg-white border border-amber-200 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#1e293b]">
                          Txn: <span className="font-mono">{p.transaction_id}</span>
                        </span>
                        <PaymentStatusBadge status={p.payment_status} />
                      </div>
                      <p className="text-[#64748b]">
                        Method: {p.payment_method} &bull; Amount: ₹
                        {Number(p.amount).toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] text-amber-800">
                        {p.payment_status === 'PAYMENT_PENDING'
                          ? 'Your transaction ID is awaiting verification by the equipment owner (2-hour standard verification window).'
                          : 'Your advance payment has been verified and the booking is CONFIRMED!'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : activeBooking.status !== 'ACCEPTED' ? (
                <div className="p-6 rounded-2xl bg-slate-50 border border-[#e2e8f0] text-center space-y-2 text-xs">
                  <AlertCircle className="w-8 h-8 text-[#64748b] mx-auto" />
                  <p className="font-bold text-[#1e293b]">
                    Booking #BK-{activeBooking.booking_id || activeBooking.id} is {activeBooking.status}
                  </p>
                  <p className="text-[#64748b]">
                    Advance payments can only be submitted when a booking is in ACCEPTED status.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmitPayment}
                  className="p-5 rounded-2xl border border-[#e2e8f0] bg-white space-y-4 text-xs"
                >
                  <h3 className="text-sm font-bold text-[#1e293b]">
                    Submit External Payment Transaction Details
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block font-bold text-[#1e293b]">Booking ID</label>
                      <input
                        type="text"
                        readOnly
                        value={`#BK-${activeBooking.booking_id || activeBooking.id}`}
                        className="w-full p-2.5 rounded-xl border border-[#e2e8f0] bg-slate-50 font-mono font-bold text-[#64748b]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block font-bold text-[#1e293b]">Advance Amount (₹)</label>
                      <input
                        type="text"
                        readOnly
                        value={`₹${paymentCalc.advance.toLocaleString('en-IN')}`}
                        className="w-full p-2.5 rounded-xl border border-[#e2e8f0] bg-slate-50 font-bold text-[#166534]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block font-bold text-[#1e293b]">Payment Method *</label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] font-semibold focus:ring-2 focus:ring-[#166534] focus:outline-none"
                      >
                        <option value="UPI">UPI</option>
                        <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block font-bold text-[#1e293b]">Transaction Date *</label>
                      <input
                        type="date"
                        value={transactionDate}
                        onChange={(e) => setTransactionDate(e.target.value)}
                        max={new Date().toISOString().split('T')[0]}
                        className="w-full p-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-[#1e293b]">
                      Unique Transaction / UTR ID *
                    </label>
                    <input
                      type="text"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder="e.g. UPI412345678901 or NEFT20261211..."
                      className="w-full p-2.5 rounded-xl border border-[#e2e8f0] font-mono focus:ring-2 focus:ring-[#166534] focus:outline-none"
                      required
                    />
                    <p className="text-[11px] text-[#64748b]">
                      Enter the exact reference ID from your UPI app or bank transfer receipt.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-[#1e293b]">
                      Payment Reference Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={paymentNotes}
                      onChange={(e) => setPaymentNotes(e.target.value)}
                      placeholder="e.g. Paid via PhonePe / SBI Transfer"
                      className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                    <strong>Verification Notice:</strong> Submitting your Transaction ID does not confirm the booking immediately. Status will remain{' '}
                    <strong>PAYMENT_PENDING</strong> until the owner verifies receipt.
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || !transactionId.trim()}
                    className="w-full py-3 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white font-bold text-xs shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isSubmitting ? 'Submitting Payment Reference...' : 'Submit Payment Details'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Farmer Payment History */}
      <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base sm:text-lg font-black text-[#1e293b] flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#166534]" />
            <span>Payment History ({filteredHistory.length})</span>
          </h2>
        </div>

        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#e2e8f0] scrollbar-none">
          {HISTORY_STATUS_FILTERS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                statusFilter === t.key
                  ? 'bg-[#166534] text-white'
                  : 'bg-white text-[#64748b] border border-[#e2e8f0] hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Txn ID, equipment, booking..."
              className="w-full pl-9 pr-8 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            title="From date"
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            title="To date"
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none"
          />
        </div>

        {/* History Table */}
        {filteredHistory.length === 0 ? (
          <div className="p-10 text-center rounded-2xl bg-[#f8fafc] border border-dashed border-[#cbd5e1] text-[#64748b] space-y-1">
            <CreditCard className="w-9 h-9 text-[#94a3b8] mx-auto mb-1" />
            <p className="text-sm font-bold text-[#1e293b]">No payment transactions found</p>
            <p className="text-xs">Your submitted advance payments will appear here.</p>
          </div>
        ) : (
          <>
            {/* Mobile Friendly Cards */}
            <div className="md:hidden space-y-3">
              {filteredHistory.map((p) => (
                <div
                  key={`m-${p.payment_id}`}
                  className="p-4 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1e293b]">
                      #{p.payment_id} &bull; Booking #BK-{p.booking_id}
                    </span>
                    <PaymentStatusBadge status={p.payment_status} />
                  </div>
                  <p className="font-semibold text-[#1e293b]">{p.equipment_name}</p>
                  <p className="text-[#64748b]">Owner: {p.owner_name}</p>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                    <span className="font-mono text-[11px] text-[#64748b] truncate max-w-[160px]">
                      {p.payment_method}: {p.transaction_id}
                    </span>
                    <span className="font-extrabold text-[#166534]">
                      ₹{Number(p.amount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  {p.refund_status && p.refund_status !== 'NOT_REQUIRED' && (
                    <Link to="/farmer/refunds" className="inline-block pt-1">
                      <RefundStatusBadge status={p.refund_status} />
                    </Link>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                    <th className="py-3 px-4">Payment & Booking</th>
                    <th className="py-3 px-4">Equipment & Owner</th>
                    <th className="py-3 px-4">Method & Txn ID</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Submitted Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Refund</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0]">
                  {filteredHistory.map((p) => (
                    <tr key={p.payment_id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#1e293b]">Payment #{p.payment_id}</p>
                        <p className="text-[11px] text-[#64748b]">Booking #BK-{p.booking_id}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#1e293b]">{p.equipment_name}</p>
                        <p className="text-[11px] text-[#64748b]">Owner: {p.owner_name}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-[#1e293b] block">{p.payment_method}</span>
                        <span className="font-mono text-[11px] text-[#64748b]">
                          {p.transaction_id}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-[#166534] whitespace-nowrap">
                        ₹{Number(p.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-[#64748b] whitespace-nowrap">
                        {p.submitted_at ? new Date(p.submitted_at).toLocaleString() : 'N/A'}
                      </td>
                      <td className="py-3 px-4 space-y-1">
                        <PaymentStatusBadge status={p.payment_status} />
                        {p.rejection_reason && (
                          <p className="text-[10px] text-red-700 max-w-[180px]">
                            Reason: {p.rejection_reason}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {p.refund_status && p.refund_status !== 'NOT_REQUIRED' ? (
                          <Link to="/farmer/refunds" className="inline-block">
                            <RefundStatusBadge status={p.refund_status} />
                          </Link>
                        ) : (
                          <span className="text-[#94a3b8]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
