import { Link } from 'react-router-dom'
import {
  BellRing,
  Check,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Info,
  Clock,
} from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'
import useNotifications from '../../hooks/useNotifications'

const NOTIFICATIONS_PATH_BY_ROLE = {
  FARMER: '/farmer/notifications',
  OWNER: '/owner/notifications',
  AREA_ADMIN: '/area-admin/notifications',
  SUPER_ADMIN: '/super-admin/notifications',
}

export default function DashboardImportantUpdates({
  role = 'FARMER',
  actionAlerts = [],
}) {
  const { language, t } = useLanguage()
  const { notifications, unreadCount, markAsRead } = useNotifications()
  const isTe = language === 'te'

  const unreadImportant = notifications.filter((n) => !n.isRead).slice(0, 4)
  const centerPath = NOTIFICATIONS_PATH_BY_ROLE[role] || '/farmer/notifications'

  if (actionAlerts.length === 0 && unreadImportant.length === 0) {
    return null
  }

  const getToneStyle = (priority) => {
    switch (String(priority || '').toUpperCase()) {
      case 'HIGH':
      case 'HIGH_PRIORITY':
        return {
          wrap: 'bg-red-50 border-red-300 text-red-950',
          badge: 'bg-red-700 text-white',
          badgeLabel: isTe ? 'అత్యవసరం' : 'HIGH PRIORITY',
          icon: AlertTriangle,
          iconClass: 'text-red-700',
          btn: 'bg-red-700 hover:bg-red-800 text-white',
        }
      case 'ACTION':
      case 'WARNING':
        return {
          wrap: 'bg-amber-50 border-amber-300 text-amber-950',
          badge: 'bg-amber-700 text-white',
          badgeLabel: isTe ? 'చర్య అవసరం' : 'ACTION REQUIRED',
          icon: AlertTriangle,
          iconClass: 'text-amber-700',
          btn: 'bg-amber-700 hover:bg-amber-800 text-white',
        }
      case 'SUCCESS':
        return {
          wrap: 'bg-emerald-50 border-emerald-300 text-emerald-950',
          badge: 'bg-[#166534] text-white',
          badgeLabel: isTe ? 'సిద్ధంగా ఉంది' : 'ACTION REQUIRED',
          icon: CheckCircle2,
          iconClass: 'text-[#166534]',
          btn: 'bg-[#166534] hover:bg-[#14532d] text-white',
        }
      default:
        return {
          wrap: 'bg-blue-50 border-blue-200 text-slate-900',
          badge: 'bg-blue-700 text-white',
          badgeLabel: isTe ? 'సమాచారం' : 'INFORMATION',
          icon: Info,
          iconClass: 'text-blue-700',
          btn: 'bg-blue-700 hover:bg-blue-800 text-white',
        }
    }
  }

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4 text-left animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900">
              {isTe ? 'ముఖ్య సమాచారం & తదుపరి పనులు' : 'Important Updates & What Needs Attention'}
            </h2>
            <p className="text-xs text-slate-600">
              {unreadCount > 0
                ? isTe
                  ? `మీకు ${unreadCount} కొత్త సూచనలు ఉన్నాయి.`
                  : `You have ${unreadCount} unread alert(s) waiting for review.`
                : isTe
                ? 'వెంటనే చేయాల్సిన ముఖ్యమైన పనులు ఇక్కడ ఉన్నాయి.'
                : 'Important actions and status updates on your account.'}
            </p>
          </div>
        </div>

        <Link
          to={centerPath}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f0fdf4] hover:bg-green-100 border border-green-200 text-xs font-bold text-[#166534] transition-colors"
        >
          <span>{t('common.viewAll')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Action-First Live Status Alerts */}
      {actionAlerts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {actionAlerts.map((alert) => {
            const style = getToneStyle(alert.priority)
            const Icon = style.icon
            return (
              <div
                key={alert.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${style.wrap}`}
              >
                <div className="flex items-start gap-2.5">
                  <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${style.iconClass}`} />
                  <div className="min-w-0">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider mb-1 ${style.badge}`}>
                      {style.badgeLabel}
                    </span>
                    <p className="text-sm font-black">{alert.title}</p>
                    <p className="text-xs opacity-90 mt-0.5 leading-relaxed">{alert.message}</p>
                  </div>
                </div>
                {alert.to && (
                  <div className="flex justify-end">
                    <Link
                      to={alert.to}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${style.btn}`}
                    >
                      <span>{alert.ctaLabel || (isTe ? 'చూడండి' : 'Take Action')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Persistent Unread Notifications from Database */}
      {unreadImportant.length > 0 && (
        <div className="space-y-2.5">
          {unreadImportant.map((item) => {
            const style = getToneStyle(item.priority)
            const Icon = style.icon
            const targetUrl = item.to || item.actionUrl
            const rawDate = item.timestamp || item.createdAt || item.created_at
            const parsedDate = rawDate ? new Date(rawDate) : null
            const formattedDate =
              parsedDate && !Number.isNaN(parsedDate.getTime())
                ? parsedDate.toLocaleString(isTe ? 'te-IN' : 'en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : isTe
                ? 'ఇటీవల'
                : 'Just now'
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-[#166534]/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${style.iconClass}`} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${style.badge}`}>
                        {style.badgeLabel}
                      </span>
                      <p className="text-sm font-extrabold text-slate-900">{item.title}</p>
                      {item.relatedEntityType && item.relatedEntityId && (
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 font-mono text-[10px] font-bold">
                          {item.relatedEntityType} #{item.relatedEntityId}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-black uppercase">
                        {t('notif.unreadLabel')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 mt-0.5">{item.message}</p>
                    <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{formattedDate}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {targetUrl && (
                    <Link
                      to={targetUrl}
                      onClick={() => markAsRead(item.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold min-h-[38px]"
                    >
                      <span>{isTe ? 'వివరాలు చూడండి' : 'View Details'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => markAsRead(item.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs font-bold text-slate-700 min-h-[38px] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isTe ? 'చదివాను' : 'Mark Read'}</span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
