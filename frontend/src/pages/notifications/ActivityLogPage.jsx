import { useState, useMemo } from 'react'
import { Activity, RotateCcw, Search, Info, AlertCircle, X } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import useNotifications from '../../hooks/useNotifications'
import ActivityTimeline from '../../components/notifications/ActivityTimeline'
import LoadingSpinner from '../../components/common/LoadingSpinner'

const FILTER_CATEGORIES = [
  { key: 'ALL', label: 'All Activity' },
  { key: 'BOOKING', label: 'Bookings' },
  { key: 'PAYMENT', label: 'Payments' },
  { key: 'REFUND', label: 'Refunds' },
  { key: 'INSPECTION', label: 'Inspections & Handover' },
  { key: 'DISPUTE', label: 'Disputes & Escalations' },
  { key: 'EQUIPMENT', label: 'Equipment' },
]

export default function ActivityLogPage() {
  const { user } = useAuth()
  const { notifications, loading, error, refreshNotifications } = useNotifications()

  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [searchTerm, setSearchTerm] = useState('')

  const filteredEvents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return notifications.filter((ev) => {
      if (categoryFilter !== 'ALL' && ev.category !== categoryFilter) return false
      if (!q) return true
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.message?.toLowerCase().includes(q) ||
        String(ev.referenceId || '').includes(q)
      )
    })
  }, [notifications, categoryFilter, searchTerm])

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-[#f0fdf4] border border-green-200 text-[#166534] rounded-xl">
              <Activity className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Account Activity History
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Read-only chronological trail of bookings, payments, equipment verifications, inspections, and dispute events ({user?.role}).
          </p>
        </div>

        <button
          type="button"
          onClick={refreshNotifications}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Read-only Audit Transparency Notice */}
      <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Read-Only Activity Log:</strong> Events below are derived directly from your authorized MySQL records across bookings, advance payments, inspections, equipment, and disputes. Users cannot modify or delete historical records. (Platform-wide audit logs remain accessible under Super Admin Governance.)
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#e2e8f0] scrollbar-none">
        {FILTER_CATEGORIES.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setCategoryFilter(c.key)}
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

      {/* Search */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter activity by booking ID, equipment name, or event..."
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
        <span className="text-xs text-[#64748b] font-medium shrink-0">
          {filteredEvents.length} events
        </span>
      </div>

      {loading && notifications.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Building activity timeline..." />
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
        <ActivityTimeline
          events={filteredEvents}
          emptyTitle="No activity events matched"
          emptyDescription="No historical records match your selected category or search text."
        />
      )}
    </div>
  )
}
