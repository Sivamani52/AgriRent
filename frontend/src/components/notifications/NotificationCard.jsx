import { Link } from 'react-router-dom'
import {
  CalendarCheck,
  CreditCard,
  RotateCcw,
  ClipboardCheck,
  Scale,
  Tractor,
  Users,
  Check,
  ArrowRight,
} from 'lucide-react'
import NotificationStatusBadge from './NotificationStatusBadge'

const CATEGORY_ICON = {
  BOOKING: CalendarCheck,
  PAYMENT: CreditCard,
  REFUND: RotateCcw,
  INSPECTION: ClipboardCheck,
  DISPUTE: Scale,
  EQUIPMENT: Tractor,
  USER: Users,
}

export default function NotificationCard({ notification, onMarkRead, compact = false }) {
  const Icon = CATEGORY_ICON[notification.category] || CalendarCheck

  return (
    <div
      className={`rounded-2xl border transition-colors text-left ${
        compact ? 'p-3' : 'p-4 sm:p-5'
      } ${
        notification.isRead
          ? 'bg-white border-[#e2e8f0]'
          : 'bg-[#f0fdf4]/70 border-emerald-200 shadow-2xs'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            notification.isRead
              ? 'bg-slate-100 text-[#64748b]'
              : 'bg-[#166534] text-white'
          }`}
        >
          <Icon className="w-4 h-4" />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-[#1e293b] leading-snug">
              {notification.title}
            </h4>
            <NotificationStatusBadge priority={notification.priority} isRead={notification.isRead} size="sm" />
          </div>

          <p className="text-xs text-[#64748b] leading-relaxed">{notification.message}</p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[10px] font-medium text-[#94a3b8]">
              {notification.timestamp
                ? new Date(notification.timestamp).toLocaleString('en-IN')
                : ''}
            </span>

            <div className="flex items-center gap-2">
              {!notification.isRead && onMarkRead && (
                <button
                  type="button"
                  onClick={() => onMarkRead(notification.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#e2e8f0] bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#1e293b] cursor-pointer"
                >
                  <Check className="w-3 h-3 text-[#166534]" />
                  <span>Mark read</span>
                </button>
              )}

              {notification.to && (
                <Link
                  to={notification.to}
                  onClick={() => onMarkRead && !notification.isRead && onMarkRead(notification.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white text-[11px] font-bold transition-colors"
                >
                  <span>Open</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
