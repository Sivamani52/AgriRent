import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, ClipboardCheck, Send, Scale } from 'lucide-react'
import toast from 'react-hot-toast'
import disputeService from '../../services/disputeService'
import Button from '../common/Button'

/**
 * Raises complaints strictly via verified backend workflows:
 * 1. REFUND_NOT_RECEIVED: PATCH /api/payments/:paymentId/refund/dispute (REFUND_SUBMITTED | REFUND_OUTSTANDING)
 * 2. EQUIPMENT_DAMAGE_DISPUTE: Stage 2 Return Inspection (is_damage_reported=true) on IN_PROGRESS bookings
 */
export default function RaiseComplaintForm({
  eligibleRefunds = [],
  activeReturnBookings = [],
  onSubmitted,
}) {
  const [complaintMode, setComplaintMode] = useState(
    eligibleRefunds.length > 0 ? 'REFUND' : 'DAMAGE'
  )
  const [selectedPaymentId, setSelectedPaymentId] = useState(
    eligibleRefunds[0]?.payment_id ? String(eligibleRefunds[0].payment_id) : ''
  )
  const [reason, setReason] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedNotice, setSubmittedNotice] = useState(null)

  const handleSubmitRefundDispute = async (e) => {
    e.preventDefault()
    if (!selectedPaymentId) {
      toast.error('Please select a booking refund to dispute.')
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
        toast.success('Refund complaint submitted and assigned to your Area Administrator!')
        setSubmittedNotice({
          paymentId: selectedPaymentId,
          message: res.message || 'Dispute filed under category REFUND_NOT_RECEIVED.',
        })
        setReason('')
        if (onSubmitted) await onSubmitted(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to submit refund dispute.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-xs space-y-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#f1f5f9]">
        <div>
          <h3 className="text-base font-bold text-[#1e293b] flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#166534]" />
            <span>Raise a Formal Complaint / Dispute</span>
          </h3>
          <p className="text-xs text-[#64748b] mt-0.5">
            Select a supported backend complaint workflow below for official Area Admin review.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setComplaintMode('REFUND')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              complaintMode === 'REFUND'
                ? 'bg-white text-[#166534] shadow-2xs'
                : 'text-[#64748b] hover:text-[#1e293b]'
            }`}
          >
            Refund Problem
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
            Equipment Return / Damage
          </button>
        </div>
      </div>

      {submittedNotice && (
        <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 text-xs text-[#166534] flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Dispute Registered Successfully</p>
            <p className="mt-0.5">{submittedNotice.message}</p>
          </div>
        </div>
      )}

      {complaintMode === 'REFUND' ? (
        eligibleRefunds.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-[#e2e8f0] text-xs text-[#64748b] space-y-1.5">
            <p className="font-bold text-[#1e293b]">No Refund Payments Eligible for Dispute</p>
            <p>
              You can raise a <strong>REFUND_NOT_RECEIVED</strong> complaint on payments whose refund status is currently <strong>REFUND_SUBMITTED</strong> or <strong>REFUND_OUTSTANDING</strong>.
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
                disabled={isSubmitting}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
                required
              >
                <option value="">Choose a booking / refund...</option>
                {eligibleRefunds.map((r) => (
                  <option key={r.payment_id} value={r.payment_id}>
                    Payment #{r.payment_id} &bull; Booking #{r.booking_id} ({r.equipment_name}) &bull; ₹
                    {Number(r.amount || 0).toLocaleString('en-IN')} [{r.refund_status}]
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="refund-dispute-reason" className="block text-xs font-bold text-[#1e293b]">
                Complaint Description *
              </label>
              <textarea
                id="refund-dispute-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={isSubmitting}
                placeholder="Explain why the refund was not received, wrong UTR reference, or overdue refund timeline..."
                className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
                required
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="md" icon={Send} isLoading={isSubmitting}>
                Submit Refund Complaint
              </Button>
            </div>
          </form>
        )
      ) : (
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
            <div>
              <strong>Equipment Condition & Return Disputes (`EQUIPMENT_DAMAGE_DISPUTE`):</strong>{' '}
              To report return damage or inspect evidence disagreements for an active rental, submit your Stage 2 Return Inspection with <strong>&ldquo;Report Damage&rdquo;</strong> checked. Upon dual confirmation, the backend automatically opens a dispute assigned to your Area Administrator.
            </div>
          </div>

          {activeReturnBookings.length === 0 ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-[#e2e8f0] text-[#64748b]">
              You have no active <strong>IN_PROGRESS</strong> bookings currently eligible for Stage 2 return damage reporting.
            </div>
          ) : (
            <div className="space-y-2">
              {activeReturnBookings.map((b) => {
                const bId = b.booking_id || b.id
                return (
                  <div
                    key={bId}
                    className="p-3.5 rounded-2xl border border-[#e2e8f0] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-bold text-[#1e293b]">
                        Booking #{bId} &bull; {b.equipment_name}
                      </p>
                      <p className="text-[11px] text-[#64748b]">
                        Owner: {b.owner_name} &bull; End Date:{' '}
                        {new Date(b.end_date).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <Link
                      to={`/farmer/inspections/${bId}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d]"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      <span>Open Return Inspection</span>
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
