import { ClipboardCheck, AlertTriangle, ArrowLeftRight } from 'lucide-react'
import InspectionRecordCard from './InspectionRecordCard'
import Badge from '../common/Badge'

export default function InspectionHistory({ history }) {
  if (!history) {
    return (
      <div className="p-6 rounded-2xl bg-slate-50 border border-[#e2e8f0] text-center text-xs text-[#64748b]">
        Inspection history is unavailable for this booking.
      </div>
    )
  }

  const initialOwner = history?.stage1?.owner || null
  const initialFarmer = history?.stage1?.farmer || null
  const finalOwner = history?.stage2?.owner || null
  const finalFarmer = history?.stage2?.farmer || null
  const bookingStatus = history?.bookingStatus || ''

  // Detect odometer difference and condition changes between Stage 1 and Stage 2
  const initialOdo = initialOwner?.odometer_hours ?? initialFarmer?.odometer_hours
  const finalOdo = finalOwner?.odometer_hours ?? finalFarmer?.odometer_hours
  const odoDelta =
    initialOdo !== null &&
    initialOdo !== undefined &&
    initialOdo !== '' &&
    finalOdo !== null &&
    finalOdo !== undefined &&
    finalOdo !== ''
      ? Number(finalOdo) - Number(initialOdo)
      : null

  const damageSummary = [initialOwner, initialFarmer, finalOwner, finalFarmer].filter((r) =>
    Boolean(r?.is_damage_reported)
  )

  return (
    <div className="space-y-6 text-left">
      {/* Before vs After Quick Comparison Banner */}
      <div className="bg-white rounded-2xl border border-[#e2e8f0] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1e293b]">
            <ArrowLeftRight className="w-4 h-4 text-[#166534]" />
            <span>Before & After Inspection Comparison</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={history?.stage1?.isHandoverComplete ? 'success' : 'neutral'} size="sm">
              Stage 1: {history?.stage1?.isHandoverComplete ? 'Completed' : 'Incomplete'}
            </Badge>
            <Badge variant={history?.stage2?.isReturnComplete ? 'success' : 'neutral'} size="sm">
              Stage 2: {history?.stage2?.isReturnComplete ? 'Completed' : 'Incomplete'}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#f8fafc] border border-[#e2e8f0]">
            <span className="text-[10px] font-bold uppercase text-[#64748b] block">
              Handover Completed
            </span>
            <span className="font-bold text-[#1e293b] mt-0.5 block">
              {history.handoverCompletedAt
                ? new Date(history.handoverCompletedAt).toLocaleString()
                : 'Not yet completed'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[#f8fafc] border border-[#e2e8f0]">
            <span className="text-[10px] font-bold uppercase text-[#64748b] block">
              Return Completed
            </span>
            <span className="font-bold text-[#1e293b] mt-0.5 block">
              {history.returnCompletedAt
                ? new Date(history.returnCompletedAt).toLocaleString()
                : 'Not yet completed'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[#f8fafc] border border-[#e2e8f0]">
            <span className="text-[10px] font-bold uppercase text-[#64748b] block">
              Odometer Usage Delta
            </span>
            <span className="font-bold text-[#1e293b] mt-0.5 block">
              {odoDelta !== null && !Number.isNaN(odoDelta)
                ? `${odoDelta >= 0 ? `+${odoDelta.toFixed(1)}` : odoDelta.toFixed(1)} hrs (${initialOdo} -> ${finalOdo})`
                : 'Pending both readings'}
            </span>
          </div>
        </div>

        {damageSummary.length > 0 && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-red-800">
              <AlertTriangle className="w-4 h-4" />
              <span>Damage Reports Highlighted ({damageSummary.length})</span>
            </div>
            {damageSummary.map((d) => (
              <p key={d.id} className="text-[11px]">
                <strong>
                  {d.inspection_stage} ({d.inspector_role}):
                </strong>{' '}
                {d.damage_description || 'Damage reported'}
                {Number(d.estimated_damage_cost) > 0
                  ? ` • Est. ₹${Number(d.estimated_damage_cost).toLocaleString('en-IN')}`
                  : ''}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Stage 1 Section */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#1e293b]">
          <ClipboardCheck className="w-4 h-4 text-[#166534]" />
          <span>Stage 1: Before-Rental (Initial Inspection & Handover)</span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <InspectionRecordCard
            record={initialOwner}
            title="Owner Initial Inspection"
            emptyMessage="No Stage 1 record from owner."
            bookingStatus={bookingStatus}
          />
          <InspectionRecordCard
            record={initialFarmer}
            title="Farmer Initial Inspection"
            emptyMessage="No Stage 1 record from farmer."
            bookingStatus={bookingStatus}
          />
        </div>
      </div>

      {/* Stage 2 Section */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#1e293b]">
          <ClipboardCheck className="w-4 h-4 text-[#166534]" />
          <span>Stage 2: After-Rental (Final Return Inspection)</span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <InspectionRecordCard
            record={finalOwner}
            title="Owner Final Inspection"
            emptyMessage="No Stage 2 return inspection from owner yet."
            bookingStatus={bookingStatus}
            highlightDiffAgainst={initialOwner}
          />
          <InspectionRecordCard
            record={finalFarmer}
            title="Farmer Final Inspection"
            emptyMessage="No Stage 2 return inspection from farmer yet."
            bookingStatus={bookingStatus}
            highlightDiffAgainst={initialFarmer || initialOwner}
          />
        </div>
      </div>
    </div>
  )
}
