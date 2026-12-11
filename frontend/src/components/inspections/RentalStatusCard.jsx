import {
  Calendar,
  CheckCircle2,
  Clock,
  Tractor,
  User,
  Phone,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react'
import Badge from '../common/Badge'

const STATUS_BADGE_MAP = {
  PENDING: { variant: 'warning', label: 'Pending Owner Approval' },
  ACCEPTED: { variant: 'info', label: 'Accepted (Awaiting 20% Advance)' },
  CONFIRMED: { variant: 'success', label: 'Confirmed — Ready for Handover' },
  IN_PROGRESS: { variant: 'success', label: 'Active Rental (In Progress)' },
  COMPLETED: { variant: 'success', label: 'Completed' },
  DISPUTED: { variant: 'danger', label: 'Disputed (Damage Review)' },
  CANCELLED: { variant: 'danger', label: 'Cancelled' },
  REJECTED: { variant: 'danger', label: 'Rejected' },
}

export default function RentalStatusCard({ booking, history }) {
  const status = booking?.status || history?.bookingStatus || 'UNKNOWN'
  const meta = STATUS_BADGE_MAP[status] || { variant: 'neutral', label: status }

  const stage1Done = Boolean(history?.stage1?.isHandoverComplete)
  const stage2Done = Boolean(history?.stage2?.isReturnComplete)

  const steps = [
    {
      label: 'Booking Confirmed',
      done: ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'DISPUTED'].includes(status),
    },
    {
      label: 'Initial Inspection & Handover',
      done: stage1Done || ['IN_PROGRESS', 'COMPLETED', 'DISPUTED'].includes(status),
      active: status === 'CONFIRMED',
    },
    {
      label: 'Active Rental Period',
      done: ['COMPLETED', 'DISPUTED'].includes(status),
      active: status === 'IN_PROGRESS',
    },
    {
      label: status === 'DISPUTED' ? 'Return Dispute Review' : 'Return Inspection & Completion',
      done: status === 'COMPLETED',
      active: status === 'IN_PROGRESS' || status === 'DISPUTED',
      danger: status === 'DISPUTED',
    },
  ]

  const formatDate = (val) => {
    if (!val) return '—'
    const d = new Date(val)
    return Number.isNaN(d.getTime())
      ? String(val)
      : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  return (
    <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-xs space-y-5 text-left">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#f1f5f9]">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] flex items-center justify-center shrink-0">
            <Tractor className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#64748b] bg-slate-100 px-2 py-0.5 rounded">
                Booking #{booking?.booking_id || history?.bookingId}
              </span>
              <Badge variant={meta.variant} size="sm">
                {meta.label}
              </Badge>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[#1e293b] mt-1 truncate">
              {booking?.equipment_name || history?.equipmentName || 'Agricultural Equipment'}
            </h2>
            {booking?.equipment_type && (
              <p className="text-xs text-[#64748b]">{booking.equipment_type}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:text-right text-xs">
          <div className="p-2.5 rounded-xl bg-[#f8fafc] border border-[#e2e8f0]">
            <span className="text-[10px] text-[#64748b] block font-semibold">Rental Start</span>
            <span className="font-bold text-[#1e293b] flex items-center sm:justify-end gap-1 mt-0.5">
              <Calendar className="w-3.5 h-3.5 text-[#166534]" />
              {formatDate(booking?.start_date)}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#f8fafc] border border-[#e2e8f0]">
            <span className="text-[10px] text-[#64748b] block font-semibold">Expected Return</span>
            <span className="font-bold text-[#1e293b] flex items-center sm:justify-end gap-1 mt-0.5">
              <Calendar className="w-3.5 h-3.5 text-[#166534]" />
              {formatDate(booking?.end_date)}
            </span>
          </div>
        </div>
      </div>

      {/* Lifecycle Stepper */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {steps.map((step, idx) => (
          <div
            key={step.label}
            className={`p-3 rounded-2xl border flex items-center gap-2.5 text-xs ${
              step.danger
                ? 'bg-red-50 border-red-200 text-red-900'
                : step.done
                ? 'bg-[#f0fdf4] border-green-200 text-[#166534]'
                : step.active
                ? 'bg-sky-50 border-sky-200 text-sky-900'
                : 'bg-slate-50 border-[#e2e8f0] text-[#64748b]'
            }`}
          >
            <div className="shrink-0">
              {step.danger ? (
                <AlertTriangle className="w-4 h-4 text-red-600" />
              ) : step.done ? (
                <CheckCircle2 className="w-4 h-4 text-[#166534]" />
              ) : step.active ? (
                <Clock className="w-4 h-4 text-sky-600" />
              ) : (
                <span className="w-5 h-5 rounded-full bg-white border border-slate-300 text-[10px] font-bold flex items-center justify-center">
                  {idx + 1}
                </span>
              )}
            </div>
            <span className="font-bold leading-snug">{step.label}</span>
          </div>
        ))}
      </div>

      {/* Party & Handover Status Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1">
          <span className="text-[10px] font-bold uppercase text-[#64748b] flex items-center gap-1">
            <User className="w-3 h-3" />
            <span>Equipment Owner</span>
          </span>
          <p className="font-bold text-[#1e293b]">{booking?.owner_name || 'Owner'}</p>
          {booking?.owner_phone && (
            <p className="text-[11px] text-[#64748b] flex items-center gap-1">
              <Phone className="w-3 h-3" /> +91 {booking.owner_phone}
            </p>
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1">
          <span className="text-[10px] font-bold uppercase text-[#64748b] flex items-center gap-1">
            <User className="w-3 h-3" />
            <span>Farmer</span>
          </span>
          <p className="font-bold text-[#1e293b]">{booking?.farmer_name || 'Farmer'}</p>
          {booking?.farmer_phone && (
            <p className="text-[11px] text-[#64748b] flex items-center gap-1">
              <Phone className="w-3 h-3" /> +91 {booking.farmer_phone}
            </p>
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1">
          <span className="text-[10px] font-bold uppercase text-[#64748b] flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-[#166534]" />
            <span>Sign-off Progress</span>
          </span>
          <p className="text-[11px] text-[#1e293b]">
            Handover (Stage 1):{' '}
            <strong className={stage1Done ? 'text-[#166534]' : 'text-amber-700'}>
              {stage1Done ? 'Confirmed' : 'Pending'}
            </strong>
          </p>
          <p className="text-[11px] text-[#1e293b]">
            Return (Stage 2):{' '}
            <strong className={stage2Done ? 'text-[#166534]' : 'text-[#64748b]'}>
              {stage2Done ? 'Confirmed' : 'Pending'}
            </strong>
          </p>
        </div>
      </div>
    </div>
  )
}
