import { Link } from 'react-router-dom'
import {
  Activity,
  CalendarCheck,
  CreditCard,
  RotateCcw,
  ClipboardCheck,
  Scale,
  Tractor,
  Users,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react'
import Badge from '../common/Badge'

const ICON_MAP = {
  BOOKING: CalendarCheck,
  PAYMENT: CreditCard,
  REFUND: RotateCcw,
  INSPECTION: ClipboardCheck,
  DISPUTE: Scale,
  EQUIPMENT: Tractor,
  USER: Users,
  AREA_ADMIN: ShieldCheck,
  AUDIT: ShieldCheck,
}

const BADGE_VARIANT_MAP = {
  SUCCESS: 'success',
  COMPLETED: 'success',
  VERIFIED: 'success',
  REFUNDED: 'success',
  ACTION: 'warning',
  WARNING: 'danger',
  DISPUTED: 'danger',
  REJECTED: 'danger',
  ESCALATED: 'danger',
  INFO: 'info',
}

export default function ActivityTimeline({
  events = [],
  emptyTitle = 'No activity history recorded',
  emptyDescription = 'Platform and account actions will appear here chronologically.',
}) {
  if (!Array.isArray(events) || events.length === 0) {
    return (
      <div className="p-10 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
        <Activity className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
        <p className="text-sm font-bold text-[#1e293b]">{emptyTitle}</p>
        <p className="text-xs text-[#64748b] max-w-md mx-auto">{emptyDescription}</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs divide-y divide-[#f1f5f9] overflow-hidden text-left">
      {events.map((ev) => {
        const Icon = ICON_MAP[ev.category] || Activity
        const badgeText = ev.badge || ev.category || 'ACTIVITY'
        const badgeVariant = BADGE_VARIANT_MAP[ev.priority || badgeText] || 'neutral'

        return (
          <div
            key={ev.id}
            className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#f0fdf4] border border-green-200 text-[#166534] flex items-center justify-center shrink-0 mt-0.5">
                <Icon className="w-4 h-4" />
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-[#1e293b]">{ev.title}</h4>
                  <Badge variant={badgeVariant} size="sm">
                    {badgeText}
                  </Badge>
                </div>

                <p className="text-xs text-[#64748b] leading-relaxed">
                  {ev.description || ev.message}
                </p>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#94a3b8]">
                  <span>
                    {ev.timestamp ? new Date(ev.timestamp).toLocaleString('en-IN') : 'N/A'}
                  </span>
                  {ev.referenceType && ev.referenceId && (
                    <span className="font-mono text-[#64748b]">
                      Ref: {ev.referenceType} #{ev.referenceId}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {ev.to && (
              <Link
                to={ev.to}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#e2e8f0] bg-white hover:bg-[#f0fdf4] text-xs font-bold text-[#166534] shrink-0 self-end sm:self-center"
              >
                <span>Inspect</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        )
      })}
    </div>
  )
}
