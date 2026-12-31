import { useState, useEffect, useMemo } from 'react'
import {
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  MapPin,
  Building2,
  FileText,
  Mail,
  Phone,
  AlertTriangle,
  Eye,
  X,
  RotateCcw,
} from 'lucide-react'
import toast from 'react-hot-toast'
import superAdminService from '../../services/superAdminService'
import UserAvatar from '../../components/common/UserAvatar'
import Button from '../../components/common/Button'

const STATUS_TABS = [
  { key: 'ALL', label: 'All Applications' },
  { key: 'PENDING_APPROVAL', label: 'Pending Review' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
]

function StatusBadge({ status }) {
  if (status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
        <CheckCircle2 className="w-3.5 h-3.5" />
        APPROVED
      </span>
    )
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800">
        <XCircle className="w-3.5 h-3.5" />
        REJECTED
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
      <Clock className="w-3.5 h-3.5" />
      PENDING_APPROVAL
    </span>
  )
}

export default function AreaAdminApplications() {
  const [applications, setApplications] = useState([])
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 })
  const [locations, setLocations] = useState([])
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshTick, setRefreshTick] = useState(0)

  const [selectedApp, setSelectedApp] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [actionMode, setActionMode] = useState('APPROVE')
  const [submitting, setSubmitting] = useState(false)

  const [approveForm, setApproveForm] = useState({
    location_id: '',
    state: '',
    district: '',
    mandal: '',
    village: '',
    pin_code: '',
    review_notes: '',
  })

  const [rejectForm, setRejectForm] = useState({
    rejection_reason: '',
    can_reapply: true,
    review_notes: '',
  })

  useEffect(() => {
    let isMounted = true
    Promise.all([
      superAdminService.getAreaAdminApplications(),
      superAdminService.getLocations({ limit: 200 }).catch(() => ({ data: [] })),
    ])
      .then(([appRes, locRes]) => {
        if (!isMounted) return
        setApplications(Array.isArray(appRes?.data) ? appRes.data : [])
        setStats(appRes?.stats || { total: 0, pending: 0, approved: 0, rejected: 0 })
        setLocations(Array.isArray(locRes?.data) ? locRes.data : [])
      })
      .catch((err) => {
        if (!isMounted) return
        toast.error(err?.message || 'Failed to load Area Admin applications.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [refreshTick])

  const triggerRefresh = () => {
    setLoading(true)
    setRefreshTick((prev) => prev + 1)
  }

  const filteredApplications = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return applications.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false
      if (!q) return true
      const haystack = [
        item.full_name,
        item.email,
        item.phone,
        item.proposed_state,
        item.proposed_district,
        item.proposed_mandal,
        item.proposed_village,
        item.proposed_pin_code,
        item.proposed_office_address,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [applications, statusFilter, searchTerm])

  const openApplicationModal = async (appRow) => {
    setSelectedApp(appRow)
    setActionMode('APPROVE')
    setApproveForm({
      location_id: appRow.proposed_location_id ? String(appRow.proposed_location_id) : '',
      state: appRow.proposed_state || '',
      district: appRow.proposed_district || '',
      mandal: appRow.proposed_mandal || '',
      village: appRow.proposed_village || '',
      pin_code: appRow.proposed_pin_code || '',
      review_notes: '',
    })
    setRejectForm({
      rejection_reason: '',
      can_reapply: true,
      review_notes: '',
    })
    setDetailsLoading(true)
    try {
      const res = await superAdminService.getAreaAdminApplicationDetails(appRow.id)
      if (res?.success && res.data) {
        setSelectedApp(res.data)
      }
    } catch {
      // Keep summary row visible
    } finally {
      setDetailsLoading(false)
    }
  }

  const handleLocationPresetChange = (locId) => {
    const picked = locations.find((l) => String(l.id) === String(locId))
    setApproveForm((prev) => ({
      ...prev,
      location_id: locId,
      ...(picked
        ? {
            state: picked.state || prev.state,
            district: picked.district || prev.district,
            mandal: picked.mandal || prev.mandal,
            village: picked.village || prev.village,
            pin_code: picked.pin_code ? String(picked.pin_code) : prev.pin_code,
          }
        : {}),
    }))
  }

  const handleApproveSubmit = async (e) => {
    e.preventDefault()
    if (!selectedApp || submitting) return

    setSubmitting(true)
    try {
      const payload = {
        review_notes: approveForm.review_notes || undefined,
      }
      if (approveForm.location_id) {
        payload.location_id = Number(approveForm.location_id)
      }
      if (approveForm.state?.trim()) payload.state = approveForm.state.trim()
      if (approveForm.district?.trim()) payload.district = approveForm.district.trim()
      if (approveForm.mandal?.trim()) payload.mandal = approveForm.mandal.trim()
      if (approveForm.village?.trim()) payload.village = approveForm.village.trim()
      if (approveForm.pin_code?.trim()) payload.pin_code = approveForm.pin_code.trim()

      const res = await superAdminService.approveAreaAdminApplication(selectedApp.id, payload)
      toast.success(res?.message || 'Area Admin application approved!')
      setSelectedApp(null)
      triggerRefresh()
    } catch (err) {
      toast.error(err?.message || 'Failed to approve application.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRejectSubmit = async (e) => {
    e.preventDefault()
    if (!selectedApp || submitting) return
    const reason = rejectForm.rejection_reason.trim()
    if (reason.length < 5) {
      toast.error('Please enter a rejection reason of at least 5 characters.')
      return
    }

    setSubmitting(true)
    try {
      const res = await superAdminService.rejectAreaAdminApplication(selectedApp.id, {
        rejection_reason: reason,
        can_reapply: Boolean(rejectForm.can_reapply),
        review_notes: rejectForm.review_notes.trim() || undefined,
      })
      toast.success(res?.message || 'Application rejected and applicant notified.')
      setSelectedApp(null)
      triggerRefresh()
    } catch (err) {
      toast.error(err?.message || 'Failed to reject application.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#1e293b] flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#166534]" />
            <span>AREA ADMIN APPLICATIONS</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Review self-registered Area Admin applicants, verify proposed jurisdictions, and approve or reject activation.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={triggerRefresh}
          isLoading={loading}
          icon={RotateCcw}
        >
          Refresh Queue
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-[#64748b]">Total Applications</p>
          <p className="text-2xl font-black text-[#1e293b] mt-1">{stats.total}</p>
        </div>
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-4">
          <p className="text-xs font-semibold text-amber-800">Pending Applications</p>
          <p className="text-2xl font-black text-amber-900 mt-1">{stats.pending}</p>
        </div>
        <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-4">
          <p className="text-xs font-semibold text-emerald-800">Approved Applications</p>
          <p className="text-2xl font-black text-emerald-900 mt-1">{stats.approved}</p>
        </div>
        <div className="bg-red-50 rounded-2xl border border-red-200 p-4">
          <p className="text-xs font-semibold text-red-800">Rejected Applications</p>
          <p className="text-2xl font-black text-red-900 mt-1">{stats.rejected}</p>
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === tab.key
                  ? 'bg-[#166534] text-white'
                  : 'bg-slate-100 text-[#475569] hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search name, email, phone, mandal..."
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#166534]"
          />
        </div>
      </div>

      {/* Applications List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#64748b]">
            Loading Area Admin applications...
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-[#1e293b]">No Matching Applications</p>
            <p className="text-xs text-[#64748b]">
              Self-registered Area Admin applications will appear here for review.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredApplications.map((appRow) => (
              <div
                key={appRow.id}
                className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col md:flex-row md:items-center md:justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <UserAvatar
                    src={appRow.profile_image_url}
                    name={appRow.full_name}
                    size="md"
                    role="AREA_ADMIN"
                  />
                  <div className="min-w-0 space-y-1 text-left">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm sm:text-base text-[#1e293b]">
                        {appRow.full_name}
                      </span>
                      <StatusBadge status={appRow.status} />
                      <span className="text-[11px] font-semibold text-[#64748b]">
                        App #{appRow.id}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        {appRow.email}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {appRow.phone}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748b]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#166534]" />
                        {[
                          appRow.proposed_village,
                          appRow.proposed_mandal,
                          appRow.proposed_district,
                          appRow.proposed_state,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                        {appRow.proposed_pin_code ? ` (${appRow.proposed_pin_code})` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {appRow.proposed_office_address}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#64748b]">
                      Submitted:{' '}
                      {appRow.submitted_at
                        ? new Date(appRow.submitted_at).toLocaleString()
                        : 'N/A'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant={appRow.status === 'PENDING_APPROVAL' ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => openApplicationModal(appRow)}
                    icon={Eye}
                  >
                    {appRow.status === 'PENDING_APPROVAL' ? 'Review Application' : 'View Details'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review / Approval Modal */}
      {selectedApp && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#166534]" />
                <h2 className="text-lg font-black text-[#1e293b]">
                  Review Application #{selectedApp.id}
                </h2>
                <StatusBadge status={selectedApp.status} />
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                aria-label="Close application modal"
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-left">
              {/* Applicant Header */}
              <div className="p-4 rounded-2xl bg-[#f8fafc] border border-slate-200 flex items-center gap-4">
                <UserAvatar
                  src={selectedApp.profile_image_url}
                  name={selectedApp.full_name}
                  size="lg"
                  role="AREA_ADMIN"
                />
                <div className="space-y-1 min-w-0">
                  <p className="text-base font-black text-[#1e293b]">{selectedApp.full_name}</p>
                  <p className="text-xs text-[#475569]">{selectedApp.email}</p>
                  <p className="text-xs text-[#475569]">Mobile: {selectedApp.phone}</p>
                  <p className="text-[11px] text-[#64748b]">
                    Submitted:{' '}
                    {selectedApp.submitted_at
                      ? new Date(selectedApp.submitted_at).toLocaleString()
                      : 'N/A'}
                  </p>
                </div>
              </div>

              {/* Proposed Area & Office */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl border border-slate-200 space-y-1">
                  <p className="font-bold uppercase tracking-wider text-[#64748b] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#166534]" />
                    Proposed Location
                  </p>
                  <p className="text-sm font-bold text-[#1e293b]">
                    {[
                      selectedApp.proposed_village,
                      selectedApp.proposed_mandal,
                      selectedApp.proposed_district,
                      selectedApp.proposed_state,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                  <p className="text-[#475569]">PIN Code: {selectedApp.proposed_pin_code}</p>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200 space-y-1">
                  <p className="font-bold uppercase tracking-wider text-[#64748b] flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[#166534]" />
                    Proposed Office Address
                  </p>
                  <p className="text-sm font-semibold text-[#1e293b]">
                    {selectedApp.proposed_office_address}
                  </p>
                </div>
              </div>

              {/* Application Reason */}
              <div className="p-3.5 rounded-2xl border border-slate-200 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748b] flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-[#166534]" />
                  Reason for Becoming an Area Admin
                </p>
                <p className="text-sm text-[#334155] leading-relaxed">
                  {selectedApp.application_reason}
                </p>
              </div>

              {/* Conflict Warning */}
              {!detailsLoading &&
                Array.isArray(selectedApp.existingActiveAdminsInJurisdiction) &&
                selectedApp.existingActiveAdminsInJurisdiction.length > 0 && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs text-amber-950">
                    <p className="font-bold flex items-center gap-1.5 text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        Jurisdiction Conflict Notice ({selectedApp.existingActiveAdminsInJurisdiction.length}{' '}
                        active Area Admin(s) already in this area)
                      </span>
                    </p>
                    <ul className="space-y-1 pl-5 list-disc">
                      {selectedApp.existingActiveAdminsInJurisdiction.map((adm) => (
                        <li key={adm.area_admin_id}>
                          <span className="font-bold">{adm.full_name}</span> — {adm.village},{' '}
                          {adm.mandal}, {adm.district} ({adm.phone})
                        </li>
                      ))}
                    </ul>
                    <p className="text-[11px] text-amber-800">
                      You may assign an adjusted jurisdiction below or approve as an additional admin for peak support.
                    </p>
                  </div>
                )}

              {/* Actions if PENDING_APPROVAL */}
              {selectedApp.status === 'PENDING_APPROVAL' ? (
                <div className="space-y-4 pt-2 border-t border-slate-200">
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setActionMode('APPROVE')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                        actionMode === 'APPROVE'
                          ? 'bg-[#166534] text-white'
                          : 'text-[#475569] hover:text-[#1e293b]'
                      }`}
                    >
                      Approve Application
                    </button>
                    <button
                      type="button"
                      onClick={() => setActionMode('REJECT')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                        actionMode === 'REJECT'
                          ? 'bg-red-600 text-white'
                          : 'text-[#475569] hover:text-[#1e293b]'
                      }`}
                    >
                      Reject Application
                    </button>
                  </div>

                  {actionMode === 'APPROVE' ? (
                    <form onSubmit={handleApproveSubmit} className="space-y-3">
                      <p className="text-xs font-bold text-[#1e293b]">
                        Assign / Confirm Approved Jurisdiction
                      </p>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#64748b] mb-1">
                          Select Existing Location Directory Entry (Optional Override)
                        </label>
                        <select
                          value={approveForm.location_id}
                          onChange={(e) => handleLocationPresetChange(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
                        >
                          <option value="">Use Applicant Proposed Location / Fields Below</option>
                          {locations.map((loc) => (
                            <option key={loc.id} value={String(loc.id)}>
                              #{loc.id} — {loc.village}, {loc.mandal}, {loc.district} ({loc.pin_code})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={approveForm.state}
                          onChange={(e) =>
                            setApproveForm((p) => ({ ...p, state: e.target.value, location_id: '' }))
                          }
                          placeholder="State"
                          className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                        />
                        <input
                          type="text"
                          value={approveForm.district}
                          onChange={(e) =>
                            setApproveForm((p) => ({
                              ...p,
                              district: e.target.value,
                              location_id: '',
                            }))
                          }
                          placeholder="District"
                          className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                        />
                        <input
                          type="text"
                          value={approveForm.mandal}
                          onChange={(e) =>
                            setApproveForm((p) => ({
                              ...p,
                              mandal: e.target.value,
                              location_id: '',
                            }))
                          }
                          placeholder="Mandal"
                          className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                        />
                        <input
                          type="text"
                          value={approveForm.village}
                          onChange={(e) =>
                            setApproveForm((p) => ({
                              ...p,
                              village: e.target.value,
                              location_id: '',
                            }))
                          }
                          placeholder="Village"
                          className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                        />
                        <input
                          type="text"
                          maxLength={6}
                          value={approveForm.pin_code}
                          onChange={(e) =>
                            setApproveForm((p) => ({
                              ...p,
                              pin_code: e.target.value,
                              location_id: '',
                            }))
                          }
                          placeholder="PIN Code"
                          className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                        />
                      </div>

                      <input
                        type="text"
                        value={approveForm.review_notes}
                        onChange={(e) =>
                          setApproveForm((p) => ({ ...p, review_notes: e.target.value }))
                        }
                        placeholder="Optional internal review notes..."
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                      />

                      <div className="flex justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedApp(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          isLoading={submitting}
                          icon={CheckCircle2}
                        >
                          APPROVE APPLICATION
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleRejectSubmit} className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#1e293b] mb-1">
                          Rejection Reason <span className="text-red-500">*</span>
                        </label>
                        <textarea
                          rows={3}
                          value={rejectForm.rejection_reason}
                          onChange={(e) =>
                            setRejectForm((p) => ({ ...p, rejection_reason: e.target.value }))
                          }
                          placeholder="Explain clearly why the application could not be approved..."
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                          required
                        />
                      </div>

                      <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rejectForm.can_reapply}
                          onChange={(e) =>
                            setRejectForm((p) => ({ ...p, can_reapply: e.target.checked }))
                          }
                          className="w-4 h-4 rounded border-slate-300 text-[#166534]"
                        />
                        <span>Allow applicant to update details and re-apply later</span>
                      </label>

                      <input
                        type="text"
                        value={rejectForm.review_notes}
                        onChange={(e) =>
                          setRejectForm((p) => ({ ...p, review_notes: e.target.value }))
                        }
                        placeholder="Optional internal audit note..."
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                      />

                      <div className="flex justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedApp(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          variant="danger"
                          size="sm"
                          isLoading={submitting}
                          icon={XCircle}
                        >
                          REJECT APPLICATION
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-[#475569]">
                  <p className="font-bold text-[#1e293b]">Review Decision Summary</p>
                  {selectedApp.reviewed_by_super_admin_name && (
                    <p>Reviewed by: {selectedApp.reviewed_by_super_admin_name}</p>
                  )}
                  {selectedApp.reviewed_at && (
                    <p>Reviewed at: {new Date(selectedApp.reviewed_at).toLocaleString()}</p>
                  )}
                  {selectedApp.status === 'APPROVED' && selectedApp.approved_district && (
                    <p className="text-emerald-800 font-semibold">
                      Approved Jurisdiction:{' '}
                      {[
                        selectedApp.approved_village,
                        selectedApp.approved_mandal,
                        selectedApp.approved_district,
                        selectedApp.approved_state,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  )}
                  {selectedApp.status === 'REJECTED' && (
                    <>
                      <p className="text-red-800 font-semibold">
                        Rejection Reason: {selectedApp.rejection_reason}
                      </p>
                      <p>
                        Re-application allowed:{' '}
                        <span className="font-bold">
                          {selectedApp.can_reapply ? 'Yes' : 'No'}
                        </span>
                      </p>
                    </>
                  )}
                  {selectedApp.review_notes && <p>Notes: {selectedApp.review_notes}</p>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
