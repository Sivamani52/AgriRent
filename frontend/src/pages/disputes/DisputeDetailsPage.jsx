import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, RotateCcw, AlertCircle, ShieldAlert } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import disputeService from '../../services/disputeService'
import inspectionService from '../../services/inspectionService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import DisputeDetails from '../../components/disputes/DisputeDetails'
import InvestigationNotes from '../../components/disputes/InvestigationNotes'
import OwnerResponseForm from '../../components/disputes/OwnerResponseForm'
import EscalationForm from '../../components/disputes/EscalationForm'
import ResolutionForm from '../../components/disputes/ResolutionForm'

export default function DisputeDetailsPage() {
  const { disputeId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const role = user?.role || 'AREA_ADMIN'
  const isSuperAdmin = role === 'SUPER_ADMIN'
  const backPath = isSuperAdmin ? '/super-admin/complaints' : '/area-admin/complaints'

  const [dossier, setDossier] = useState(null)
  const [inspectionHistory, setInspectionHistory] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDispute = useCallback(async () => {
    if (!disputeId) return
    if (isSuperAdmin) {
      const res = await disputeService.getSuperAdminDossier(disputeId)
      if (!res?.success || !res?.data) {
        throw new Error(res?.message || 'Dispute dossier not found')
      }
      setDossier(res.data)
      setInspectionHistory(null)
    } else {
      const res = await disputeService.getAreaDisputes()
      const list = Array.isArray(res?.data) ? res.data : []
      const match = list.find((item) => String(item.dispute_id) === String(disputeId))
      if (!match) {
        throw new Error('Dispute case not found within your assigned regional area')
      }
      setDossier(match)
      if (match.booking_id) {
        const inspRes = await inspectionService
          .getFullInspectionHistory(match.booking_id)
          .catch(() => null)
        setInspectionHistory(inspRes?.data || null)
      }
    }
  }, [disputeId, isSuperAdmin])

  const handleRefresh = async () => {
    try {
      setLoading(true)
      setError('')
      await loadDispute()
    } catch (err) {
      setError(err?.message || 'Unable to load dispute case details')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.resolve()
      .then(() => {
        if (!active) return
        setLoading(true)
        setError('')
        return loadDispute()
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load dispute case details')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [loadDispute])

  const currentStatus = dossier?.status || dossier?.case_status
  const isClosed = currentStatus === 'RESOLVED' || currentStatus === 'CLOSED'
  const isLockedForAreaAdmin = !isSuperAdmin && (isClosed || currentStatus === 'ESCALATED_TO_SUPER_ADMIN')

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(backPath)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e2e8f0] bg-white hover:bg-slate-50 text-xs font-bold text-[#1e293b] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Complaints</span>
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#1e293b]">
              Dispute Dossier #{disputeId}
            </h1>
            <p className="text-xs text-[#64748b]">
              {isSuperAdmin ? 'Super Admin Binding Resolution Workspace' : 'Area Admin Investigation Workspace'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e2e8f0] bg-white hover:bg-slate-50 text-xs font-semibold text-[#64748b] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading dispute dossier..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
          <p className="text-sm font-bold">{error}</p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            <Link
              to={backPath}
              className="px-4 py-2 rounded-xl border border-red-300 bg-white text-red-800 text-xs font-bold"
            >
              Return
            </Link>
          </div>
        </div>
      ) : (
        <>
          {!isSuperAdmin && (
            <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong>Regional Investigation Scope:</strong> Area Administrators investigate complaints, gather evidence, record owner explanations, and escalate unresolved cases. Account suspensions and final refund orders belong exclusively to Super Administrators.
              </div>
            </div>
          )}

          <DisputeDetails dossier={dossier} inspectionHistoryOverride={inspectionHistory} />

          {!isClosed && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <InvestigationNotes
                disputeId={disputeId}
                initialFindings={dossier?.investigationFindings || dossier?.investigation_findings}
                initialRecommendation={dossier?.recommendedAction || dossier?.recommended_action}
                existingAdminNotes={dossier?.adminNotes || dossier?.admin_notes}
                disabled={isLockedForAreaAdmin}
                onSaved={handleRefresh}
              />

              <OwnerResponseForm
                disputeId={disputeId}
                existingOwnerExplanation={dossier?.ownerExplanation || dossier?.owner_explanation}
                canRecordOwnerExplanation={!isLockedForAreaAdmin}
                canUploadEvidence={!isClosed}
                onUpdated={handleRefresh}
              />
            </div>
          )}

          {!isSuperAdmin && (
            <EscalationForm
              disputeId={disputeId}
              currentStatus={currentStatus}
              onEscalated={handleRefresh}
            />
          )}

          {isSuperAdmin && (
            <ResolutionForm
              disputeId={disputeId}
              currentStatus={currentStatus}
              onResolved={handleRefresh}
            />
          )}
        </>
      )}
    </div>
  )
}
