import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Scale,
  ArrowUpRight,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react'
import toast from 'react-hot-toast'
import areaAdminService from '../../services/areaAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'
import DisputeFilters from '../../components/disputes/DisputeFilters'
import ComplaintList from '../../components/disputes/ComplaintList'

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All Complaints' },
  { key: 'OPEN', label: 'Open' },
  { key: 'UNDER_ADMIN_REVIEW', label: 'Under Review' },
  { key: 'EVIDENCE_REQUESTED', label: 'Evidence Requested' },
  { key: 'ESCALATED_TO_SUPER_ADMIN', label: 'Escalated' },
  { key: 'RESOLVED', label: 'Resolved' },
]

export default function ComplaintsManagement() {
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  const [statusFilter, setStatusFilter] = useState('ALL')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  // Quick investigation drawer/modal
  const [selectedComplaint, setSelectedComplaint] = useState(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)

  // Investigation notes state
  const [adminNotes, setAdminNotes] = useState('')
  const [isSavingNotes, setIsSavingNotes] = useState(false)

  useEffect(() => {
    let isMounted = true
    areaAdminService
      .getRefundDisputes({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      })
      .then((res) => {
        if (!isMounted) return
        if (res?.success && Array.isArray(res.data)) {
          setComplaints(res.data)
        } else {
          setComplaints([])
        }
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load complaints:', err)
        setError(err?.message || 'Unable to fetch regional complaints and disputes.')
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

  const handleOpenDetails = (c) => {
    setSelectedComplaint(c)
    setAdminNotes(c.admin_notes || '')
    setIsDetailsOpen(true)
  }

  const handleSaveNotes = async () => {
    if (!adminNotes.trim()) {
      toast.error('Please enter investigation notes.')
      return
    }

    try {
      setIsSavingNotes(true)
      const res = await areaAdminService.updateDisputeInvestigation(
        selectedComplaint.dispute_id,
        {
          adminNotes: adminNotes.trim(),
        }
      )
      if (res?.success) {
        toast.success('Investigation notes updated successfully!')
        setIsDetailsOpen(false)
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Failed to update notes.')
      }
    } catch (err) {
      console.error('Error saving notes:', err)
      toast.error(err?.message || 'Failed to update investigation notes.')
    } finally {
      setIsSavingNotes(false)
    }
  }

  const filteredComplaints = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return complaints.filter((c) => {
      if (categoryFilter !== 'ALL' && c.dispute_category !== categoryFilter) return false
      if (dateFrom && c.created_at && new Date(c.created_at) < new Date(dateFrom)) return false
      if (dateTo && c.created_at && new Date(c.created_at) > new Date(`${dateTo}T23:59:59`)) return false
      if (!term) return true
      return (
        c.dispute_reason?.toLowerCase().includes(term) ||
        c.dispute_category?.toLowerCase().includes(term) ||
        c.farmer_name?.toLowerCase().includes(term) ||
        c.owner_name?.toLowerCase().includes(term) ||
        c.equipment_name?.toLowerCase().includes(term) ||
        String(c.dispute_id).includes(term) ||
        String(c.booking_id).includes(term)
      )
    })
  }, [complaints, searchTerm, categoryFilter, dateFrom, dateTo])

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Complaints & Regional Disputes
            </h1>
            <Badge variant="warning" size="sm">
              Area Jurisdiction
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Review reported machine condition issues, advance refund claims, and rental disputes in your area.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/area-admin/disputes"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] shadow-2xs transition-colors"
          >
            <Scale className="w-4 h-4" />
            <span>Dispute Investigation</span>
          </Link>
          <button
            type="button"
            onClick={handleRefresh}
            className="p-2.5 rounded-xl border border-[#e2e8f0] bg-white text-[#64748b] hover:text-[#1e293b] hover:bg-slate-50 transition-colors cursor-pointer"
            title="Refresh"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scope Disclaimer */}
      <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Arbitration Scope:</strong> Area Administrators investigate field evidence and submit recommendations. Final refund rulings and account disciplinary enforcement are executed exclusively by Super Administrators.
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
        statusTabs={STATUS_FILTERS}
      />

      <div className="flex justify-end text-xs text-[#64748b] font-medium -mt-2">
        Showing {filteredComplaints.length} {filteredComplaints.length === 1 ? 'case' : 'cases'}
      </div>

      {/* Complaints List */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading complaints and dispute dossiers..." />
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
      ) : (
        <ComplaintList
          cases={filteredComplaints}
          detailBasePath="/area-admin/disputes"
          onSelectCase={handleOpenDetails}
          emptyTitle="No complaints found"
          emptyDescription="There are no recorded disputes matching your criteria in this jurisdiction."
        />
      )}

      {/* Details & Notes Modal */}
      {selectedComplaint && (
        <Modal
          isOpen={isDetailsOpen}
          onClose={() => setIsDetailsOpen(false)}
          title={`Complaint Dossier #${selectedComplaint.dispute_id}`}
          size="md"
        >
          <div className="space-y-4 py-1 text-left text-xs">
            <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1">
              <span className="text-[10px] uppercase font-bold text-amber-800">
                Dispute Reason & Complaint Description
              </span>
              <p className="text-xs font-semibold text-amber-950 leading-relaxed">
                {selectedComplaint.dispute_reason}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Claimant (Farmer)</span>
                <p className="font-bold text-xs text-[#1e293b] mt-0.5">{selectedComplaint.farmer_name}</p>
                <p className="text-[11px] text-[#64748b]">{selectedComplaint.farmer_phone}</p>
              </div>

              <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Respondent (Owner)</span>
                <p className="font-bold text-xs text-[#1e293b] mt-0.5">{selectedComplaint.owner_name}</p>
                <p className="text-[11px] text-[#64748b]">{selectedComplaint.owner_phone}</p>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1e293b]">
                Area Administrator Investigation Notes
              </label>
              <textarea
                rows={3}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Record witness statements, machine condition observations, or preliminary findings..."
                className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#e2e8f0]">
              <Link
                to={`/area-admin/disputes?dispute_id=${selectedComplaint.dispute_id}`}
                className="text-xs font-bold text-[#166534] hover:underline flex items-center gap-1"
              >
                <span>Full Evidence Dossier</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsDetailsOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={isSavingNotes || !adminNotes.trim()}
                  onClick={handleSaveNotes}
                  className="px-4 py-2 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] disabled:opacity-50 cursor-pointer shadow-2xs"
                >
                  {isSavingNotes ? 'Saving...' : 'Save Notes'}
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
