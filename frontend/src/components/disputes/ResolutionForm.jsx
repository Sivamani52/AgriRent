import { useState } from 'react'
import { CheckCircle2, Scale, ShieldAlert } from 'lucide-react'
import toast from 'react-hot-toast'
import disputeService from '../../services/disputeService'
import ConfirmationDialog from '../common/ConfirmationDialog'
import Button from '../common/Button'

const DECISION_OPTIONS = [
  {
    value: 'REFUND_REQUIRED',
    label: 'Order Refund (REFUND_REQUIRED)',
    hint: 'Directs owner to issue refund within 24h and resolves dispute.',
  },
  {
    value: 'REFUND_CONFIRMED',
    label: 'Confirm Refund Completed (REFUND_CONFIRMED)',
    hint: 'Confirms payment refund verified and closes dispute claim.',
  },
  {
    value: 'DISPUTE_REJECTED',
    label: 'Reject Dispute Claim (DISPUTE_REJECTED)',
    hint: 'Dismisses dispute and restores eligible booking/equipment state.',
  },
  {
    value: 'ACCOUNT_ACTION_REQUIRED',
    label: 'Resolve With Account Sanction Flag (ACCOUNT_ACTION_REQUIRED)',
    hint: 'Closes dispute flagged for disciplinary action under User Management.',
  },
]

export default function ResolutionForm({ disputeId, currentStatus, onResolved }) {
  const [decision, setDecision] = useState('REFUND_REQUIRED')
  const [reason, setReason] = useState('')
  const [remarks, setRemarks] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isDeciding, setIsDeciding] = useState(false)

  const [remandInstructions, setRemandInstructions] = useState('')
  const [isRemanding, setIsRemanding] = useState(false)

  if (currentStatus === 'RESOLVED' || currentStatus === 'CLOSED') {
    return null
  }

  const handleConfirmDecision = async () => {
    try {
      setIsDeciding(true)
      const res = await disputeService.submitFinalDecision(disputeId, {
        decision,
        reason: reason.trim(),
        remarks: remarks.trim() || undefined,
      })
      if (res?.success) {
        toast.success(`Final decision '${decision}' recorded and parties notified!`)
        setConfirmOpen(false)
        setReason('')
        setRemarks('')
        if (onResolved) await onResolved(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to record final decision.')
    } finally {
      setIsDeciding(false)
    }
  }

  const handleRemand = async (e) => {
    e.preventDefault()
    if (!remandInstructions.trim()) {
      toast.error('Please enter instructions for additional evidence.')
      return
    }
    try {
      setIsRemanding(true)
      const res = await disputeService.requestAdditionalEvidence(disputeId, remandInstructions.trim())
      if (res?.success) {
        toast.success('Case remanded to Area Admin for additional evidence!')
        setRemandInstructions('')
        if (onResolved) await onResolved(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to remand dispute.')
    } finally {
      setIsRemanding(false)
    }
  }

  return (
    <div className="space-y-4 text-left">
      {/* Remand to Area Admin */}
      <form
        onSubmit={handleRemand}
        className="bg-amber-50/70 p-4 sm:p-5 rounded-3xl border border-amber-200 space-y-3"
      >
        <h4 className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-amber-700" />
          <span>Request Additional Evidence / Remand to Area Admin</span>
        </h4>
        <textarea
          rows={2}
          value={remandInstructions}
          onChange={(e) => setRemandInstructions(e.target.value)}
          placeholder="Specify photos, bills, or witness checks required from the Area Admin..."
          className="w-full p-2.5 text-xs rounded-xl border border-amber-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-600"
        />
        <div className="flex justify-end">
          <Button type="submit" variant="outline" size="sm" isLoading={isRemanding}>
            Remand for Evidence
          </Button>
        </div>
      </form>

      {/* Final Binding Adjudication */}
      <div className="bg-[#f0fdf4] p-5 rounded-3xl border border-green-300 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#166534]">
          <Scale className="w-4 h-4" />
          <span>Super Admin Final Binding Decision</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1">
            <label className="block font-bold text-[#1e293b]">Decision Outcome *</label>
            <select
              value={decision}
              onChange={(e) => setDecision(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-green-300 bg-white font-semibold"
            >
              {DECISION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block font-bold text-[#1e293b]">Admin Remarks (Optional)</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Internal reference or follow-up note"
              className="w-full p-2.5 rounded-xl border border-green-300 bg-white"
            />
          </div>
        </div>

        <p className="text-[11px] text-emerald-800">
          {DECISION_OPTIONS.find((x) => x.value === decision)?.hint}
        </p>

        <div className="space-y-1 text-xs">
          <label className="block font-bold text-[#1e293b]">Official Resolution Reason *</label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Factual resolution explanation sent via Brevo email to Farmer, Owner & Area Admin..."
            className="w-full p-2.5 rounded-xl border border-green-300 bg-white"
          />
        </div>

        <div className="flex justify-end">
          <Button
            type="button"
            variant="primary"
            size="md"
            icon={CheckCircle2}
            onClick={() => {
              if (!reason.trim()) {
                toast.error('Please enter an official resolution reason.')
                return
              }
              setConfirmOpen(true)
            }}
          >
            Issue Final Ruling
          </Button>
        </div>
      </div>

      <ConfirmationDialog
        isOpen={confirmOpen}
        onClose={() => !isDeciding && setConfirmOpen(false)}
        onConfirm={handleConfirmDecision}
        isLoading={isDeciding}
        variant="primary"
        title={`Confirm Binding Decision: ${decision}`}
        message="This records the final binding dispute ruling on the audit log and emails all involved parties."
        confirmText="Execute Ruling"
      />
    </div>
  )
}
