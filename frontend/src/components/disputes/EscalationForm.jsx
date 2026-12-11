import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import toast from 'react-hot-toast'
import disputeService from '../../services/disputeService'
import ConfirmationDialog from '../common/ConfirmationDialog'
import Button from '../common/Button'

export default function EscalationForm({ disputeId, currentStatus, onEscalated }) {
  const [reason, setReason] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isEscalating, setIsEscalating] = useState(false)

  if (['ESCALATED_TO_SUPER_ADMIN', 'RESOLVED', 'CLOSED'].includes(currentStatus)) {
    return null
  }

  const handleConfirm = async () => {
    if (!reason.trim()) return
    try {
      setIsEscalating(true)
      const res = await disputeService.escalateToSuperAdmin(disputeId, reason.trim())
      if (res?.success) {
        toast.success(`Dispute #${disputeId} escalated to Super Admin!`)
        setConfirmOpen(false)
        setReason('')
        if (onEscalated) await onEscalated(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to escalate dispute.')
    } finally {
      setIsEscalating(false)
    }
  }

  return (
    <div className="bg-purple-50/70 p-5 rounded-3xl border border-purple-200 space-y-3 text-left">
      <div className="flex items-center gap-2 text-sm font-bold text-purple-950">
        <ArrowUpRight className="w-4 h-4 text-purple-700" />
        <span>Escalate Unresolved Dispute to Super Admin</span>
      </div>
      <p className="text-xs text-purple-900">
        Escalate when parties disagree on damage/refund facts, require binding financial orders, or need Super Admin account review.
      </p>

      <textarea
        rows={2}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="State clear grounds for Super Admin escalation..."
        className="w-full p-3 text-xs rounded-xl border border-purple-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-600"
      />

      <div className="flex justify-end">
        <Button
          type="button"
          variant="primary"
          size="md"
          icon={ArrowUpRight}
          onClick={() => {
            if (!reason.trim()) {
              toast.error('Please enter an escalation reason.')
              return
            }
            setConfirmOpen(true)
          }}
        >
          Escalate to Super Admin
        </Button>
      </div>

      <ConfirmationDialog
        isOpen={confirmOpen}
        onClose={() => !isEscalating && setConfirmOpen(false)}
        onConfirm={handleConfirm}
        isLoading={isEscalating}
        variant="primary"
        title={`Escalate Case #${disputeId}`}
        message="Once escalated to Super Admin, the case becomes locked for Area Admin investigation edits and routes to the Super Admin Escalations Queue with email alert."
        confirmText="Confirm Escalation"
      />
    </div>
  )
}
