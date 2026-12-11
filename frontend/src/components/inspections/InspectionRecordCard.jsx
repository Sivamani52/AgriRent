import { CheckCircle2, Clock, AlertTriangle, Fuel, Gauge, UserCheck } from 'lucide-react'
import Badge from '../common/Badge'
import InspectionMediaGallery from './InspectionMediaGallery'

const CONDITION_BADGE_MAP = {
  EXCELLENT: 'success',
  GOOD: 'success',
  FAIR: 'warning',
  POOR: 'warning',
  DAMAGED: 'danger',
}

export default function InspectionRecordCard({
  record,
  title,
  emptyMessage = 'Not submitted yet.',
  bookingStatus = '',
  highlightDiffAgainst = null,
}) {
  if (!record) {
    return (
      <div className="p-4 rounded-2xl border border-dashed border-[#cbd5e1] bg-slate-50/70 space-y-1.5 text-left">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#1e293b]">{title}</span>
          <Badge variant="neutral" size="sm" icon={Clock}>
            Pending
          </Badge>
        </div>
        <p className="text-xs text-[#64748b]">{emptyMessage}</p>
      </div>
    )
  }

  const diffChanged = (field) =>
    Boolean(
      highlightDiffAgainst &&
        highlightDiffAgainst[field] &&
        record[field] &&
        highlightDiffAgainst[field] !== record[field]
    )

  return (
    <div className="p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] bg-white shadow-2xs space-y-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#f1f5f9]">
        <div>
          <span className="text-xs font-bold text-[#1e293b] flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-[#166534]" />
            <span>{title}</span>
          </span>
          <span className="text-[11px] text-[#64748b] block mt-0.5">
            Inspector: {record.inspector_name || record.inspector_role} &bull;{' '}
            {record.updated_at
              ? new Date(record.updated_at).toLocaleString()
              : record.created_at
              ? new Date(record.created_at).toLocaleString()
              : ''}
          </span>
        </div>

        {record.is_confirmed ? (
          <Badge variant="success" size="sm" icon={CheckCircle2}>
            Confirmed
          </Badge>
        ) : (
          <Badge variant="warning" size="sm" icon={Clock}>
            Awaiting Sign-off
          </Badge>
        )}
      </div>

      {/* Checklist Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
        {[
          { key: 'engine_condition', label: 'Engine' },
          { key: 'tyres_condition', label: 'Tyres' },
          { key: 'body_condition', label: 'Body' },
        ].map(({ key, label }) => {
          const changed = diffChanged(key)
          return (
            <div
              key={key}
              className={`p-2.5 rounded-xl border ${
                changed ? 'bg-amber-50/70 border-amber-200' : 'bg-[#f8fafc] border-[#e2e8f0]'
              }`}
            >
              <span className="text-[10px] font-bold uppercase text-[#64748b] block">{label}</span>
              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                <Badge variant={CONDITION_BADGE_MAP[record[key]] || 'neutral'} size="sm">
                  {record[key]}
                </Badge>
                {changed && (
                  <span className="text-[10px] font-bold text-amber-800">
                    (Was {highlightDiffAgainst[key]})
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="p-2.5 rounded-xl bg-[#f8fafc] border border-[#e2e8f0] flex items-center gap-2">
          <Fuel className="w-4 h-4 text-[#166534] shrink-0" />
          <div>
            <span className="text-[10px] text-[#64748b] block">Fuel Level</span>
            <span className="font-bold text-[#1e293b]">{record.fuel_level || 'N/A'}</span>
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#f8fafc] border border-[#e2e8f0] flex items-center gap-2">
          <Gauge className="w-4 h-4 text-[#166534] shrink-0" />
          <div>
            <span className="text-[10px] text-[#64748b] block">Odometer Hours</span>
            <span className="font-bold text-[#1e293b]">
              {record.odometer_hours !== null && record.odometer_hours !== undefined && record.odometer_hours !== ''
                ? `${record.odometer_hours} hrs`
                : 'Not recorded'}
            </span>
          </div>
        </div>
      </div>

      {record.checklist_notes && (
        <div className="p-3 rounded-xl bg-slate-50 border border-[#e2e8f0] text-xs text-[#1e293b]">
          <span className="text-[10px] font-bold uppercase text-[#64748b] block mb-0.5">
            Inspector Notes
          </span>
          <p className="leading-relaxed">{record.checklist_notes}</p>
        </div>
      )}

      {Boolean(record.is_damage_reported) && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
          <span className="font-bold flex items-center gap-1.5 text-red-800">
            <AlertTriangle className="w-4 h-4" />
            <span>Damage Reported</span>
          </span>
          <p className="leading-relaxed">{record.damage_description || 'Damage flagged on record.'}</p>
          {Number(record.estimated_damage_cost) > 0 && (
            <p className="text-[11px] font-bold text-red-800">
              Estimated Repair Cost: ₹{Number(record.estimated_damage_cost).toLocaleString('en-IN')}
            </p>
          )}
        </div>
      )}

      {/* Evidence Gallery */}
      <InspectionMediaGallery
        media={record.media || []}
        bookingStatus={bookingStatus}
        title={`${record.inspector_role === 'OWNER' ? 'Owner' : 'Farmer'} Inspection Media`}
        emptyText="No photos or videos attached by this party."
      />
    </div>
  )
}
