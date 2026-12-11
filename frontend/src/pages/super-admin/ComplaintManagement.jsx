import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  RotateCcw,
  Eye,
  ArrowUpRight,
} from 'lucide-react'
import superAdminService from '../../services/superAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import DisputeDossierModal from '../../components/super-admin/DisputeDossierModal'
import DisputeFilters from '../../components/disputes/DisputeFilters'
import DisputeStatusBadge from '../../components/disputes/DisputeStatusBadge'

const STATUS_TABS = [
  { key: 'ALL', label: 'All Complaints' },
  { key: 'OPEN', label: 'Open' },
  { key: 'UNDER_ADMIN_REVIEW', label: 'Under Area Review' },
  { key: 'EVIDENCE_REQUESTED', label: 'Evidence Requested' },
  { key: 'ESCALATED_TO_SUPER_ADMIN', label: 'Escalated' },
  { key: 'RESOLVED', label: 'Resolved' },
  { key: 'CLOSED', label: 'Closed' },
]

export default function ComplaintManagement() {
  const [disputes, setDisputes] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  const [statusFilter, setStatusFilter] = useState('ALL')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [activeDossierId, setActiveDossierId] = useState(null)

  useEffect(() => {
    let isMounted = true
    superAdminService
      .getDisputesDashboard({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      })
      .then((res) => {
        if (!isMounted) return
        setDisputes(Array.isArray(res?.data) ? res.data : [])
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load platform complaints:', err)
        setError(err?.message || 'Unable to fetch platform complaints.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [statusFilter, refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  const filteredDisputes = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return disputes.filter((d) => {
      if (categoryFilter !== 'ALL' && d.disputeCategory !== categoryFilter) return false
      if (dateFrom && d.createdAt && new Date(d.createdAt) < new Date(dateFrom)) return false
      if (dateTo && d.createdAt && new Date(d.createdAt) > new Date(`${dateTo}T23:59:59`)) return false
      if (!term) return true
      return (
        d.disputeCategory?.toLowerCase().includes(term) ||
        d.disputeReason?.toLowerCase().includes(term) ||
        d.farmer?.name?.toLowerCase().includes(term) ||
        d.owner?.name?.toLowerCase().includes(term) ||
        d.equipment?.name?.toLowerCase().includes(term) ||
        d.equipment?.location?.toLowerCase().includes(term) ||
        String(d.disputeId).includes(term) ||
        String(d.bookingId).includes(term)
      )
    })
  }, [disputes, searchTerm, categoryFilter, dateFrom, dateTo])

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Platform Complaint & Dispute Management
            </h1>
            <Badge variant="warning" size="sm">
              {disputes.length} Cases
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Monitor complaints across all regions, review Area Admin notes & evidence, and issue binding decisions.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/super-admin/escalations"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] shadow-2xs"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Escalations Queue</span>
          </Link>
          <button
            type="button"
            onClick={handleRefresh}
            className="p-2.5 rounded-xl border border-[#e2e8f0] bg-white text-[#64748b] hover:text-[#1e293b] hover:bg-slate-50 cursor-pointer"
            title="Refresh"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filters */}
      <DisputeFilters
        statusFilter={statusFilter}
        onStatusChange={(val) => {
          setLoading(true)
          setStatusFilter(val)
        }}
        categoryFilter={categoryFilter}
        onCategoryChange={setCategoryFilter}
        dateFrom={dateFrom}
        onDateFromChange={setDateFrom}
        dateTo={dateTo}
        onDateToChange={setDateTo}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        statusTabs={STATUS_TABS}
      />

      <div className="flex justify-end text-xs text-[#64748b] font-medium -mt-2">
        Showing {filteredDisputes.length} cases
      </div>

      {/* List */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading platform complaints..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : filteredDisputes.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <AlertCircle className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1e293b]">No complaints matched</p>
          <p className="text-xs text-[#64748b]">No complaints or disputes found under this filter.</p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                  <th className="py-3.5 px-4 sm:px-5">Complaint</th>
                  <th className="py-3.5 px-4">Equipment & Booking</th>
                  <th className="py-3.5 px-4">Farmer / Owner</th>
                  <th className="py-3.5 px-4">Area Admin</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Submitted</th>
                  <th className="py-3.5 px-4 sm:px-5 text-right">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {filteredDisputes.map((d) => (
                  <tr key={d.disputeId} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 sm:px-5 max-w-[220px]">
                      <p className="font-bold text-[#1e293b]">
                        #{d.disputeId} &bull; {d.disputeCategory}
                      </p>
                      <p className="text-[11px] text-[#64748b] truncate">{d.disputeReason}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1e293b]">{d.equipment?.name}</p>
                      <p className="text-[11px] text-[#64748b]">
                        Booking #{d.bookingId} &bull; {d.equipment?.location}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-[#1e293b]">
                        <strong>F:</strong> {d.farmer?.name}
                      </p>
                      <p className="text-[#64748b]">
                        <strong>O:</strong> {d.owner?.name}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-[#64748b]">
                      {d.assignedAreaAdmin ? d.assignedAreaAdmin.name : 'Unassigned'}
                    </td>
                    <td className="py-3.5 px-4">
                      <DisputeStatusBadge status={d.status} size="sm" />
                    </td>
                    <td className="py-3.5 px-4 text-[#64748b] whitespace-nowrap">
                      {d.createdAt ? new Date(d.createdAt).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4 sm:px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setActiveDossierId(d.disputeId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f0fdf4] border border-green-200 text-[#166534] hover:bg-green-100 font-bold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Quick View</span>
                        </button>
                        <Link
                          to={`/super-admin/disputes/${d.disputeId}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#166534] text-white hover:bg-[#14532d] font-bold"
                        >
                          <span>Dossier Page</span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Composite Dossier Modal */}
      <DisputeDossierModal
        disputeId={activeDossierId}
        isOpen={Boolean(activeDossierId)}
        onClose={() => setActiveDossierId(null)}
        onUpdated={handleRefresh}
      />
    </div>
  )
}
