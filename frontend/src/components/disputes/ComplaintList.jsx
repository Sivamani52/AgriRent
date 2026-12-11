import { Link } from 'react-router-dom'
import { Eye, Scale } from 'lucide-react'
import DisputeStatusBadge from './DisputeStatusBadge'

export default function ComplaintList({
  cases = [],
  detailBasePath,
  onSelectCase,
  emptyTitle = 'No complaints or disputes found',
  emptyDescription = 'No dispute records match your current filters.',
}) {
  if (!Array.isArray(cases) || cases.length === 0) {
    return (
      <div className="p-10 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
        <Scale className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
        <p className="text-sm font-bold text-[#1e293b]">{emptyTitle}</p>
        <p className="text-xs text-[#64748b] max-w-md mx-auto">{emptyDescription}</p>
      </div>
    )
  }

  return (
    <div className="space-y-3 text-left">
      {cases.map((item) => {
        const id = item.disputeId || item.dispute_id || item.booking_id || item.payment_id
        const category = item.disputeCategory || item.dispute_category || 'GENERAL'
        const status = item.status || item.case_status || item.refund_status
        const reason = item.disputeReason || item.dispute_reason || item.cancellation_reason || 'Dispute logged'
        const equipmentName = item.equipment?.name || item.equipment_name || 'Equipment'
        const bookingId = item.bookingId || item.booking_id
        const farmerName = item.farmer?.name || item.farmer_name
        const ownerName = item.owner?.name || item.owner_name
        const createdAt = item.createdAt || item.created_at

        return (
          <div
            key={`${id}-${bookingId || ''}-${category}`}
            className="bg-white p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] shadow-2xs hover:border-emerald-200 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {item.disputeId || item.dispute_id ? (
                  <span className="font-mono text-xs font-bold text-[#1e293b] bg-slate-100 px-2 py-0.5 rounded">
                    Case #{item.disputeId || item.dispute_id}
                  </span>
                ) : null}
                <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                  {category}
                </span>
                <DisputeStatusBadge status={status} size="sm" />
                {createdAt && (
                  <span className="text-[10px] text-[#94a3b8]">
                    Filed {new Date(createdAt).toLocaleDateString()}
                  </span>
                )}
              </div>

              <p className="text-xs font-semibold text-[#1e293b] leading-relaxed line-clamp-2">
                {reason}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748b]">
                <span>
                  Machinery: <strong>{equipmentName}</strong>
                  {bookingId ? ` (Booking #${bookingId})` : ''}
                </span>
                {farmerName && (
                  <span>
                    Farmer: <strong>{farmerName}</strong>
                  </span>
                )}
                {ownerName && (
                  <span>
                    Owner: <strong>{ownerName}</strong>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
              {onSelectCase && (
                <button
                  type="button"
                  onClick={() => onSelectCase(item)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#e2e8f0] bg-white hover:bg-slate-50 text-xs font-bold text-[#1e293b] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#166534]" />
                  <span>View Dossier</span>
                </button>
              )}

              {detailBasePath && (item.disputeId || item.dispute_id) && (
                <Link
                  to={`${detailBasePath}/${item.disputeId || item.dispute_id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold shadow-2xs transition-colors"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>Open Case</span>
                </Link>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
