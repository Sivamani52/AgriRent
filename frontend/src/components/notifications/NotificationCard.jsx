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
import useLanguage from '../../hooks/useLanguage'
import SpeakButton from '../common/SpeakButton'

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
  const { language, t } = useLanguage()
  const Icon = CATEGORY_ICON[notification.category] || CalendarCheck

  const formattedTime = notification.timestamp
    ? new Date(notification.timestamp).toLocaleString(language === 'te' ? 'te-IN' : 'en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''

  return (
    <div
      className={`rounded-2xl border transition-colors text-left ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      } ${
        notification.isRead
          ? 'bg-white border-[#e2e8f0]'
          : 'bg-[#f0fdf4]/80 border-emerald-300 shadow-2xs'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            notification.isRead
              ? 'bg-slate-100 text-[#64748b]'
              : 'bg-[#166534] text-white'
          }`}
        >
          <Icon className="w-5 h-5" />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#1e293b] leading-snug">
              {notification.title}
            </h4>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                notification.isRead
                  ? 'bg-slate-100 text-slate-600'
                  : 'bg-emerald-700 text-white'
              }`}
            >
              {notification.isRead ? t('notif.readLabel') : t('notif.unreadLabel')}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">{notification.message}</p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
            <span className="text-xs font-medium text-[#64748b]">{formattedTime}</span>

            <div className="flex flex-wrap items-center gap-2">
              {!compact && (
                <SpeakButton
                  text={`${notification.title}. ${notification.message}`}
                  className="py-1.5 px-2.5 min-h-[34px]"
                />
              )}

              {!notification.isRead && onMarkRead && (
                <button
                  type="button"
                  onClick={() => onMarkRead(notification.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#e2e8f0] bg-white hover:bg-slate-50 text-xs font-semibold text-[#1e293b] cursor-pointer min-h-[34px]"
                >
                  <Check className="w-3.5 h-3.5 text-[#166534]" />
                  <span>{t('common.markRead')}</span>
                </button>
              )}

              {notification.to && (
                <Link
                  to={notification.to}
                  onClick={() => onMarkRead && !notification.isRead && onMarkRead(notification.id)}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold transition-colors min-h-[34px]"
                >
                  <span>{t('common.open')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
