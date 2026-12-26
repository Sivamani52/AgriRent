import { useState, useMemo } from 'react'
import {
  Bell,
  CheckCheck,
  RotateCcw,
  Search,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useNotifications from '../../hooks/useNotifications'
import useLanguage from '../../hooks/useLanguage'
import NotificationList from '../../components/notifications/NotificationList'
import LoadingSpinner from '../../components/common/LoadingSpinner'

const PAGE_SIZE = 12

export default function NotificationCenter() {
  const { language, t } = useLanguage()
  const {
    notifications,
    unreadCount,
    loading,
    error,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications()

  const categories = useMemo(
    () => [
      { key: 'ALL', label: language === 'te' ? 'అన్నీ' : 'All' },
      { key: 'BOOKING', label: language === 'te' ? 'బుకింగ్‌లు' : 'Bookings' },
      { key: 'PAYMENT', label: language === 'te' ? 'చెల్లింపులు' : 'Payments' },
      { key: 'REFUND', label: language === 'te' ? 'రీఫండ్‌లు' : 'Refunds' },
      { key: 'INSPECTION', label: language === 'te' ? 'తనిఖీలు' : 'Inspections' },
      { key: 'DISPUTE', label: language === 'te' ? 'ఫిర్యాదులు' : 'Disputes' },
      { key: 'EQUIPMENT', label: language === 'te' ? 'యంత్రాలు' : 'Equipment' },
    ],
    [language]
  )

  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [readFilter, setReadFilter] = useState('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return notifications.filter((n) => {
      if (categoryFilter !== 'ALL' && n.category !== categoryFilter) return false
      if (readFilter === 'UNREAD' && n.isRead) return false
      if (readFilter === 'READ' && !n.isRead) return false
      if (!q) return true
      return (
        n.title?.toLowerCase().includes(q) ||
        n.message?.toLowerCase().includes(q) ||
        String(n.referenceId || '').includes(q)
      )
    })
  }, [notifications, categoryFilter, readFilter, searchTerm])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, currentPage])

  const handleMarkAll = async () => {
    await markAllAsRead()
    toast.success(language === 'te' ? 'అన్ని సూచనలు చదివినట్లు గుర్తు పెట్టబడ్డాయి' : 'All notifications marked as read')
  }

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="p-2.5 bg-[#f0fdf4] border border-green-200 text-[#166534] rounded-xl">
              <Bell className="w-6 h-6" />
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-[#1e293b] tracking-tight">
              {t('notif.centerTitle')}
            </h1>
            {unreadCount > 0 && (
              <span className="px-3 py-1 rounded-full bg-red-600 text-white text-xs font-bold">
                {t('common.unreadAlerts', { count: unreadCount })}
              </span>
            )}
          </div>
          <p className="text-sm text-[#64748b] mt-1">{t('notif.centerSub')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#166534] text-white text-sm font-bold hover:bg-[#14532d] cursor-pointer min-h-[44px]"
            >
              <CheckCheck className="w-4 h-4" />
              <span>{t('common.markAllRead')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => refreshNotifications()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-sm font-semibold text-[#1e293b] hover:bg-slate-50 cursor-pointer min-h-[44px]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t('common.refresh')}</span>
          </button>
        </div>
      </div>

      {/* Category & Search Filters */}
      <div className="bg-white rounded-3xl border border-[#e2e8f0] p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => {
                setCategoryFilter(cat.key)
                setPage(1)
              }}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer min-h-[40px] ${
                categoryFilter === cat.key
                  ? 'bg-[#166534] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
                setPage(1)
              }}
              placeholder={language === 'te' ? 'సూచనలలో వెతకండి...' : 'Search updates...'}
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-[#166534] focus:outline-none min-h-[44px]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label={t('common.reset')}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex gap-2">
            {[
              { key: 'ALL', label: language === 'te' ? 'అన్నీ' : 'All' },
              { key: 'UNREAD', label: language === 'te' ? 'కొత్తవి' : 'Unread' },
              { key: 'READ', label: language === 'te' ? 'చదివినవి' : 'Read' },
            ].map((rf) => (
              <button
                key={rf.key}
                type="button"
                onClick={() => {
                  setReadFilter(rf.key)
                  setPage(1)
                }}
                className={`px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold cursor-pointer min-h-[44px] ${
                  readFilter === rf.key
                    ? 'bg-emerald-50 border-emerald-400 text-[#166534]'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {rf.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-sm text-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => refreshNotifications()}
            className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
          >
            {t('common.retry')}
          </button>
        </div>
      )}

      {loading && notifications.length === 0 ? (
        <div className="py-16 text-center">
          <LoadingSpinner size="md" label={t('common.loading')} />
        </div>
      ) : (
        <>
          <NotificationList notifications={paginated} onMarkRead={markAsRead} />

          {totalPages > 1 && (
            <div className="flex items-center justify-between bg-white rounded-2xl border border-slate-200 px-4 py-3 text-sm">
              <span className="text-slate-600 font-medium">
                {currentPage} / {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 bg-white disabled:opacity-40 text-xs font-bold cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{language === 'te' ? 'వెనుకకు' : 'Prev'}</span>
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 bg-white disabled:opacity-40 text-xs font-bold cursor-pointer"
                >
                  <span>{language === 'te' ? 'తర్వాత' : 'Next'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
