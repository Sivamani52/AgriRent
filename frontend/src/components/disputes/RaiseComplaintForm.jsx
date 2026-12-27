import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, ClipboardCheck, Send, Scale, Upload } from 'lucide-react'
import toast from 'react-hot-toast'
import useLanguage from '../../hooks/useLanguage'
import disputeService from '../../services/disputeService'
import Button from '../common/Button'

const PROBLEM_OPTIONS = [
  { value: 'EQUIPMENT_DAMAGED', en: 'Equipment was damaged', te: 'యంత్రం దెబ్బతిన్నది' },
  { value: 'EQUIPMENT_NOT_WORKING', en: 'Equipment was not working', te: 'యంత్రం పనిచేయడం లేదు' },
  { value: 'EQUIPMENT_NOT_DELIVERED', en: 'Equipment was not delivered', te: 'యంత్రం అందలేదు / ఇవ్వలేదు' },
  { value: 'PAYMENT_PROBLEM', en: 'Payment problem', te: 'చెల్లింపు సమస్య' },
  { value: 'PICKUP_RETURN_PROBLEM', en: 'Pickup or return problem', te: 'తీసుకోవడం లేదా వాపసు సమస్య' },
  { value: 'OTHER', en: 'Other', te: 'ఇతర సమస్య' },
]

/**
 * Simple "Report a Problem" form (Part 8) supporting any booking for Farmers & Owners,
 * plus Refund Non-Receipt & Return Damage shortcuts.
 */
