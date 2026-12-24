import { Tractor, User, CreditCard, ClipboardList, CheckCircle2 } from 'lucide-react'
import DisputeStatusBadge from './DisputeStatusBadge'
import EvidenceGallery from './EvidenceGallery'
import DisputeTimeline from './DisputeTimeline'
import InspectionHistory from '../inspections/InspectionHistory'

/**
 * Normalizes InspectionHistory shape from raw dossier.inspections[] if needed
 */
function buildHistoryFromDossier(dossier) {
  if (!dossier) return null
  if (dossier.stage1 || dossier.stage2) return dossier
  const list = Array.isArray(dossier.inspections) ? dossier.inspections : []
  if (list.length === 0) return null

  const initialOwner =
    list.find((i) => i.inspection_stage === 'INITIAL' && i.inspector_role === 'OWNER') || null
  const initialFarmer =
    list.find((i) => i.inspection_stage === 'INITIAL' && i.inspector_role === 'FARMER') || null
  const finalOwner =
    list.find((i) => i.inspection_stage === 'FINAL' && i.inspector_role === 'OWNER') || null
  const finalFarmer =
    list.find((i) => i.inspection_stage === 'FINAL' && i.inspector_role === 'FARMER') || null

  return {
    bookingId: dossier.bookingId || dossier.booking_id,
    equipmentId: dossier.equipment?.id,
    equipmentName: dossier.equipment?.name || dossier.equipment_name,
    bookingStatus: dossier.booking?.status,
    handoverCompletedAt: dossier.booking?.handoverCompletedAt,
    returnCompletedAt: dossier.booking?.returnCompletedAt,
    stage1: {
      owner: initialOwner,
      farmer: initialFarmer,
      isHandoverComplete: Boolean(initialOwner?.is_confirmed && initialFarmer?.is_confirmed),
    },
    stage2: {
      owner: finalOwner,
      farmer: finalFarmer,
      isReturnComplete: Boolean(finalOwner?.is_confirmed && finalFarmer?.is_confirmed),
    },
    inspections: list,
  }
}

