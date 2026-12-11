import { useState, useMemo } from 'react'
import {
  Bell,
  CheckCheck,
  RotateCcw,
  Search,
  MailCheck,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useNotifications from '../../hooks/useNotifications'
import NotificationList from '../../components/notifications/NotificationList'
import LoadingSpinner from '../../components/common/LoadingSpinner'

const CATEGORIES = [
  { key: 'ALL', label: 'All Alerts' },
  { key: 'BOOKING', label: 'Bookings' },
  { key: 'PAYMENT', label: 'Payments' },
  { key: 'REFUND', label: 'Refunds' },
  { key: 'INSPECTION', label: 'Inspections' },
  { key: 'DISPUTE', label: 'Disputes' },
  { key: 'EQUIPMENT', label: 'Equipment' },
]

const PAGE_SIZE = 12

export default function NotificationCenter() {
  const {
    notifications,
    unreadCount,
    loading,
    error,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications()

  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [readFilter, setReadFilter] = useState('ALL') // ALL | UNREAD | READ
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

  const handleMarkAll = () => {
    markAllAsRead()
    toast.success('All notifications marked as read')
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-[#f0fdf4] border border-green-200 text-[#166534] rounded-xl">
              <Bell className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Notification Centre
            </h1>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-white text-xs font-bold">
                {unreadCount} Unread
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Live account alerts derived from your authorized bookings, payments, refunds, inspections, and disputes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Mark All Read</span>
            </button>
          )}
          <button
            type="button"
            onClick={refreshNotifications}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Brevo & Read-State Transparency Strip */}
      <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs flex items-start gap-2.5">
        <MailCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Brevo Email Primary Channel:</strong> Transactional alerts (OTP, bookings, advance verification, refunds, handover/return inspections, and dispute decisions) are dispatched automatically via Brevo to your registered email address. Read/unread indicators below are synchronized per user account in your browser because no separate server-side notifications table is stored in MySQL.
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#e2e8f0] scrollbar-none">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => {
                setCategoryFilter(c.key)
                setPage(1)
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                categoryFilter === c.key
                  ? 'bg-[#166534] text-white shadow-2xs'
                  : 'bg-white text-[#64748b] border border-[#e2e8f0] hover:bg-slate-50 hover:text-[#1e293b]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
                setPage(1)
              }}
              placeholder="Search notifications by title, booking ID, or message..."
              className="w-full pl-9 pr-8 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {[
              { key: 'ALL', label: `All (${notifications.length})` },
              { key: 'UNREAD', label: `Unread (${unreadCount})` },
              { key: 'READ', label: 'Read' },
            ].map((st) => (
              <button
                key={st.key}
                type="button"
                onClick={() => {
                  setReadFilter(st.key)
                  setPage(1)
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  readFilter === st.key
                    ? 'bg-slate-900 text-white'
                    : 'bg-[#f8fafc] border border-[#e2e8f0] text-[#64748b] hover:text-[#1e293b]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Feed */}
      {loading && notifications.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading your notifications..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
          <p className="text-sm font-bold">{error}</p>
          <button
            type="button"
            onClick={refreshNotifications}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          <NotificationList
            notifications={paginated}
            onMarkRead={(id) => {
              markAsRead(id)
              toast.success('Notification marked as read')
            }}
            emptyTitle="No matching notifications"
            emptyDescription="No alerts matched your selected category, read filter, or search text."
          />

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-[#64748b]">
              <span>
                Page {currentPage} of {totalPages} ({filtered.length} total alerts)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#e2e8f0] bg-white text-[#1e293b] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#e2e8f0] bg-white text-[#1e293b] disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