export default function RaiseComplaintForm({
  eligibleBookings = [],
  eligibleRefunds = [],
  activeReturnBookings = [],
  onSubmitted,
}) {
  const { language } = useLanguage()
  const isTe = language === 'te'

  const [complaintMode, setComplaintMode] = useState('PROBLEM')
  const [selectedBookingId, setSelectedBookingId] = useState(
    eligibleBookings[0]?.booking_id || eligibleBookings[0]?.id
      ? String(eligibleBookings[0]?.booking_id || eligibleBookings[0]?.id)
      : ''
  )
  const [problemCategory, setProblemCategory] = useState('EQUIPMENT_NOT_WORKING')
  const [selectedPaymentId, setSelectedPaymentId] = useState(
    eligibleRefunds[0]?.payment_id ? String(eligibleRefunds[0].payment_id) : ''
  )
  const [evidenceFiles, setEvidenceFiles] = useState([])
  const [reason, setReason] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedNotice, setSubmittedNotice] = useState(null)

  const handleSubmitGeneralProblem = async (e) => {
    e.preventDefault()
    if (!selectedBookingId) {
      toast.error(isTe ? 'దయచేసి ఒక బుకింగ్‌ను ఎంచుకోండి.' : 'Please select the related booking.')
      return
    }
    if (!reason.trim() || reason.trim().length < 10) {
      toast.error(
        isTe
          ? 'సమస్యను కనీసం 10 అక్షరాల్లో వివరించండి.'
          : 'Please explain the problem in at least 10 characters.'
      )
      return
    }

    try {
      setIsSubmitting(true)
      const res = await disputeService.submitProblemReport({
        booking_id: Number(selectedBookingId),
        problem_category: problemCategory,
        description: reason.trim(),
        files: evidenceFiles,
      })
      if (res?.success) {
        toast.success(
          isTe
            ? 'మీ సమస్య నివేదిక మీ ఏరియా అడ్మిన్‌కు పంపబడింది!'
            : 'Problem report submitted and sent to your Local Area Admin!'
        )
        setSubmittedNotice({
          message:
            res.message ||
            'Problem report submitted successfully. Area Admin has been notified.',
        })
        setReason('')
        setEvidenceFiles([])
        if (onSubmitted) await onSubmitted(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to submit problem report.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSubmitRefundDispute = async (e) => {
    e.preventDefault()
    if (!selectedPaymentId) {
      toast.error('Please select a booking refund to report.')
      return
    }
    if (!reason.trim() || reason.trim().length < 10) {
      toast.error('Please provide at least 10 characters explaining the refund problem.')
      return
    }

    try {
      setIsSubmitting(true)
      const res = await disputeService.raiseRefundDispute(selectedPaymentId, reason.trim())
      if (res?.success) {
        toast.success('Refund problem reported and assigned to your Area Administrator!')
        setSubmittedNotice({
          message: res.message || 'Refund report filed for Area Admin review.',
        })
        setReason('')
        if (onSubmitted) await onSubmitted(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to submit refund problem.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-xs space-y-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#f1f5f9]">
        <div>
          <h3 className="text-base sm:text-lg font-black text-[#1e293b] flex items-center gap-2">
            <Scale className="w-5 h-5 text-[#166534]" />
            <span>{isTe ? 'సమస్యను నివేదించండి' : 'Report a Problem'}</span>
          </h3>
          <p className="text-xs text-[#64748b] mt-0.5">
            {isTe
              ? 'మీ బుకింగ్ లేదా యంత్రంతో ఏదైనా సమస్య ఉంటే ఇక్కడ పంపండి. మీ ఏరియా అడ్మిన్ పరిశీలిస్తారు.'
              : 'Tell us if something went wrong with equipment, payment, or pickup. Your Area Admin will review it.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setComplaintMode('PROBLEM')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              complaintMode === 'PROBLEM'
                ? 'bg-white text-[#166534] shadow-2xs'
                : 'text-[#64748b] hover:text-[#1e293b]'
            }`}
          >
            {isTe ? 'సమస్య నివేదిక' : 'Report a Problem'}
          </button>
          <button
            type="button"
            onClick={() => setComplaintMode('REFUND')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              complaintMode === 'REFUND'
                ? 'bg-white text-[#166534] shadow-2xs'
                : 'text-[#64748b] hover:text-[#1e293b]'
            }`}
          >
            {isTe ? 'రీఫండ్ సమస్య' : 'Refund Issue'}
          </button>
          <button
            type="button"
            onClick={() => setComplaintMode('DAMAGE')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              complaintMode === 'DAMAGE'
                ? 'bg-white text-[#166534] shadow-2xs'
                : 'text-[#64748b] hover:text-[#1e293b]'
            }`}
          >
            {isTe ? 'వాపసు పరిశీలన' : 'Return Check'}
          </button>
        </div>
      </div>

      {submittedNotice && (
        <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 text-xs text-[#166534] flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">
              {isTe ? 'సమస్య నివేదిక నమోదైంది' : 'Problem Report Submitted'}
            </p>
            <p className="mt-0.5">{submittedNotice.message}</p>
          </div>
        </div>
      )}

      {complaintMode === 'PROBLEM' ? (
        eligibleBookings.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-[#e2e8f0] text-xs text-[#64748b] space-y-1.5">
            <p className="font-bold text-[#1e293b]">
              {isTe ? 'ఇంకా బుకింగ్‌లు లేవు' : 'No bookings found to report a problem'}
            </p>
            <p>
              {isTe
                ? 'బుకింగ్ తర్వాత ఏదైనా సమస్య ఉంటే ఇక్కడ సులభంగా తెలియజేయవచ్చు.'
                : 'Once you have a booking, you can select it here to report a machine, payment, or pickup problem.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmitGeneralProblem} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#1e293b] mb-1">
                  {isTe ? 'సంబంధిత బుకింగ్ ఎంచుకోండి *' : 'Select Booking *'}
                </label>
                <select
                  value={selectedBookingId}
                  onChange={(e) => setSelectedBookingId(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-xs font-semibold rounded-xl border border-[#cbd5e1] bg-white"
                  required
                >
                  {eligibleBookings.map((b) => {
                    const id = b.booking_id || b.id
                    return (
                      <option key={id} value={String(id)}>
                        #{id} &bull; {b.equipment_name || 'Equipment'} ({b.status})
                      </option>
                    )
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1e293b] mb-1">
                  {isTe ? 'మీకు ఏ సమస్య ఎదురైంది? *' : 'What problem did you face? *'}
                </label>
                <select
                  value={problemCategory}
                  onChange={(e) => setProblemCategory(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-xs font-semibold rounded-xl border border-[#cbd5e1] bg-white"
                  required
                >
                  {PROBLEM_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isTe ? opt.te : opt.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1e293b] mb-1">
                {isTe ? 'సమస్య వివరాలు రాయండి *' : 'Describe what happened *'}
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                minLength={10}
                maxLength={2000}
                placeholder={
                  isTe
                    ? 'ఉదాహరణ: ట్రాక్టర్ స్టార్ట్ కావడం లేదు లేదా డెలివరీ సమయానికి కాలేదు...'
                    : 'Write clearly what happened so your Area Admin can help quickly...'
                }
                className="w-full p-3 text-xs rounded-xl border border-[#cbd5e1] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1e293b] mb-1">
                {isTe
                  ? 'సహాయక ఫోటోలు / వీడియో జతచేయండి (ఐచ్ఛికం)'
                  : 'Attach Supporting Photos or Video (Optional)'}
              </label>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:border-[#166534] text-xs font-semibold text-slate-700 cursor-pointer">
                <Upload className="w-4 h-4 text-[#166534]" />
                <span>
                  {evidenceFiles.length > 0
                    ? `${evidenceFiles.length} file(s) selected`
                    : isTe
                    ? 'ఫోటో / వీడియో ఎంచుకోండి'
                    : 'Choose photos/videos (up to 5)'}
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={(e) => setEvidenceFiles(Array.from(e.target.files || []).slice(0, 5))}
                />
              </label>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                isLoading={isSubmitting}
                icon={Send}
                className="bg-[#166534] hover:bg-[#14532d]"
              >
                {isTe ? 'సమస్య నివేదిక పంపండి' : 'Submit Problem Report'}
              </Button>
            </div>
          </form>
        )
      ) : complaintMode === 'REFUND' ? (
        eligibleRefunds.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-[#e2e8f0] text-xs text-[#64748b] space-y-1.5">
            <p className="font-bold text-[#1e293b]">No Refund Payments Eligible for Report</p>
            <p>
              Refund problem reports apply when a refund status is{' '}
              <strong>REFUND_SUBMITTED</strong> or <strong>REFUND_OUTSTANDING</strong>.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmitRefundDispute} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="refund-dispute-payment" className="block text-xs font-bold text-[#1e293b]">
                Select Eligible Booking Refund *
              </label>
              <select
                id="refund-dispute-payment"
                value={selectedPaymentId}
                onChange={(e) => setSelectedPaymentId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-[#e2e8f0] bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
                required
              >
                {eligibleRefunds.map((r) => (
                  <option key={r.payment_id} value={r.payment_id}>
                    Booking #{r.booking_id} &bull; {r.equipment_name || 'Equipment'} &bull; ₹
                    {Number(r.amount || 0).toLocaleString('en-IN')} ({r.refund_status})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="refund-dispute-reason" className="block text-xs font-bold text-[#1e293b]">
                Explain the Refund Issue *
              </label>
              <textarea
                id="refund-dispute-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="State why refund has not arrived or discrepancy observed..."
                className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
                required
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                isLoading={isSubmitting}
                icon={Send}
                className="bg-[#166534] hover:bg-[#14532d]"
              >
                Submit Refund Problem
              </Button>
            </div>
          </form>
        )
      ) : (
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>Equipment Condition Return Check:</strong> Damage or mismatch found when returning equipment can be recorded with photos in <strong>Check After Returning Equipment</strong>.
            </div>
          </div>

          {activeReturnBookings.length === 0 ? (
            <p className="text-xs text-[#64748b] p-3 bg-slate-50 rounded-xl border border-dashed border-[#cbd5e1]">
              No active rentals in progress right now.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeReturnBookings.map((b) => {
                const bId = b.booking_id || b.id
                return (
                  <div
                    key={bId}
                    className="p-3.5 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#1e293b] truncate">
                        #{bId} &bull; {b.equipment_name || 'Equipment'}
                      </p>
                      <p className="text-[11px] text-[#64748b]">Active Rental</p>
                    </div>
                    <Link
                      to={`/farmer/inspections/${bId}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d] shrink-0"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      <span>Return Check</span>
                    </Link>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