export default function DisputeDetails({ dossier, inspectionHistoryOverride = null }) {
  if (!dossier) return null

  const id = dossier.disputeId || dossier.dispute_id
  const bookingId = dossier.bookingId || dossier.booking_id
  const category = dossier.disputeCategory || dossier.dispute_category
  const reason = dossier.disputeReason || dossier.dispute_reason
  const status = dossier.status || dossier.case_status
  const normalizedHistory = inspectionHistoryOverride || buildHistoryFromDossier(dossier)

  return (
    <div className="space-y-6 text-left text-xs">
      {/* Summary Header Card */}
      <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-bold text-[#1e293b] bg-slate-100 px-2.5 py-0.5 rounded">
                Complaint #{id}
              </span>
              {bookingId && (
                <span className="font-mono text-[#64748b] bg-slate-50 border border-[#e2e8f0] px-2 py-0.5 rounded">
                  Booking #{bookingId}
                </span>
              )}
              <span className="text-[10px] font-bold uppercase tracking-wider bg-[#f0fdf4] text-[#166534] border border-green-200 px-2 py-0.5 rounded-full">
                {category}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-[#1e293b] pt-1">{reason}</h2>
          </div>

          <DisputeStatusBadge status={status} size="md" />
        </div>

        {/* Entities Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1">
            <span className="text-[10px] font-bold uppercase text-[#64748b] flex items-center gap-1">
              <User className="w-3 h-3" /> Farmer Claimant
            </span>
            <p className="font-bold text-[#1e293b]">
              {dossier.farmer?.name || dossier.farmer_name || 'N/A'}
            </p>
            <p className="text-[11px] text-[#64748b]">
              {dossier.farmer?.phone || dossier.farmer_phone || ''}
              {dossier.farmer?.email ? ` • ${dossier.farmer.email}` : ''}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1">
            <span className="text-[10px] font-bold uppercase text-[#64748b] flex items-center gap-1">
              <User className="w-3 h-3" /> Equipment Owner
            </span>
            <p className="font-bold text-[#1e293b]">
              {dossier.owner?.name || dossier.owner_name || 'N/A'}
            </p>
            <p className="text-[11px] text-[#64748b]">
              {dossier.owner?.phone || dossier.owner_phone || ''}
              {dossier.owner?.email ? ` • ${dossier.owner.email}` : ''}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1">
            <span className="text-[10px] font-bold uppercase text-[#64748b] flex items-center gap-1">
              <Tractor className="w-3 h-3" /> Equipment & Location
            </span>
            <p className="font-bold text-[#1e293b]">
              {dossier.equipment?.name || dossier.equipment_name || 'N/A'}
            </p>
            <p className="text-[11px] text-[#64748b]">
              {dossier.equipment?.location || dossier.location || 'Regional Area'}
            </p>
          </div>
        </div>

        {/* Payment & Refund Details */}
        {(dossier.payment || dossier.payment_amount !== undefined || dossier.refund_status) && (
          <div className="p-3.5 rounded-2xl bg-[#f0fdf4]/70 border border-green-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#166534]">
              <CreditCard className="w-4 h-4 shrink-0" />
              <div>
                <span className="font-bold">Payment & Refund Reference:</span>{' '}
                <span>
                  ₹
                  {Number(
                    dossier.payment?.amount ?? dossier.payment_amount ?? 0
                  ).toLocaleString('en-IN')}{' '}
                  &bull; Refund Status:{' '}
                  <strong>
                    {dossier.payment?.refundStatus || dossier.refund_status || 'PENDING_REVIEW'}
                  </strong>
                </span>
              </div>
            </div>
            {(dossier.payment?.refundTransactionId || dossier.refund_transaction_id) && (
              <span className="font-mono text-[11px] font-bold text-[#166534] bg-white px-2.5 py-1 rounded-lg border border-green-200">
                UTR: {dossier.payment?.refundTransactionId || dossier.refund_transaction_id}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Resolution Outcome Banner (if resolved/closed) */}
      {(dossier.resolutionOutcome || dossier.resolution_outcome || dossier.resolvedAt || dossier.resolved_at) && (
        <div className="p-5 rounded-3xl bg-emerald-50 border border-emerald-200 text-[#166534] space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>Final Ruling: {dossier.resolutionOutcome || dossier.resolution_outcome}</span>
          </div>
          <p className="text-xs leading-relaxed">
            {dossier.resolutionExplanation || dossier.resolution_explanation}
          </p>
          {(dossier.resolvedAt || dossier.resolved_at) && (
            <p className="text-[11px] opacity-80">
              Finalized on {new Date(dossier.resolvedAt || dossier.resolved_at).toLocaleString()}
            </p>
          )}
        </div>
      )}

      {/* Statements & Investigation Findings */}
      {(dossier.ownerExplanation ||
        dossier.owner_explanation ||
        dossier.investigationFindings ||
        dossier.investigation_findings ||
        dossier.adminNotes ||
        dossier.admin_notes) && (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#1e293b]">
            Investigation Notes & Participant Explanations
          </h3>
          {(dossier.ownerExplanation || dossier.owner_explanation) && (
            <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-sky-950">
              <span className="text-[10px] font-bold uppercase block">Owner Response</span>
              <p className="mt-0.5">{dossier.ownerExplanation || dossier.owner_explanation}</p>
            </div>
          )}
          {(dossier.investigationFindings || dossier.investigation_findings) && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-[#e2e8f0]">
              <span className="text-[10px] font-bold uppercase text-[#64748b] block">
                Area Admin Findings
              </span>
              <p className="mt-0.5 text-[#1e293b] whitespace-pre-wrap">
                {dossier.investigationFindings || dossier.investigation_findings}
              </p>
            </div>
          )}
          {(dossier.adminNotes || dossier.admin_notes) && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-[#e2e8f0]">
              <span className="text-[10px] font-bold uppercase text-[#64748b] block">
                Administrative Notes Log
              </span>
              <p className="mt-0.5 text-[#64748b] whitespace-pre-wrap">
                {dossier.adminNotes || dossier.admin_notes}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Dispute Timeline (actual recorded events only) */}
      <DisputeTimeline dossier={dossier} />

      {/* External Evidence Gallery */}
      <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5">
        <EvidenceGallery evidenceFiles={dossier.evidenceFiles || []} />
      </div>

      {/* Initial & Final Inspection Checklists & Media */}
      <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#1e293b] flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-[#166534]" />
          <span>Initial & Final Inspection Records & Evidence</span>
        </h3>
        {normalizedHistory ? (
          <InspectionHistory history={normalizedHistory} />
        ) : (
          <p className="text-xs text-[#64748b]">
            No Stage 1 or Stage 2 inspection checklists are recorded for Booking #{bookingId}.
          </p>
        )}
      </div>
    </div>
  )
}
