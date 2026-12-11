import { useState } from 'react'
import { CheckCircle2, Scale } from 'lucide-react'
import toast from 'react-hot-toast'
import disputeService from '../../services/disputeService'
import Button from '../common/Button'

export default function InvestigationNotes({
  disputeId,
  initialFindings = '',
  initialRecommendation = '',
  existingAdminNotes = '',
  disabled = false,
  onSaved,
}) {
  const [findings, setFindings] = useState(initialFindings || '')
  const [recommendedAction, setRecommendedAction] = useState(initialRecommendation || '')
  const [adminNotes, setAdminNotes] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (disabled || isSaving) return
    if (!findings.trim() && !recommendedAction.trim() && !adminNotes.trim()) {
      toast.error('Enter investigation findings, recommendation, or a note before saving.')
      return
    }

    try {
      setIsSaving(true)
      const res = await disputeService.updateInvestigation(disputeId, {
        investigationFindings: findings.trim() || undefined,
        recommendedAction: recommendedAction.trim() || undefined,
        adminNotes: adminNotes.trim() || undefined,
      })
      if (res?.success) {
        toast.success('Investigation notes updated!')
        setAdminNotes('')
        if (onSaved) await onSaved(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to save investigation notes.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-4 text-left"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#f1f5f9]">
        <h3 className="text-sm font-bold text-[#1e293b] flex items-center gap-2">
          <Scale className="w-4 h-4 text-[#166534]" />
          <span>Area Admin Investigation Findings & Notes</span>
        </h3>
      </div>

      {existingAdminNotes && (
        <div className="p-3 rounded-2xl bg-slate-50 border border-[#e2e8f0] text-xs text-[#64748b] space-y-1">
          <span className="text-[10px] font-bold uppercase text-[#1e293b] block">
            Recorded Investigation Log
          </span>
          <p className="whitespace-pre-wrap leading-relaxed">{existingAdminNotes}</p>
        </div>
      )}

      {!disabled && (
        <>
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#1e293b]">
              Physical / Verification Findings
            </label>
            <textarea
              rows={3}
              value={findings}
              onChange={(e) => setFindings(e.target.value)}
              placeholder="Summarize inspection evidence comparison, payment verification trace, or site visit findings..."
              className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-[#1e293b]">
              Recommended Outcome for Super Admin
            </label>
            <input
              type="text"
              value={recommendedAction}
              onChange={(e) => setRecommendedAction(e.target.value)}
              placeholder="e.g. REFUND_REQUIRED, DISPUTE_REJECTED, SPLIT_LIABILITY"
              className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-[#1e293b]">Append Administrative Note</label>
            <textarea
              rows={2}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Add timestamped investigation note..."
              className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="md" icon={CheckCircle2} isLoading={isSaving}>
              Save Investigation Update
            </Button>
          </div>
        </>
      )}
    </form>
  )
}
