import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Search,
  RotateCcw,
  CheckCircle2,
  X,
  Eye,
} from 'lucide-react'
import areaAdminService from '../../services/areaAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'

export default function EscalationsManagement() {
  const [escalations, setEscalations] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    let isMounted = true
    areaAdminService
      .getRefundDisputes()
      .then((res) => {
        if (!isMounted) return
        if (res?.success && Array.isArray(res.data)) {
          // Filter cases that are escalated or have been resolved after escalation
          const escalatedCases = res.data.filter(
            (d) =>
              d.case_status === 'ESCALATED_TO_SUPER_ADMIN' ||
              d.case_status === 'RESOLVED' ||
              d.case_status === 'CLOSED'
          )
          setEscalations(escalatedCases)
        } else {
          setEscalations([])
        }
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load escalations:', err)
        setError(err?.message || 'Unable to load regional escalation queue.')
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

  const filteredEscalations = useMemo(() => {
    if (!searchTerm.trim()) return escalations
    const term = searchTerm.toLowerCase()
    return escalations.filter(
      (e) =>
        e.dispute_reason?.toLowerCase().includes(term) ||
        e.farmer_name?.toLowerCase().includes(term) ||
        e.owner_name?.toLowerCase().includes(term) ||
        e.equipment_name?.toLowerCase().includes(term) ||
        String(e.dispute_id).includes(term) ||
        String(e.booking_id).includes(term)
    )
  }, [escalations, searchTerm])

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Super Admin Escalations Queue
            </h1>
            <Badge variant="warning" size="sm">
              Level 7 Arbitration
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Track disputes and severe machinery damage claims submitted to the Super Administrator for binding adjudication.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 shadow-2xs transition-colors shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Hierarchy Info Strip */}
      <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 text-purple-950 text-xs space-y-1">
        <div className="flex items-center gap-2 font-bold text-purple-900">
          <ArrowUpRight className="w-4 h-4 text-purple-700" />
          <span>Two-Tiered Dispute Escalation Architecture</span>
        </div>
        <p className="text-[11px] text-purple-900/80 leading-relaxed">
          When field disputes involve unrecorded damage, financial refunds, or non-cooperative parties, Area Administrators escalate the investigation dossier. Super Administrators hold sole legal authority to command refunds or apply user account suspensions.
        </p>
      </div>

      {/* Search Input */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search escalations by dispute ID, machinery, farmer, or owner..."
            className="w-full pl-9 pr-4 py-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none bg-[#f8fafc]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#1e293b]"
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
          <LoadingSpinner size="md" label="Loading escalated dispute files..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : filteredEscalations.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <CheckCircle2 className="w-12 h-12 text-[#22c55e] mx-auto mb-2" />
          <p className="text-base font-bold text-[#1e293b]">No active escalations</p>
          <p className="text-xs text-[#64748b]">
            All disputes in your jurisdiction have been settled locally or none currently require Super Admin review.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredEscalations.map((e) => (
            <div
              key={e.dispute_id}
              className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-xs hover:border-purple-200 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-2 max-w-2xl min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-xs text-[#1e293b]">
                    Escalation #{e.dispute_id}
                  </span>
                  <Badge
                    variant={
                      e.case_status === 'RESOLVED'
                        ? 'success'
                        : e.case_status === 'ESCALATED_TO_SUPER_ADMIN'
                        ? 'danger'
                        : 'warning'
                    }
                    size="sm"
                  >
                    {e.case_status}
                  </Badge>
                  <span className="text-[10px] text-[#94a3b8]">
                    Booking #{e.booking_id} &bull; {e.equipment_name}
                  </span>
                </div>

                <p className="text-xs font-semibold text-[#1e293b] leading-relaxed">
                  {e.dispute_reason}
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748b]">
                  <span>
                    Claimant: <strong>{e.farmer_name}</strong>
                  </span>
                  <span>
                    Respondent: <strong>{e.owner_name}</strong>
                  </span>
                  <span>
                    Disputed Amount: <strong>₹{Number(e.payment_amount || 0).toLocaleString()}</strong>
                  </span>
                </div>

                {e.admin_notes && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-[#e2e8f0] text-[11px] text-[#64748b]">
                    <strong>Investigation Findings Forwarded:</strong> {e.admin_notes}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                <Link
                  to={`/area-admin/disputes?dispute_id=${e.dispute_id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] shadow-2xs transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Dossier</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
