import { useState, useEffect, useMemo } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import {
  Scale,
  Upload,
  ArrowUpRight,
  ShieldAlert,
  CheckCircle2,
  RotateCcw,
  ClipboardList,
} from 'lucide-react'
import toast from 'react-hot-toast'
import areaAdminService from '../../services/areaAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'
import InspectionHistory from '../../components/inspections/InspectionHistory'
import DisputeTimeline from '../../components/disputes/DisputeTimeline'

export default function DisputeInvestigation() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const initialDisputeId = searchParams.get('dispute_id')

  const [disputes, setDisputes] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  const [selectedDisputeId, setSelectedDisputeId] = useState(initialDisputeId || '')
  const [inspectionHistory, setInspectionHistory] = useState(null)
  const [inspectionsLoading, setInspectionsLoading] = useState(false)

  // Investigation Form State
  const [findings, setFindings] = useState('')
  const [recommendedAction, setRecommendedAction] = useState('')
  const [ownerExplanation, setOwnerExplanation] = useState('')
  const [adminNotes, setAdminNotes] = useState('')
  const [isSubmittingFindings, setIsSubmittingFindings] = useState(false)

  // Evidence Upload State
  const [evidenceFile, setEvidenceFile] = useState(null)
  const [evidenceTitle, setEvidenceTitle] = useState('')
  const [evidenceDesc, setEvidenceDesc] = useState('')
  const [isUploadingEvidence, setIsUploadingEvidence] = useState(false)

  // Escalation Modal
  const [isEscalateModalOpen, setIsEscalateModalOpen] = useState(false)
  const [escalateReason, setEscalateReason] = useState('')
  const [isEscalating, setIsEscalating] = useState(false)

  useEffect(() => {
    let isMounted = true
    areaAdminService
      .getRefundDisputes()
      .then((res) => {
        if (!isMounted) return
        if (res?.success && Array.isArray(res.data)) {
          setDisputes(res.data)
          setSelectedDisputeId((prev) => {
            const targetId = prev || (res.data[0] ? String(res.data[0].dispute_id) : '')
            const active = res.data.find((d) => String(d.dispute_id) === String(targetId))
            if (active) {
              setFindings(active.investigation_findings || '')
              setRecommendedAction(active.recommended_action || '')
              setOwnerExplanation(active.owner_explanation || '')
              setAdminNotes('')
            }
            return targetId
          })
        } else {
          setDisputes([])
        }
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load disputes:', err)
        setError(err?.message || 'Unable to load regional disputes.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  // Active Dispute Object
  const activeDispute = useMemo(() => {
    return disputes.find((d) => String(d.dispute_id) === String(selectedDisputeId))
  }, [disputes, selectedDisputeId])

  // Select dispute handler
  const handleSelectDispute = (disputeId) => {
    setSelectedDisputeId(disputeId)
    const d = disputes.find((x) => String(x.dispute_id) === String(disputeId))
    if (d) {
      setAdminNotes('')
      setFindings(d.investigation_findings || '')
      setRecommendedAction(d.recommended_action || '')
      setOwnerExplanation(d.owner_explanation || '')
      if (d.booking_id) {
        setInspectionsLoading(true)
      } else {
        setInspectionHistory(null)
      }
    }
  }

  // Fetch inspection history for related booking
  useEffect(() => {
    let isMounted = true
    if (!activeDispute?.booking_id) {
      return
    }

    areaAdminService
      .getInspectionHistory(activeDispute.booking_id)
      .then((res) => {
        if (!isMounted) return
        if (res?.success && res.data) {
          setInspectionHistory(res.data)
        } else {
          setInspectionHistory(null)
        }
      })
      .catch(() => {
        if (isMounted) setInspectionHistory(null)
      })
      .finally(() => {
        if (isMounted) setInspectionsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [activeDispute?.booking_id])

  // Submit Investigation Findings
  const handleSaveInvestigation = async (e) => {
    e.preventDefault()
    if (!activeDispute) return

    try {
      setIsSubmittingFindings(true)
      const res = await areaAdminService.updateDisputeInvestigation(
        activeDispute.dispute_id,
        {
          investigationFindings: findings.trim() || undefined,
          recommendedAction: recommendedAction.trim() || undefined,
          ownerExplanation: ownerExplanation.trim() || undefined,
          adminNotes: adminNotes.trim() || undefined,
        }
      )

      if (res?.success) {
        toast.success('Investigation findings and recommendations submitted!')
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Failed to update dispute investigation.')
      }
    } catch (err) {
      console.error('Investigation update error:', err)
      toast.error(err?.message || 'Failed to submit investigation findings.')
    } finally {
      setIsSubmittingFindings(false)
    }
  }

  // Upload Evidence File
  const handleUploadEvidence = async (e) => {
    e.preventDefault()
    if (!evidenceFile || !activeDispute) {
      toast.error('Please select an evidence file.')
      return
    }

    try {
      setIsUploadingEvidence(true)
      const formData = new FormData()
      formData.append('evidence', evidenceFile)
      formData.append('title', evidenceTitle.trim() || 'Area Admin Evidence Document')
      formData.append('description', evidenceDesc.trim() || 'Uploaded during regional investigation')
      formData.append('evidence_type', 'DOCUMENT')

      const res = await areaAdminService.uploadDisputeEvidence(
        activeDispute.dispute_id,
        formData
      )
      if (res?.success) {
        toast.success('Evidence file uploaded to dispute dossier successfully!')
        setEvidenceFile(null)
        setEvidenceTitle('')
        setEvidenceDesc('')
      } else {
        throw new Error(res?.message || 'Failed to upload evidence.')
      }
    } catch (err) {
      console.error('Evidence upload error:', err)
      toast.error(err?.message || 'Failed to upload evidence file.')
    } finally {
      setIsUploadingEvidence(false)
    }
  }

  // Escalate to Super Admin
  const handleConfirmEscalation = async () => {
    if (!escalateReason.trim()) {
      toast.error('Please provide a reason for escalating to Super Admin.')
      return
    }

    try {
      setIsEscalating(true)
      const res = await areaAdminService.escalateDispute(
        activeDispute.dispute_id,
        escalateReason.trim()
      )
      if (res?.success) {
        toast.success(`Dispute #${activeDispute.dispute_id} escalated to Super Admin!`)
        setIsEscalateModalOpen(false)
        setEscalateReason('')
        handleRefresh()
        navigate('/area-admin/escalations')
      } else {
        throw new Error(res?.message || 'Escalation failed.')
      }
    } catch (err) {
      console.error('Escalation error:', err)
      toast.error(err?.message || 'Failed to escalate dispute.')
    } finally {
      setIsEscalating(false)
    }
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Dispute Investigation Desk
            </h1>
            <Badge variant="warning" size="sm">
              Arbitration & Evidence
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Conduct impartial investigations into rental return defects, damage claims, and deposit refund disputes.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/area-admin/escalations"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 text-purple-700 text-xs font-bold hover:bg-purple-100 transition-colors border border-purple-200"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Escalations Queue</span>
          </Link>
        </div>
      </div>

      {/* Role Notice */}
      <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Impartial Investigation Authority:</strong> Area Administrators inspect machine checklists, upload physical photos, and submit recommended findings. In compliance with financial security standards, binding refund allocations and account penalties are issued solely by Super Administrators.
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading dispute investigation files..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : disputes.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <CheckCircle2 className="w-12 h-12 text-[#22c55e] mx-auto mb-2" />
          <p className="text-base font-bold text-[#1e293b]">No active dispute cases in this area</p>
          <p className="text-xs text-[#64748b]">
            All local agricultural rentals are in good standing with zero open arbitration claims.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Case Selector & Dossier Summary (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-3">
              <label className="block text-xs font-bold text-[#1e293b]">
                Select Dispute Dossier ({disputes.length} cases)
              </label>
              <select
                value={selectedDisputeId}
                onChange={(e) => handleSelectDispute(e.target.value)}
                className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none font-medium"
              >
                {disputes.map((d) => (
                  <option key={d.dispute_id} value={d.dispute_id}>
                    Case #{d.dispute_id} - {d.dispute_category} ({d.case_status})
                  </option>
                ))}
              </select>
            </div>

            {activeDispute && (
              <div className="bg-white p-5 sm:p-6 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#1e293b]">
                    Case #{activeDispute.dispute_id} Overview
                  </span>
                  <Badge
                    variant={
                      activeDispute.case_status === 'RESOLVED'
                        ? 'success'
                        : activeDispute.case_status === 'ESCALATED_TO_SUPER_ADMIN'
                        ? 'danger'
                        : 'warning'
                    }
                    size="sm"
                  >
                    {activeDispute.case_status}
                  </Badge>
                </div>

                <div className="p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200 text-xs text-amber-950 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-amber-800">
                    Dispute Reason
                  </span>
                  <p className="font-medium leading-relaxed">{activeDispute.dispute_reason}</p>
                </div>

                <div className="space-y-2 text-xs divide-y divide-[#f1f5f9]">
                  <div className="pt-2 flex justify-between">
                    <span className="text-[#64748b]">Category:</span>
                    <span className="font-bold text-[#1e293b]">
                      {activeDispute.dispute_category || 'GENERAL'}
                    </span>
                  </div>
                  <div className="pt-2 flex justify-between">
                    <span className="text-[#64748b]">Related Machinery:</span>
                    <span className="font-bold text-[#1e293b]">
                      {activeDispute.equipment_name} (Booking #{activeDispute.booking_id})
                    </span>
                  </div>
                  <div className="pt-2 flex justify-between">
                    <span className="text-[#64748b]">Farmer Claimant:</span>
                    <span className="font-bold text-[#1e293b]">
                      {activeDispute.farmer_name} ({activeDispute.farmer_phone})
                    </span>
                  </div>
                  <div className="pt-2 flex justify-between">
                    <span className="text-[#64748b]">Equipment Owner:</span>
                    <span className="font-bold text-[#1e293b]">
                      {activeDispute.owner_name} ({activeDispute.owner_phone})
                    </span>
                  </div>
                  <div className="pt-2 flex justify-between">
                    <span className="text-[#64748b]">Disputed Payment:</span>
                    <span className="font-bold text-[#166534]">
                      ₹{Number(activeDispute.payment_amount || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="pt-2 flex justify-between">
                    <span className="text-[#64748b]">Refund Status:</span>
                    <span className="font-bold text-amber-700">
                      {activeDispute.refund_status || 'PENDING_ARBITRATION'}
                    </span>
                  </div>
                </div>

                {/* Inspection Checklist Reference */}
                <div className="pt-3 border-t border-[#e2e8f0] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1e293b] flex items-center gap-1.5">
                      <ClipboardList className="w-4 h-4 text-[#166534]" />
                      <span>Inspection Checklists & Evidence</span>
                    </span>
                    <Link
                      to={`/area-admin/disputes/${activeDispute.dispute_id}`}
                      className="text-[11px] font-bold text-[#166534] hover:underline"
                    >
                      Open Dossier View
                    </Link>
                  </div>
                  {inspectionsLoading ? (
                    <div className="p-3 text-center">
                      <LoadingSpinner size="sm" label="Checking inspection checklists..." />
                    </div>
                  ) : inspectionHistory ? (
                    <InspectionHistory history={inspectionHistory} />
                  ) : (
                    <p className="text-[11px] text-[#64748b]">
                      No digital checklists uploaded. Review external evidence below.
                    </p>
                  )}
                </div>

                {/* Case Timeline */}
                <div className="pt-3 border-t border-[#e2e8f0]">
                  <DisputeTimeline dossier={activeDispute} />
                </div>

                {/* Quick Escalate Action */}
                {activeDispute.case_status !== 'ESCALATED_TO_SUPER_ADMIN' &&
                  activeDispute.case_status !== 'RESOLVED' && (
                    <div className="pt-3 border-t border-[#e2e8f0]">
                      <button
                        type="button"
                        onClick={() => {
                          setEscalateReason('')
                          setIsEscalateModalOpen(true)
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-purple-200 bg-purple-50 text-purple-700 text-xs font-bold hover:bg-purple-100 transition-colors cursor-pointer"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                        <span>Escalate Case to Super Admin</span>
                      </button>
                    </div>
                  )}
              </div>
            )}
          </div>

          {/* Right Column: Investigation Form & Evidence Uploader (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            {activeDispute ? (
              <>
                {/* Investigation Findings Form */}
                <form
                  onSubmit={handleSaveInvestigation}
                  className="bg-white p-5 sm:p-6 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#1e293b] flex items-center gap-2">
                      <Scale className="w-4 h-4 text-[#166534]" />
                      <span>Investigation Findings & Recommendations</span>
                    </h3>
                    <span className="text-[10px] text-[#94a3b8]">PUT /api/admin/disputes</span>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#1e293b]">
                      Investigation Findings & Machine Condition Observations
                    </label>
                    <textarea
                      rows={3}
                      value={findings}
                      onChange={(e) => setFindings(e.target.value)}
                      placeholder="Detail physical inspection observations, machinery defect validity, or operating hours discrepancies..."
                      className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#1e293b]">
                        Recommended Action for Super Admin
                      </label>
                      <input
                        type="text"
                        value={recommendedAction}
                        onChange={(e) => setRecommendedAction(e.target.value)}
                        placeholder="e.g. FULL_REFUND_TO_FARMER, SPLIT_DAMAGES, DISMISS..."
                        className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#1e293b]">
                        Owner Formal Explanation
                      </label>
                      <input
                        type="text"
                        value={ownerExplanation}
                        onChange={(e) => setOwnerExplanation(e.target.value)}
                        placeholder="Owner's statement regarding equipment readiness..."
                        className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    {activeDispute.admin_notes && (
                      <div className="mb-2 p-3 rounded-xl bg-slate-50 border border-[#e2e8f0] text-[11px] text-[#64748b] whitespace-pre-wrap leading-relaxed">
                        <span className="block font-bold text-[#1e293b] uppercase text-[10px] mb-1">
                          Existing Administrative Notes Log
                        </span>
                        {activeDispute.admin_notes}
                      </div>
                    )}
                    <label className="text-xs font-bold text-[#1e293b]">
                      Append New Administrative Note
                    </label>
                    <textarea
                      rows={2}
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Add a new timestamped note (previous notes are preserved automatically)..."
                      className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmittingFindings}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#166534] text-white font-bold text-xs hover:bg-[#14532d] shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isSubmittingFindings ? 'Recording Findings...' : 'Submit Investigation Findings'}</span>
                  </button>
                </form>

                {/* Evidence File Uploader */}
                <form
                  onSubmit={handleUploadEvidence}
                  className="bg-white p-5 sm:p-6 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#1e293b] flex items-center gap-2">
                      <Upload className="w-4 h-4 text-[#166534]" />
                      <span>Upload Physical Evidence / Documents</span>
                    </h3>
                    <span className="text-[10px] text-[#94a3b8]">Cloudinary Evidence Store</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#1e293b]">Evidence Title</label>
                      <input
                        type="text"
                        value={evidenceTitle}
                        onChange={(e) => setEvidenceTitle(e.target.value)}
                        placeholder="e.g. Field Inspection Photo, Repair Invoice..."
                        className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#1e293b]">Select File (Image / PDF)</label>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf"
                        onChange={(e) => setEvidenceFile(e.target.files[0] || null)}
                        className="w-full text-xs text-[#64748b] file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-[#166534] hover:file:bg-emerald-100"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#1e293b]">Evidence Description</label>
                    <input
                      type="text"
                      value={evidenceDesc}
                      onChange={(e) => setEvidenceDesc(e.target.value)}
                      placeholder="Brief note on what this evidence illustrates..."
                      className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isUploadingEvidence || !evidenceFile}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#166534] text-[#166534] font-bold text-xs hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{isUploadingEvidence ? 'Uploading File...' : 'Attach Evidence to Dossier'}</span>
                  </button>
                </form>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Escalation Modal */}
      {isEscalateModalOpen && (
        <Modal
          isOpen={isEscalateModalOpen}
          onClose={() => setIsEscalateModalOpen(false)}
          title={`Escalate Dispute #${activeDispute?.dispute_id} to Super Admin`}
          size="sm"
        >
          <div className="space-y-3 py-1 text-left text-xs">
            <p className="text-[#64748b] leading-relaxed">
              Escalating will transfer this case dossier to the Super Admin for a final, binding refund and account resolution ruling.
            </p>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1e293b]">Escalation Reason *</label>
              <textarea
                rows={3}
                value={escalateReason}
                onChange={(e) => setEscalateReason(e.target.value)}
                placeholder="Explain why this dispute requires Super Admin arbitration (e.g. unresolvable condition dispute, high value refund)..."
                className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-purple-500 focus:outline-none"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                onClick={() => setIsEscalateModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isEscalating || !escalateReason.trim()}
                onClick={handleConfirmEscalation}
                className="px-4 py-2 rounded-xl bg-purple-700 text-white text-xs font-bold hover:bg-purple-800 disabled:opacity-50 cursor-pointer shadow-2xs"
              >
                {isEscalating ? 'Escalating...' : 'Confirm Escalation'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
