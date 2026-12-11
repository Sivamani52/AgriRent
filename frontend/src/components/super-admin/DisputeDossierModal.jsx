import { useState, useEffect } from 'react'
import {
  Scale,
  Upload,
  CheckCircle2,
  ShieldAlert,
  ClipboardList,
  MessageSquarePlus,
  ExternalLink,
  RotateCcw,
} from 'lucide-react'
import toast from 'react-hot-toast'
import superAdminService from '../../services/superAdminService'
import LoadingSpinner from '../common/LoadingSpinner'
import Badge from '../common/Badge'
import Modal from '../common/Modal'
import EvidenceGallery from '../disputes/EvidenceGallery'
import DisputeTimeline from '../disputes/DisputeTimeline'

const FINAL_DECISIONS = [
  {
    value: 'REFUND_REQUIRED',
    label: 'Order Refund (REFUND_REQUIRED)',
    hint: 'Orders 24-hour refund deadline on payment record and resolves dispute.',
  },
  {
    value: 'REFUND_CONFIRMED',
    label: 'Confirm Refund Paid (REFUND_CONFIRMED)',
    hint: 'Marks payment and refund status as REFUNDED.',
  },
  {
    value: 'DISPUTE_REJECTED',
    label: 'Reject Dispute Claim (DISPUTE_REJECTED)',
    hint: 'Dismisses dispute claim and restores booking/equipment status if applicable.',
  },
  {
    value: 'ACCOUNT_ACTION_REQUIRED',
    label: 'Account Sanction Required (ACCOUNT_ACTION_REQUIRED)',
    hint: 'Resolves dispute with sanction flag so user can be suspended or blocked.',
  },
]

