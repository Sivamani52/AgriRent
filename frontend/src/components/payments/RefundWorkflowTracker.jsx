import { useState } from 'react'
import {
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Send,
  ShieldAlert,
} from 'lucide-react'
import toast from 'react-hot-toast'
import paymentService from '../../services/paymentService'
import { RefundStatusBadge } from './PaymentStatusBadge'
import Modal from '../common/Modal'

/**
 * Shared Refund Progress & Action Card supporting exact backend workflows:
 * - OWNER / AREA_ADMIN / SUPER_ADMIN: submit refund_transaction_id via PATCH /api/payments/:id/refund
 * - FARMER: confirm receipt (PATCH /api/payments/:id/refund/confirm) or raise dispute (PATCH /api/payments/:id/refund/dispute)
 */
export default function RefundWorkflowTracker({ refunds = [], userRole, onUpdated }) {
  const [submitModalTarget, setSubmitModalTarget] = useState(null)
  const [refundTxnId, setRefundTxnId] = useState('')
  const [isSubmittingRefund, setIsSubmittingRefund] = useState(false)

  const [confirmTarget, setConfirmTarget] = useState(null)
  const [isConfirming, setIsConfirming] = useState(false)

  const [disputeTarget, setDisputeTarget] = useState(null)
  const [disputeReason, setDisputeReason] = useState('')
  const [isDisputing, setIsDisputing] = useState(false)

  const handleSubmitRefund = async (e) => {
    e.preventDefault()
    if (!submitModalTarget || !refundTxnId.trim()) {
      toast.error('Please enter the refund transaction reference ID.')
      return
    }
    try {
      setIsSubmittingRefund(true)
      const res = await paymentService.submitRefund(submitModalTarget.payment_id, refundTxnId.trim())
      if (res?.success) {
        toast.success('Refund transaction reference recorded! Farmer notified to confirm receipt.')
        setSubmitModalTarget(null)
        setRefundTxnId('')
        if (onUpdated) onUpdated()
      } else {
        throw new Error(res?.message || 'Failed to submit refund.')
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to submit refund transaction ID.')
    } finally {
      setIsSubmittingRefund(false)
    }
  }

  const handleConfirmReceipt = async () => {
    if (!confirmTarget) return
    try {
      setIsConfirming(true)
      const res = await paymentService.confirmRefund(confirmTarget.payment_id)
      if (res?.success) {
        toast.success('Refund receipt confirmed! Case closed.')
        setConfirmTarget(null)
        if (onUpdated) onUpdated()
      } else {
        throw new Error(res?.message || 'Failed to confirm refund.')
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to confirm refund receipt.')
    } finally {
      setIsConfirming(false)
    }
  }

  const handleDisputeRefund = async (e) => {
    e.preventDefault()
    if (!disputeTarget || !disputeReason.trim()) {
      toast.error('Please describe why you are disputing this refund.')
      return
    }
    try {
      setIsDisputing(true)
      const res = await paymentService.disputeRefund(disputeTarget.payment_id, disputeReason.trim())
      if (res?.success) {
        toast.success('Refund dispute submitted and routed to your Area Administrator.')
        setDisputeTarget(null)
        setDisputeReason('')
        if (onUpdated) onUpdated()
      } else {
        throw new Error(res?.message || 'Failed to raise dispute.')
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to submit refund dispute.')
    } finally {
      setIsDisputing(false)
    }
  }

  if (refunds.length === 0) {
    return (
      <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
        <RotateCcw className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
        <p className="text-sm font-bold text-[#1e293b]">No refund records found</p>
        <p className="text-xs text-[#64748b]">
          Rejected or cancelled advance payments requiring a refund will appear here.
        </p>
      </div>
    )
  }

  const canProcessRefund = ['OWNER', 'AREA_ADMIN', 'SUPER_ADMIN'].includes(userRole)
  const isFarmer = userRole === 'FARMER'

  return (
    <div className="space-y-4 text-left">
      {/* Policy Strip */}
      <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs flex items-start gap-2.5">
        <Clock className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>AgriRent Refund Timeline Rules:</strong> Rejected or expired bookings initiate a <strong>24-hour</strong> owner refund window (following a <strong>12-hour</strong> verification grace period). Once submitted, farmers have <strong>24 hours</strong> to confirm receipt; unresolved disputes escalate automatically to Super Admin after <strong>48 hours</strong>.
        </div>
      </div>

      {/* Refund Cards */}
      <div className="space-y-3.5">
        {refunds.map((r) => {
          const isDeadlinePassed =
            r.refund_deadline && new Date() > new Date(r.refund_deadline)
          const showOwnerDeadlineWarning =
            userRole === 'OWNER' && r.refund_status === 'REFUND_REQUIRED' && isDeadlinePassed

          return (
            <div
              key={r.payment_id}
              className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#1e293b]">
                      Refund #{r.payment_id} &bull; Booking #{r.booking_id}
                    </span>
                    <RefundStatusBadge status={r.refund_status} />
                  </div>
                  <h3 className="text-sm font-bold text-[#1e293b]">
                    {r.equipment_name || 'Agricultural Equipment'}
                  </h3>
                  <p className="text-xs text-[#64748b]">
                    Amount:{' '}
                    <strong className="text-[#166534]">
                      ₹{Number(r.amount || 0).toLocaleString('en-IN')}
                    </strong>
                    {r.farmer_name ? ` • Farmer: ${r.farmer_name}` : ''}
                    {r.owner_name ? ` • Owner: ${r.owner_name}` : ''}
                  </p>
                </div>

                {/* Role-Gated Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canProcessRefund &&
                    r.refund_status === 'REFUND_REQUIRED' &&
                    !showOwnerDeadlineWarning && (
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitModalTarget(r)
                          setRefundTxnId('')
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold shadow-2xs cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Submit Refund Ref</span>
                      </button>
                    )}

                  {isFarmer && r.refund_status === 'REFUND_SUBMITTED' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmTarget(r)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold shadow-2xs cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Confirm Receipt</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDisputeTarget(r)
                          setDisputeReason('')
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 text-xs font-bold cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Not Received / Dispute</span>
                      </button>
                    </>
                  )}

                  {isFarmer && r.refund_status === 'REFUND_OUTSTANDING' && (
                    <button
                      type="button"
                      onClick={() => {
                        setDisputeTarget(r)
                        setDisputeReason('')
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Raise Refund Dispute</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Refund Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] text-xs">
                <div>
                  <span className="text-[11px] font-semibold text-[#64748b] block">
                    Refund Reason / Rejection Note
                  </span>
                  <span className="font-medium text-[#1e293b]">
                    {r.rejection_reason || 'Booking cancelled / payment rejected'}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-[#64748b] block">
                    Refund Transaction Reference
                  </span>
                  <span className="font-mono font-bold text-[#166534]">
                    {r.refund_transaction_id || 'Awaiting submission'}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-[#64748b] block">
                    Requested / Deadline
                  </span>
                  <span className="text-[#1e293b]">
                    {r.refund_required_at
                      ? new Date(r.refund_required_at).toLocaleString()
                      : 'N/A'}
                  </span>
                  {r.refund_deadline && (
                    <span className="block text-[10px] text-amber-800 font-semibold">
                      Due: {new Date(r.refund_deadline).toLocaleString()}
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-[#64748b] block">
                    Last Updated / Verified
                  </span>
                  <span className="text-[#1e293b]">
                    {r.refund_verified_at
                      ? `Confirmed: ${new Date(r.refund_verified_at).toLocaleString()}`
                      : r.refund_submitted_at
                      ? `Submitted: ${new Date(r.refund_submitted_at).toLocaleString()}`
                      : 'Pending refund transfer'}
                  </span>
                </div>
              </div>

              {showOwnerDeadlineWarning && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    Your 24-hour owner refund window has expired. Area Admin / Super Admin intervention is required to process this refund.
                  </span>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Submit Refund Transaction Modal (Owner / Area Admin / Super Admin) */}
      <Modal
        isOpen={Boolean(submitModalTarget)}
        onClose={() => !isSubmittingRefund && setSubmitModalTarget(null)}
        title={`Submit Refund Transaction • Payment #${submitModalTarget?.payment_id}`}
        size="sm"
      >
        {submitModalTarget && (
          <form onSubmit={handleSubmitRefund} className="space-y-4 text-xs">
            <div className="p-3 rounded-2xl bg-[#f0fdf4] border border-green-200 space-y-1">
              <p className="font-bold text-[#166534]">
                Refund Amount: ₹{Number(submitModalTarget.amount || 0).toLocaleString('en-IN')}
              </p>
              <p className="text-emerald-800">
                Booking #{submitModalTarget.booking_id} &bull; Farmer: {submitModalTarget.farmer_name}
              </p>
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#1e293b]">
                Refund Transaction Reference ID *
              </label>
              <input
                type="text"
                value={refundTxnId}
                onChange={(e) => setRefundTxnId(e.target.value)}
                placeholder="Enter UPI / Bank refund UTR or reference number"
                className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                required
              />
            </div>

            <p className="text-[11px] text-[#64748b]">
              Once submitted, the farmer receives a 24-hour window to confirm receipt of the refund.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                disabled={isSubmittingRefund}
                onClick={() => setSubmitModalTarget(null)}
                className="px-4 py-2 rounded-xl font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingRefund || !refundTxnId.trim()}
                className="px-4 py-2 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d] disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingRefund ? 'Submitting...' : 'Submit Refund Reference'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Farmer Confirm Refund Receipt Modal */}
      <Modal
        isOpen={Boolean(confirmTarget)}
        onClose={() => !isConfirming && setConfirmTarget(null)}
        title={`Confirm Refund Receipt • Payment #${confirmTarget?.payment_id}`}
        size="sm"
      >
        {confirmTarget && (
          <div className="space-y-4 text-xs">
            <p className="text-[#64748b] leading-relaxed">
              Confirm that you have received{' '}
              <strong className="text-[#166534]">
                ₹{Number(confirmTarget.amount || 0).toLocaleString('en-IN')}
              </strong>{' '}
              with transaction reference{' '}
              <strong className="font-mono text-[#1e293b]">
                {confirmTarget.refund_transaction_id}
              </strong>
              . Confirming will mark this refund as completed and close any associated refund dispute.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                disabled={isConfirming}
                onClick={() => setConfirmTarget(null)}
                className="px-4 py-2 rounded-xl font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isConfirming}
                onClick={handleConfirmReceipt}
                className="px-4 py-2 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d] disabled:opacity-50 cursor-pointer"
              >
                {isConfirming ? 'Confirming...' : 'Yes, Refund Received'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Farmer Raise Refund Dispute Modal */}
      <Modal
        isOpen={Boolean(disputeTarget)}
        onClose={() => !isDisputing && setDisputeTarget(null)}
        title={`Raise Refund Dispute • Payment #${disputeTarget?.payment_id}`}
        size="sm"
      >
        {disputeTarget && (
          <form onSubmit={handleDisputeRefund} className="space-y-4 text-xs">
            <p className="text-[#64748b]">
              Report non-receipt or discrepancy for refund amount{' '}
              <strong>₹{Number(disputeTarget.amount || 0).toLocaleString('en-IN')}</strong>. Your Area Administrator will be notified immediately.
            </p>
            <div className="space-y-1">
              <label className="block font-bold text-[#1e293b]">Dispute Reason *</label>
              <textarea
                rows={3}
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="Explain the issue (e.g., refund reference invalid, money not credited to bank/UPI)..."
                className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-red-500 focus:outline-none"
                required
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                disabled={isDisputing}
                onClick={() => setDisputeTarget(null)}
                className="px-4 py-2 rounded-xl font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isDisputing || !disputeReason.trim()}
                className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {isDisputing ? 'Submitting...' : 'Submit Refund Dispute'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
