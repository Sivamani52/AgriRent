import { Link } from 'react-router-dom'
import { CheckCheck, ExternalLink, RotateCcw, Activity } from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'
import NotificationCard from './NotificationCard'
import NotificationEmptyState from './NotificationEmptyState'
import LoadingSpinner from '../common/LoadingSpinner'

export default function NotificationDropdown({
  notifications = [],
  unreadCount = 0,
  loading = false,
  centerPath,
  activityPath,
  onMarkRead,
  onMarkAllRead,
  onRefresh,
  onClose,
}) {
  const { language, t } = useLanguage()
  const previewItems = notifications.slice(0, 6)

  return (
    <div className="w-[calc(100vw-2rem)] sm:w-96 max-w-[384px] bg-white rounded-2xl border border-[#e2e8f0] shadow-xl overflow-hidden text-left z-50">
      {/* Header */}
      <div className="px-4 py-3 bg-[#f0fdf4] border-b border-green-100 flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-black text-[#1e293b]">
            {t('common.notifications')}{' '}
            {unreadCount > 0 ? `(${unreadCount})` : ''}
          </p>
          <p className="text-[11px] text-[#166534] font-medium">
            {unreadCount > 0
              ? t('common.unreadAlerts', { count: unreadCount })
              : t('common.noUnreadAlerts')}
          </p>
        </div>

        <div className="flex items-center gap-1">
          {onRefresh && (
            <button
              type="button"
              onClick={() => onRefresh()}
              title={t('common.refresh')}
              aria-label={t('common.refresh')}
              className="p-2 rounded-lg text-[#166534] hover:bg-green-100 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          {unreadCount > 0 && onMarkAllRead && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-green-200 text-xs font-bold text-[#166534] hover:bg-green-50 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{language === 'te' ? 'అన్నీ చదివాను' : 'Mark all'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Preview Items */}
      <div className="max-h-80 overflow-y-auto p-3 space-y-2.5 bg-[#f8fafc]">
        {loading && previewItems.length === 0 ? (
          <div className="py-8 text-center">
            <LoadingSpinner size="sm" label={t('common.loading')} />
          </div>
        ) : previewItems.length === 0 ? (
          <NotificationEmptyState
            title={t('notif.emptyTitle')}
            description={t('notif.emptyDesc')}
          />
        ) : (
          previewItems.map((item) => (
            <div key={item.id} onClick={onClose}>
              <NotificationCard notification={item} onMarkRead={onMarkRead} compact />
            </div>
          ))
        )}
      </div>

      {/* Footer Links */}
      <div className="px-4 py-3 bg-white border-t border-[#e2e8f0] flex items-center justify-between gap-2 text-xs">
        {activityPath ? (
          <Link
            to={activityPath}
            onClick={onClose}
            className="inline-flex items-center gap-1 font-semibold text-[#64748b] hover:text-[#166534]"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{language === 'te' ? 'చరిత్ర' : 'Activity Log'}</span>
          </Link>
        ) : (
          <span />
        )}

        {centerPath && (
          <Link
            to={centerPath}
            onClick={onClose}
            className="inline-flex items-center gap-1 font-bold text-[#166534] hover:underline"
          >
            <span>{t('common.viewAll')}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </div>
  )
}