export default function DisputeDossierModal({ disputeId, isOpen, onClose, onUpdated }) {
  const [dossier, setDossier] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [error, setError] = useState(null)

  // Add Notes Form
  const [adminNotes, setAdminNotes] = useState('')
  const [isSavingNotes, setIsSavingNotes] = useState(false)

  // Evidence Upload
  const [evidenceFile, setEvidenceFile] = useState(null)
  const [evidenceTitle, setEvidenceTitle] = useState('')
  const [isUploading, setIsUploading] = useState(false)

  // Remand to Area Admin
  const [remandInstructions, setRemandInstructions] = useState('')
  const [isRemanding, setIsRemanding] = useState(false)

  // Final Binding Decision
  const [decision, setDecision] = useState('REFUND_REQUIRED')
  const [decisionReason, setDecisionReason] = useState('')
  const [decisionRemarks, setDecisionRemarks] = useState('')
  const [confirmDecisionStep, setConfirmDecisionStep] = useState(false)
  const [isDeciding, setIsDeciding] = useState(false)

  // Optional immediate Account Sanction after/during decision
  const [sanctionTarget, setSanctionTarget] = useState(null) // { userId, name, role }
  const [sanctionType, setSanctionType] = useState('SUSPEND')
  const [sanctionReason, setSanctionReason] = useState('')
  const [sanctionDays, setSanctionDays] = useState(7)
  const [isSanctioning, setIsSanctioning] = useState(false)

  useEffect(() => {
    if (!isOpen || !disputeId) return
    let isMounted = true

    superAdminService
      .getDisputeDossier(disputeId)
      .then((res) => {
        if (!isMounted) return
        if (res?.success && res.data) {
          setDossier(res.data)
          setError(null)
        } else {
          setError('Dossier could not be loaded.')
        }
      })
      .catch((err) => {
        if (!isMounted) return
        setError(err?.message || 'Failed to load dispute dossier.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [disputeId, isOpen, refreshKey])

  const triggerReload = () => {
    setLoading(true)
    setRefreshKey((k) => k + 1)
    if (onUpdated) onUpdated()
  }

  const isFinalized = dossier?.status === 'RESOLVED' || dossier?.status === 'CLOSED'

  const handleSaveNote = async (e) => {
    e.preventDefault()
    if (!adminNotes.trim()) {
      toast.error('Please enter administrative notes.')
      return
    }
    try {
      setIsSavingNotes(true)
      const res = await superAdminService.updateDisputeInvestigation(disputeId, {
        adminNotes: adminNotes.trim(),
      })
      if (res?.success) {
        toast.success('Administrative note recorded!')
        setAdminNotes('')
        triggerReload()
      } else {
        throw new Error(res?.message || 'Failed to save note.')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to save administrative note.')
    } finally {
      setIsSavingNotes(false)
    }
  }

  const handleUploadEvidence = async (e) => {
    e.preventDefault()
    if (!evidenceFile) return
    try {
      setIsUploading(true)
      const formData = new FormData()
      formData.append('evidence', evidenceFile)
      formData.append('title', evidenceTitle.trim() || evidenceFile.name)
      formData.append('description', 'Uploaded by Super Admin during arbitration review')
      const res = await superAdminService.uploadDisputeEvidence(disputeId, formData)
      if (res?.success) {
        toast.success('Evidence uploaded to dossier!')
        setEvidenceFile(null)
        setEvidenceTitle('')
        triggerReload()
      } else {
        throw new Error(res?.message || 'Upload failed.')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to upload evidence.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleRemand = async (e) => {
    e.preventDefault()
    if (!remandInstructions.trim()) {
      toast.error('Enter clear instructions for the Area Admin.')
      return
    }
    try {
      setIsRemanding(true)
      const res = await superAdminService.requestAdditionalEvidence(
        disputeId,
        remandInstructions.trim()
      )
      if (res?.success) {
        toast.success('Case remanded to Area Admin for additional evidence!')
        setRemandInstructions('')
        triggerReload()
      } else {
        throw new Error(res?.message || 'Remand failed.')
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to remand case.')
    } finally {
      setIsRemanding(false)
    }
  }

  const handleSubmitDecision = async () => {
    if (!decisionReason.trim()) {
      toast.error('Final ruling justification reason is required.')
      return
    }
    try {
      setIsDeciding(true)
      const res = await superAdminService.submitFinalDisputeDecision(disputeId, {
        decision,
        reason: decisionReason.trim(),
        remarks: decisionRemarks.trim() || undefined,
      })
      if (res?.success) {
        toast.success(`Final ruling '${decision}' executed and parties notified!`)
        setConfirmDecisionStep(false)
        setDecisionReason('')
        setDecisionRemarks('')
        triggerReload()
      } else {
        throw new Error(res?.message || 'Final ruling failed.')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to execute final ruling.')
    } finally {
      setIsDeciding(false)
    }
  }

  const handleSanctionSubmit = async (e) => {
    e.preventDefault()
    if (!sanctionTarget || !sanctionReason.trim()) return
    try {
      setIsSanctioning(true)
      const res = await superAdminService.executeUserAccountAction(sanctionTarget.userId, {
        actionType: sanctionType,
        reason: sanctionReason.trim(),
        durationDays: sanctionType === 'SUSPEND' ? Number(sanctionDays) || 7 : undefined,
        disputeId: Number(disputeId),
      })
      if (res?.success) {
        toast.success(res.message || 'Account action applied.')
        setSanctionTarget(null)
        setSanctionReason('')
        triggerReload()
      } else {
        throw new Error(res?.message || 'Action failed.')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to apply account sanction.')
    } finally {
      setIsSanctioning(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={dossier ? `Composite Dispute Dossier • Case #${dossier.disputeId}` : 'Dispute Dossier'}
      size="xl"
    >
      {loading ? (
        <div className="p-10 text-center">
          <LoadingSpinner size="md" label="Loading composite dispute dossier..." />
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-center space-y-3 text-xs">
          <p className="font-bold">{error}</p>
          <button
            type="button"
            onClick={triggerReload}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : dossier ? (
        <div className="space-y-5 text-xs">
          {/* Status Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0]">
            <div>
              <p className="font-black text-sm text-[#1e293b]">
                {dossier.disputeCategory} &bull; Booking #{dossier.bookingId}
              </p>
              <p className="text-[#64748b] mt-0.5">{dossier.disputeReason}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  isFinalized
                    ? 'success'
                    : dossier.status === 'ESCALATED_TO_SUPER_ADMIN'
                    ? 'danger'
                    : 'warning'
                }
                size="sm"
              >
                {dossier.status}
              </Badge>
              {dossier.resolutionOutcome && (
                <Badge variant="info" size="sm">
                  {dossier.resolutionOutcome}
                </Badge>
              )}
            </div>
          </div>

          {/* Parties + Financial Info */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl border border-[#e2e8f0] bg-white space-y-1.5">
              <p className="text-[11px] font-bold text-[#64748b] uppercase">Farmer</p>
              <p className="font-bold text-[#1e293b]">{dossier.farmer?.name}</p>
              <p className="text-[#64748b]">{dossier.farmer?.phone} &bull; {dossier.farmer?.email}</p>
              <div className="flex items-center justify-between pt-1">
                <Badge variant={dossier.farmer?.accountStatus === 'ACTIVE' ? 'success' : 'danger'} size="sm">
                  {dossier.farmer?.accountStatus}
                </Badge>
                <button
                  type="button"
                  onClick={() => {
                    setSanctionTarget({
                      userId: dossier.farmer.userId,
                      name: dossier.farmer.name,
                      role: 'FARMER',
                    })
                    setSanctionType('WARN')
                    setSanctionReason('')
                  }}
                  className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                >
                  Account Action
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl border border-[#e2e8f0] bg-white space-y-1.5">
              <p className="text-[11px] font-bold text-[#64748b] uppercase">Equipment Owner</p>
              <p className="font-bold text-[#1e293b]">{dossier.owner?.name}</p>
              <p className="text-[#64748b]">{dossier.owner?.phone} &bull; {dossier.owner?.email}</p>
              <div className="flex items-center justify-between pt-1">
                <Badge variant={dossier.owner?.accountStatus === 'ACTIVE' ? 'success' : 'danger'} size="sm">
                  {dossier.owner?.accountStatus}
                </Badge>
                <button
                  type="button"
                  onClick={() => {
                    setSanctionTarget({
                      userId: dossier.owner.userId,
                      name: dossier.owner.name,
                      role: 'OWNER',
                    })
                    setSanctionType('WARN')
                    setSanctionReason('')
                  }}
                  className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                >
                  Account Action
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl border border-[#e2e8f0] bg-white space-y-1.5">
              <p className="text-[11px] font-bold text-[#64748b] uppercase">Equipment & Area Admin</p>
              <p className="font-bold text-[#1e293b]">{dossier.equipment?.name}</p>
              <p className="text-[#64748b]">{dossier.equipment?.location}</p>
              <p className="text-[#166534] font-semibold">
                Area Admin: {dossier.assignedAreaAdmin ? dossier.assignedAreaAdmin.name : 'Unassigned'}
              </p>
              {dossier.payment && (
                <p className="text-[11px] text-[#64748b]">
                  Adv Paid: ₹{Number(dossier.payment.amount || 0).toLocaleString()} ({dossier.payment.refundStatus || 'N/A'})
                </p>
              )}
            </div>
          </div>

          {/* Inline Sanction Panel if clicked */}
          {sanctionTarget && (
            <form
              onSubmit={handleSanctionSubmit}
              className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="font-bold text-red-900">
                  Disciplinary Action against {sanctionTarget.name} ({sanctionTarget.role})
                </p>
                <button
                  type="button"
                  onClick={() => setSanctionTarget(null)}
                  className="text-red-700 font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={sanctionType}
                  onChange={(e) => setSanctionType(e.target.value)}
                  className="p-2 rounded-xl border border-red-300 bg-white font-semibold"
                >
                  <option value="WARN">Issue Warning (WARN)</option>
                  <option value="SUSPEND">Temporary Suspension (SUSPEND)</option>
                  <option value="BLOCK">Permanent Block (BLOCK)</option>
                  <option value="REACTIVATE">Reactivate Account (REACTIVATE)</option>
                </select>
                {sanctionType === 'SUSPEND' && (
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={sanctionDays}
                    onChange={(e) => setSanctionDays(e.target.value)}
                    placeholder="Duration days"
                    className="p-2 rounded-xl border border-red-300 bg-white"
                  />
                )}
              </div>
              <textarea
                rows={2}
                value={sanctionReason}
                onChange={(e) => setSanctionReason(e.target.value)}
                placeholder="Justification reason tied to this dispute..."
                className="w-full p-2.5 rounded-xl border border-red-300 bg-white"
                required
              />
              <button
                type="submit"
                disabled={isSanctioning}
                className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 cursor-pointer"
              >
                {isSanctioning ? 'Applying...' : `Execute ${sanctionType}`}
              </button>
            </form>
          )}

          {/* Area Admin Investigation Summary */}
          <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-200 space-y-2">
            <p className="font-bold text-[#166534] flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4" />
              <span>Area Admin Investigation & Escalation Summary</span>
            </p>
            {dossier.escalationReason && (
              <p className="text-red-800 bg-red-50 border border-red-200 p-2.5 rounded-xl">
                <strong>Escalation Reason:</strong> {dossier.escalationReason}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
              <div className="p-2.5 rounded-xl bg-white border border-green-100">
                <p className="font-bold text-[#1e293b]">Findings</p>
                <p className="text-[#64748b] mt-0.5 whitespace-pre-wrap">
                  {dossier.investigationFindings || 'No formal findings recorded yet.'}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-green-100">
                <p className="font-bold text-[#1e293b]">Recommended Action & Owner Explanation</p>
                <p className="text-[#64748b] mt-0.5">
                  <strong>Rec:</strong> {dossier.recommendedAction || 'None'}
                </p>
                <p className="text-[#64748b] mt-0.5">
                  <strong>Owner:</strong> {dossier.ownerExplanation || 'None'}
                </p>
              </div>
            </div>
            {dossier.adminNotes && (
              <div className="p-2.5 rounded-xl bg-white border border-green-100 text-[11px]">
                <p className="font-bold text-[#1e293b]">Investigation Notes History</p>
                <p className="text-[#64748b] whitespace-pre-wrap mt-0.5">{dossier.adminNotes}</p>
              </div>
            )}
          </div>

          {/* Evidence Files & 2-Stage Inspections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl border border-[#e2e8f0] bg-white">
              <EvidenceGallery
                evidenceFiles={dossier.evidenceFiles || []}
                title="Supporting Evidence"
                emptyText="No evidence files uploaded yet."
              />
            </div>

            <div className="p-4 rounded-2xl border border-[#e2e8f0] bg-white space-y-2">
              <p className="font-bold text-[#1e293b]">
                Booking Inspection Records ({dossier.inspections?.length || 0})
              </p>
              {dossier.inspections?.length > 0 ? (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {dossier.inspections.map((insp) => (
                    <div key={insp.id} className="p-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] space-y-1.5">
                      <p className="font-bold text-[#166534]">
                        {insp.inspection_stage} ({insp.inspector_role}) &bull; {insp.inspector_name}
                      </p>
                      <p className="text-[11px] text-[#64748b]">
                        Engine: {insp.engine_condition} | Tyres: {insp.tyres_condition} | Body:{' '}
                        {insp.body_condition} | Fuel: {insp.fuel_level}
                      </p>
                      {insp.damage_description && (
                        <p className="text-[11px] text-red-700 font-semibold">
                          Damage: {insp.damage_description}
                        </p>
                      )}
                      {insp.media?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {insp.media.map((m) =>
                            m.file_url ? (
                              <a
                                key={m.id}
                                href={m.file_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-green-200 text-[10px] font-bold text-[#166534] hover:underline"
                              >
                                <ExternalLink className="w-2.5 h-2.5" />
                                <span>{m.media_type} #{m.id}</span>
                              </a>
                            ) : (
                              <span key={m.id} className="text-[10px] text-slate-400">
                                Purged #{m.id}
                              </span>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[#64748b]">No handover or return inspections logged.</p>
              )}
            </div>
          </div>

          <DisputeTimeline dossier={dossier} />

          {/* Super Admin Actions (If Not Finalized) */}
          {!isFinalized ? (
            <div className="space-y-4 pt-2 border-t border-[#e2e8f0]">
              {/* Notes + Upload + Remand Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <form
                  onSubmit={handleSaveNote}
                  className="p-3.5 rounded-2xl border border-[#e2e8f0] bg-white space-y-2"
                >
                  <p className="font-bold text-[#1e293b] flex items-center gap-1.5">
                    <MessageSquarePlus className="w-3.5 h-3.5 text-[#166534]" />
                    <span>Add Admin Note</span>
                  </p>
                  <textarea
                    rows={2}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Append Super Admin review note..."
                    className="w-full p-2 rounded-xl border border-[#e2e8f0] text-[11px]"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isSavingNotes}
                    className="w-full py-2 rounded-xl bg-slate-800 text-white font-bold hover:bg-slate-900 cursor-pointer"
                  >
                    {isSavingNotes ? 'Saving...' : 'Save Note'}
                  </button>
                </form>

                <form
                  onSubmit={handleUploadEvidence}
                  className="p-3.5 rounded-2xl border border-[#e2e8f0] bg-white space-y-2"
                >
                  <p className="font-bold text-[#1e293b] flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-[#166534]" />
                    <span>Attach Evidence</span>
                  </p>
                  <input
                    type="text"
                    value={evidenceTitle}
                    onChange={(e) => setEvidenceTitle(e.target.value)}
                    placeholder="Document / Photo title"
                    className="w-full p-2 rounded-xl border border-[#e2e8f0] text-[11px]"
                  />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf"
                    onChange={(e) => setEvidenceFile(e.target.files[0] || null)}
                    className="w-full text-[11px]"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isUploading || !evidenceFile}
                    className="w-full py-2 rounded-xl border border-[#166534] text-[#166534] font-bold hover:bg-[#f0fdf4] cursor-pointer disabled:opacity-50"
                  >
                    {isUploading ? 'Uploading...' : 'Upload Evidence'}
                  </button>
                </form>

                <form
                  onSubmit={handleRemand}
                  className="p-3.5 rounded-2xl border border-amber-200 bg-amber-50/50 space-y-2"
                >
                  <p className="font-bold text-amber-900 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
                    <span>Request More Evidence</span>
                  </p>
                  <textarea
                    rows={2}
                    value={remandInstructions}
                    onChange={(e) => setRemandInstructions(e.target.value)}
                    placeholder="Instructions for Area Admin..."
                    className="w-full p-2 rounded-xl border border-amber-300 bg-white text-[11px]"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isRemanding}
                    className="w-full py-2 rounded-xl bg-amber-600 text-white font-bold hover:bg-amber-700 cursor-pointer"
                  >
                    {isRemanding ? 'Remanding...' : 'Remand to Area Admin'}
                  </button>
                </form>
              </div>

              {/* Final Binding Adjudication */}
              <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-300 space-y-3">
                <p className="font-bold text-sm text-[#166534] flex items-center gap-1.5">
                  <Scale className="w-4 h-4" />
                  <span>Final Binding Dispute Ruling</span>
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block font-bold text-[#1e293b]">Decision Outcome *</label>
                    <select
                      value={decision}
                      onChange={(e) => setDecision(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-green-300 bg-white font-semibold"
                    >
                      {FINAL_DECISIONS.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-[#1e293b]">Super Admin Remarks</label>
                    <input
                      type="text"
                      value={decisionRemarks}
                      onChange={(e) => setDecisionRemarks(e.target.value)}
                      placeholder="Optional internal / follow-up remarks"
                      className="w-full p-2.5 rounded-xl border border-green-300 bg-white"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-emerald-800">
                  {FINAL_DECISIONS.find((x) => x.value === decision)?.hint}
                </p>

                <div className="space-y-1">
                  <label className="block font-bold text-[#1e293b]">
                    Official Resolution Reason (Sent to Farmer, Owner & Area Admin) *
                  </label>
                  <textarea
                    rows={2}
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    placeholder="Provide clear factual reasoning for this binding decision..."
                    className="w-full p-2.5 rounded-xl border border-green-300 bg-white"
                  />
                </div>

                {confirmDecisionStep ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-amber-900">
                      Confirm irreversible final ruling: {decision}?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isDeciding}
                        onClick={() => setConfirmDecisionStep(false)}
                        className="px-3 py-1.5 rounded-xl bg-white text-[#64748b] font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isDeciding}
                        onClick={handleSubmitDecision}
                        className="px-4 py-1.5 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d] cursor-pointer"
                      >
                        {isDeciding ? 'Executing...' : 'Confirm & Issue Ruling'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!decisionReason.trim()) {
                        toast.error('Please enter an official resolution reason.')
                        return
                      }
                      setConfirmDecisionStep(true)
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d] cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Issue Final Binding Decision</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#166534]">
              <p className="font-bold">Final Decision Recorded ({dossier.resolutionOutcome})</p>
              <p className="mt-1">{dossier.resolutionExplanation}</p>
              {dossier.resolvedAt && (
                <p className="text-[11px] text-emerald-700 mt-1">
                  Resolved on {new Date(dossier.resolvedAt).toLocaleString()}
                </p>
              )}
            </div>
          )}

          {/* Immutable Audit Trail */}
          {dossier.auditTrail?.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#e2e8f0]">
              <p className="font-bold text-[#1e293b]">Dispute Audit Trail</p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {dossier.auditTrail.map((log) => (
                  <div key={log.id} className="p-2.5 rounded-xl bg-slate-50 border border-[#e2e8f0]">
                    <div className="flex justify-between font-bold">
                      <span>{log.action_type}</span>
                      <span className="text-[10px] text-[#64748b]">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748b]">
                      {log.performed_by_name} ({log.performed_by_role}): {log.details}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  )
}
