import { Search, X } from 'lucide-react'

const DEFAULT_STATUS_TABS = [
  { key: 'ALL', label: 'All Cases' },
  { key: 'OPEN', label: 'Open' },
  { key: 'UNDER_ADMIN_REVIEW', label: 'Under Review' },
  { key: 'EVIDENCE_REQUESTED', label: 'Evidence Requested' },
  { key: 'ESCALATED_TO_SUPER_ADMIN', label: 'Escalated' },
  { key: 'RESOLVED', label: 'Resolved' },
  { key: 'CLOSED', label: 'Closed' },
]

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'REFUND_NOT_RECEIVED', label: 'Refund Not Received' },
  { value: 'REFUND_CONFIRMATION_TIMEOUT', label: 'Refund Timeout' },
  { value: 'EQUIPMENT_DAMAGE_DISPUTE', label: 'Equipment Damage Dispute' },
]

export default function DisputeFilters({
  statusFilter,
  onStatusChange,
  categoryFilter = 'ALL',
  onCategoryChange,
  dateFrom = '',
  onDateFromChange,
  dateTo = '',
  onDateToChange,
  searchTerm = '',
  onSearchChange,
  statusTabs = DEFAULT_STATUS_TABS,
  showCategoryFilter = true,
  showDateFilter = true,
}) {
  return (
    <div className="space-y-3 text-left">
      {/* Status Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#e2e8f0] scrollbar-none">
        {statusTabs.map((tab) => {
          const active = statusFilter === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onStatusChange(tab.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#166534] text-white shadow-2xs'
                  : 'bg-white text-[#64748b] border border-[#e2e8f0] hover:bg-slate-50 hover:text-[#1e293b]'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Search + Category + Date Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`relative ${!showCategoryFilter && !showDateFilter ? 'sm:col-span-2 lg:col-span-4' : ''}`}>
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search case ID, booking ID, farmer, owner..."
            className="w-full pl-9 pr-8 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#1e293b]"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {showCategoryFilter && onCategoryChange && (
          <select
            value={categoryFilter}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
          >
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        )}

        {showDateFilter && onDateFromChange && (
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => onDateFromChange(e.target.value)}
            title="Submitted from date"
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
          />
        )}

        {showDateFilter && onDateToChange && (
          <input
            type="date"
            value={dateTo}
            onChange={(e) => onDateToChange(e.target.value)}
            title="Submitted up to date"
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
          />
        )}
      </div>
    </div>
  )
}
