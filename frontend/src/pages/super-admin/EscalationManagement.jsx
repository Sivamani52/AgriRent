import { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowUpRight,
  Search,
  RotateCcw,
  CheckCircle2,
  Scale,
  X,
  Eye,
} from 'lucide-react'
import superAdminService from '../../services/superAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import DisputeDossierModal from '../../components/super-admin/DisputeDossierModal'

export default function EscalationManagement() {
  const [searchParams] = useSearchParams()
  const initialDisputeId = searchParams.get('dispute_id')

  const [disputes, setDisputes] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  const [viewMode, setViewMode] = useState('ACTIVE_ESCALATIONS') // ACTIVE_ESCALATIONS | REMANDED | RESOLVED
  const [searchTerm, setSearchTerm] = useState('')
  const [activeDossierId, setActiveDossierId] = useState(initialDisputeId || null)

  useEffect(() => {
    let isMounted = true
    superAdminService
      .getDisputesDashboard()
      .then((res) => {
        if (!isMounted) return
        setDisputes(Array.isArray(res?.data) ? res.data : [])
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load escalations:', err)
        setError(err?.message || 'Unable to load escalated disputes.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  const counts = useMemo(() => {
    return {
      active: disputes.filter((d) => d.status === 'ESCALATED_TO_SUPER_ADMIN').length,
      remanded: disputes.filter((d) => d.status === 'EVIDENCE_REQUESTED').length,
      resolved: disputes.filter((d) => d.status === 'RESOLVED' || d.status === 'CLOSED').length,
    }
  }, [disputes])

  const filteredEscalations = useMemo(() => {
    let list = disputes
    if (viewMode === 'ACTIVE_ESCALATIONS') {
      list = list.filter((d) => d.status === 'ESCALATED_TO_SUPER_ADMIN')
    } else if (viewMode === 'REMANDED') {
      list = list.filter((d) => d.status === 'EVIDENCE_REQUESTED')
    } else {
      list = list.filter((d) => d.status === 'RESOLVED' || d.status === 'CLOSED')
    }

    if (!searchTerm.trim()) return list
    const term = searchTerm.toLowerCase()
    return list.filter(
      (d) =>
        d.escalationReason?.toLowerCase().includes(term) ||
        d.disputeReason?.toLowerCase().includes(term) ||
        d.farmer?.name?.toLowerCase().includes(term) ||
        d.owner?.name?.toLowerCase().includes(term) ||
        d.assignedAreaAdmin?.name?.toLowerCase().includes(term) ||
        String(d.disputeId).includes(term) ||
        String(d.bookingId).includes(term)
    )
  }, [disputes, viewMode, searchTerm])

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Escalations & Final Adjudication
            </h1>
            <Badge variant="danger" size="sm">
              {counts.active} Awaiting Ruling
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Review cases escalated by Area Administrators, inspect evidence & checklists, remand for follow-up, or issue binding rulings.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 shadow-2xs shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Mode Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#e2e8f0]">
        <button
          type="button"
          onClick={() => setViewMode('ACTIVE_ESCALATIONS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
            viewMode === 'ACTIVE_ESCALATIONS'
              ? 'bg-[#166534] text-white'
              : 'bg-white text-[#64748b] border border-[#e2e8f0]'
          }`}
        >
          Pending Escalations ({counts.active})
        </button>
        <button
          type="button"
          onClick={() => setViewMode('REMANDED')}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
            viewMode === 'REMANDED'
              ? 'bg-[#166534] text-white'
              : 'bg-white text-[#64748b] border border-[#e2e8f0]'
          }`}
        >
          Remanded for Evidence ({counts.remanded})
        </button>
        <button
          type="button"
          onClick={() => setViewMode('RESOLVED')}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
            viewMode === 'RESOLVED'
              ? 'bg-[#166534] text-white'
              : 'bg-white text-[#64748b] border border-[#e2e8f0]'
          }`}
        >
          Resolved History ({counts.resolved})
        </button>
      </div>

      {/* Search */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by escalation ID, Area Admin, farmer, owner, or reason..."
            className="w-full pl-9 pr-8 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534]"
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
        <span className="text-xs text-[#64748b] shrink-0 font-medium">
          Showing {filteredEscalations.length} cases
        </span>
      </div>

      {/* Escalations List */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading escalated dossiers..." />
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
      ) : filteredEscalations.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <CheckCircle2 className="w-12 h-12 text-[#22c55e] mx-auto mb-2" />
          <p className="text-base font-bold text-[#1e293b]">Queue Clear</p>
          <p className="text-xs text-[#64748b]">
            No cases currently match this escalation queue tab.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEscalations.map((esc) => (
            <div
              key={esc.disputeId}
              className="bg-white p-5 rounded-3xl border border-[#e2e8f0] hover:border-[#22c55e] shadow-xs transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold">
                    <ArrowUpRight className="w-3 h-3" />
                    <span>Escalation #{esc.disputeId}</span>
                  </span>
                  <Badge
                    variant={
                      esc.status === 'RESOLVED' || esc.status === 'CLOSED'
                        ? 'success'
                        : esc.status === 'ESCALATED_TO_SUPER_ADMIN'
                        ? 'danger'
                        : 'warning'
                    }
                    size="sm"
                  >
                    {esc.status}
                  </Badge>
                  {esc.resolutionOutcome && (
                    <Badge variant="info" size="sm">
                      {esc.resolutionOutcome}
                    </Badge>
                  )}
                  <span className="text-[11px] text-[#64748b]">
                    Booking #{esc.bookingId} &bull; Amount: ₹{Number(esc.disputeAmount || 0).toLocaleString()}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-[#1e293b]">
                  {esc.disputeCategory} &mdash; {esc.equipment?.name} ({esc.equipment?.location})
                </h3>

                {esc.escalationReason && (
                  <p className="text-xs text-red-900 bg-red-50/70 border border-red-100 p-2.5 rounded-xl">
                    <strong>Escalation Reason:</strong> {esc.escalationReason}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-[#64748b]">
                  <span>
                    <strong>Area Admin:</strong> {esc.assignedAreaAdmin?.name || 'System / Unassigned'}
                  </span>
                  <span>
                    <strong>Farmer:</strong> {esc.farmer?.name}
                  </span>
                  <span>
                    <strong>Owner:</strong> {esc.owner?.name}
                  </span>
                  <span>
                    <strong>Escalated:</strong>{' '}
                    {esc.escalatedAt
                      ? new Date(esc.escalatedAt).toLocaleString()
                      : new Date(esc.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveDossierId(esc.disputeId)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                >
                  {esc.status === 'ESCALATED_TO_SUPER_ADMIN' ? (
                    <>
                      <Scale className="w-4 h-4" />
                      <span>Review & Adjudicate</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4" />
                      <span>Open Full Dossier</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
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
