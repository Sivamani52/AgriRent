import { useState } from 'react'
import { MessageSquare, UploadCloud, Send } from 'lucide-react'
import toast from 'react-hot-toast'
import disputeService from '../../services/disputeService'
import Button from '../common/Button'

const ACCEPT_EVIDENCE = 'image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf'

/**
 * Supports:
 * - Recording ownerExplanation via PUT /api/admin/disputes/:disputeId/investigation (AREA_ADMIN | SUPER_ADMIN)
 * - Uploading dispute evidence via POST /api/admin/disputes/:disputeId/evidence (OWNER | FARMER | AREA_ADMIN | SUPER_ADMIN)
 */
export default function OwnerResponseForm({
  disputeId,
  existingOwnerExplanation = '',
  canRecordOwnerExplanation = false,
  canUploadEvidence = true,
  onUpdated,
}) {
  const [ownerExplanation, setOwnerExplanation] = useState(existingOwnerExplanation || '')
  const [isSavingExplanation, setIsSavingExplanation] = useState(false)

  const [evidenceTitle, setEvidenceTitle] = useState('')
  const [evidenceDesc, setEvidenceDesc] = useState('')
  const [evidenceFile, setEvidenceFile] = useState(null)
  const [isUploading, setIsUploading] = useState(false)

  const handleSaveExplanation = async (e) => {
    e.preventDefault()
    if (!ownerExplanation.trim()) {
      toast.error('Please enter the owner statement or explanation.')
      return
    }
    try {
      setIsSavingExplanation(true)
      const res = await disputeService.updateInvestigation(disputeId, {
        ownerExplanation: ownerExplanation.trim(),
      })
      if (res?.success) {
        toast.success('Owner explanation recorded in dispute dossier!')
        if (onUpdated) await onUpdated(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to record owner explanation.')
    } finally {
      setIsSavingExplanation(false)
    }
  }

  const handleUploadEvidence = async (e) => {
    e.preventDefault()
    if (!evidenceFile) {
      toast.error('Please choose a file to upload.')
      return
    }
    try {
      setIsUploading(true)
      const res = await disputeService.uploadEvidence(disputeId, {
        file: evidenceFile,
        title: evidenceTitle.trim() || evidenceFile.name,
        description: evidenceDesc.trim() || undefined,
      })
      if (res?.success) {
        toast.success('Supporting evidence uploaded successfully!')
        setEvidenceFile(null)
        setEvidenceTitle('')
        setEvidenceDesc('')
        if (onUpdated) await onUpdated(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to upload dispute evidence.')
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="space-y-4 text-left">
      {canRecordOwnerExplanation && (
        <form
          onSubmit={handleSaveExplanation}
          className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-3"
        >
          <h4 className="text-sm font-bold text-[#1e293b] flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#166534]" />
            <span>Owner Explanation / Statement</span>
          </h4>
          <textarea
            rows={3}
            value={ownerExplanation}
            onChange={(e) => setOwnerExplanation(e.target.value)}
            placeholder="Record equipment owner's response regarding machinery condition or refund..."
            className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
          />
          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" icon={Send} isLoading={isSavingExplanation}>
              Save Owner Statement
            </Button>
          </div>
        </form>
      )}

      {canUploadEvidence && (
        <form
          onSubmit={handleUploadEvidence}
          className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-3"
        >
          <h4 className="text-sm font-bold text-[#1e293b] flex items-center gap-2">
            <UploadCloud className="w-4 h-4 text-[#166534]" />
            <span>Upload Supporting Dispute Evidence (Image / Video / PDF)</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1e293b]">Document / Evidence Title *</label>
              <input
                type="text"
                value={evidenceTitle}
                onChange={(e) => setEvidenceTitle(e.target.value)}
                placeholder="e.g. Bank Statement, Repair Quote..."
                className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc]"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1e293b]">Select File *</label>
              <input
                type="file"
                accept={ACCEPT_EVIDENCE}
                onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-[#64748b] file:mr-2 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#f0fdf4] file:text-[#166534] hover:file:bg-green-100"
                required
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#1e293b]">Notes (Optional)</label>
            <input
              type="text"
              value={evidenceDesc}
              onChange={(e) => setEvidenceDesc(e.target.value)}
              placeholder="Brief context for this attachment..."
              className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc]"
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="outline" size="sm" icon={UploadCloud} isLoading={isUploading}>
              Upload Evidence
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
