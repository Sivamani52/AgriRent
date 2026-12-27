import { useState, useEffect, useCallback } from 'react'
import {
  MapPinned,
  Users,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  UserCog,
  History,
  Settings,
  ArrowRightLeft,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useLanguage from '../../hooks/useLanguage'
import allocationService from '../../services/allocationService'

export default function AreaAdminAllocations() {
  const { t } = useLanguage()
  const [data, setData] = useState({
    maxWorkload: 25,
    areaAdmins: [],
    assignments: [],
    awaitingUsers: [],
    inactiveAdminAssignments: [],
    history: [],
  })
  const [loading, setLoading] = useState(true)
  const [workloadInput, setWorkloadInput] = useState('25')
  const [savingWorkload, setSavingWorkload] = useState(false)
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [reassignTarget, setReassignTarget] = useState(null)
  const [selectedAdminId, setSelectedAdminId] = useState('')
  const [reassignReason, setReassignReason] = useState('')
  const [reassigning, setReassigning] = useState(false)

  const loadOverview = useCallback(async () => {
    setLoading(true)
    try {
      const res = await allocationService.getSuperAdminAllocationsOverview()
      if (res?.success && res.data) {
        setData(res.data)
        setWorkloadInput(String(res.data.maxWorkload || 25))
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to load allocations overview')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadOverview()
    })
    return () => {
      active = false
    }
  }, [loadOverview])

  const handleSaveWorkload = async (e) => {
    e.preventDefault()
    if (savingWorkload) return
    const num = parseInt(workloadInput, 10)
    if (!Number.isFinite(num) || num < 1 || num > 1000) {
      toast.error('Please enter a valid workload capacity between 1 and 1000')
      return
    }
    setSavingWorkload(true)
    try {
      const res = await allocationService.updateMaxWorkload(num)
      if (res?.success) {
        toast.success(`Max workload updated to ${num}`)
        await loadOverview()
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to update workload capacity')
    } finally {
      setSavingWorkload(false)
    }
  }

  const handleTriggerAutoAssign = async (userId) => {
    try {
      const res = await allocationService.triggerAutoAssignForUser(userId)
      if (res?.success) {
        toast.success(res.message || 'Auto-assignment completed')
        await loadOverview()
      }
    } catch (err) {
      toast.error(err?.message || 'Auto-assignment failed')
    }
  }

  const openReassignModal = (row) => {
    setReassignTarget(row)
    const firstActive = data.areaAdmins.find((a) => a.status === 'ACTIVE')
    setSelectedAdminId(
      row.area_admin_id && row.assigned_admin_status === 'ACTIVE'
        ? String(row.area_admin_id)
        : firstActive
        ? String(firstActive.area_admin_id)
        : ''
    )
    setReassignReason('Manual adjustment by Super Admin')
  }

  const handleConfirmReassign = async (e) => {
    e.preventDefault()
    if (!reassignTarget || !selectedAdminId || reassigning) return
    setReassigning(true)
    try {
      const res = await allocationService.manualReassignUser(reassignTarget.user_id, {
        area_admin_id: Number(selectedAdminId),
        reason: reassignReason.trim() || 'Manual adjustment by Super Admin',
      })
      if (res?.success) {
        toast.success(res.message || 'User reassigned successfully')
        setReassignTarget(null)
        await loadOverview()
      }
    } catch (err) {
      toast.error(err?.message || 'Reassignment failed')
    } finally {
      setReassigning(false)
    }
  }

  const activeAdmins = data.areaAdmins.filter((a) => a.status === 'ACTIVE')

  const filteredAssignments = data.assignments.filter((row) => {
    if (roleFilter !== 'ALL' && row.user_role !== roleFilter) return false
    if (statusFilter === 'AWAITING' && row.assignment_status !== 'AWAITING_ASSIGNMENT' && row.area_admin_id) {
      return false
    }
    if (statusFilter === 'ACTIVE' && row.assignment_status !== 'ACTIVE') return false
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      const hay = `${row.full_name} ${row.phone} ${row.user_district || ''} ${row.user_village || ''} ${row.assigned_admin_name || ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] flex items-center justify-center shrink-0">
            <MapPinned className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">{t('sa.alloc.title')}</h1>
            <p className="text-xs sm:text-sm text-slate-600">{t('sa.alloc.subtitle')}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <form onSubmit={handleSaveWorkload} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2">
            <Settings className="w-4 h-4 text-[#166534] shrink-0" />
            <label htmlFor="max-workload-input" className="text-xs font-bold text-slate-700 whitespace-nowrap">
              Max Workload:
            </label>
            <input
              id="max-workload-input"
              type="number"
              min={1}
              max={1000}
              value={workloadInput}
              onChange={(e) => setWorkloadInput(e.target.value)}
              className="w-16 px-2 py-1 rounded-lg border border-slate-300 text-sm font-black text-slate-900 bg-white"
            />
            <button
              type="submit"
              disabled={savingWorkload}
              className="px-3 py-1.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold cursor-pointer"
            >
              {savingWorkload ? '...' : 'Save'}
            </button>
          </form>

          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-bold text-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t('common.refresh')}</span>
          </button>
        </div>
      </div>

      {/* Attention Alerts */}
      {(data.awaitingUsers.length > 0 || data.inactiveAdminAssignments.length > 0) && (
        <div className="bg-amber-50 border border-amber-300 rounded-3xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-950 font-black text-base">
            <AlertTriangle className="w-5 h-5 text-amber-700" />
            <span>
              Action Required: {data.awaitingUsers.length} user(s) awaiting assignment &bull;{' '}
              {data.inactiveAdminAssignments.length} assigned to inactive admin
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {data.awaitingUsers.map((u) => (
              <div
                key={u.user_id}
                className="p-3.5 rounded-2xl bg-white border border-amber-200 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900">
                    {u.full_name} ({u.user_role})
                  </p>
                  <p className="text-xs text-slate-600">
                    {[u.user_village, u.user_mandal, u.user_district].filter(Boolean).join(', ') ||
                      'No location'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTriggerAutoAssign(u.user_id)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    Retry Auto
                  </button>
                  <button
                    type="button"
                    onClick={() => openReassignModal(u)}
                    className="px-3 py-1.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold cursor-pointer"
                  >
                    Assign Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Area Admin Workload Cards */}
      <div className="space-y-3">
        <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
          <UserCog className="w-5 h-5 text-[#166534]" />
          <span>Area Admin Workloads &amp; Availability (Limit: {data.maxWorkload})</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {loading ? (
            [1, 2, 3].map((i) => <div key={i} className="h-36 rounded-2xl bg-slate-100 animate-pulse" />)
          ) : (
            data.areaAdmins.map((aa) => {
              const pct = Math.min(
                100,
                Math.round((Number(aa.assigned_users_count || 0) / Math.max(1, data.maxWorkload)) * 100)
              )
              return (
                <div
                  key={aa.area_admin_id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-900 truncate">{aa.full_name}</p>
                      <p className="text-xs text-slate-600 truncate">
                        {[aa.village, aa.mandal, aa.district].filter(Boolean).join(', ')}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border shrink-0 ${
                        aa.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-[#166534] border-emerald-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {aa.status}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold text-slate-700">
                      <span>
                        Assigned Users: {aa.assigned_users_count} / {data.maxWorkload}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          pct >= 100 ? 'bg-red-500' : pct >= 75 ? 'bg-amber-500' : 'bg-[#22c55e]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                    <span>
                      Farmers: <b>{aa.assigned_farmers_count}</b> &bull; Owners:{' '}
                      <b>{aa.assigned_owners_count}</b>
                    </span>
                    <span>
                      Open Help: <b>{aa.open_assistance_count}</b>
                    </span>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* All Assignments Table */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-[#166534]" />
            <span>Farmer &amp; Owner Area Admin Assignments ({filteredAssignments.length})</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800"
            >
              <option value="ALL">All Roles</option>
              <option value="FARMER">Farmers</option>
              <option value="OWNER">Owners</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Assigned</option>
              <option value="AWAITING">Awaiting Assignment</option>
            </select>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user or area..."
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500 uppercase text-[11px]">
                <th className="py-2.5 pr-3">User</th>
                <th className="py-2.5 px-3">User Location</th>
                <th className="py-2.5 px-3">Assigned Area Admin</th>
                <th className="py-2.5 px-3">Method &amp; Approx. Distance</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAssignments.map((row) => (
                <tr key={row.user_id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-3">
                    <p className="font-bold text-slate-900">{row.full_name}</p>
                    <p className="text-[11px] text-slate-500">
                      #{row.user_id} &bull; {row.user_role} &bull; {row.phone}
                    </p>
                  </td>
                  <td className="py-3 px-3 text-slate-700">
                    {[row.user_village, row.user_mandal, row.user_district]
                      .filter(Boolean)
                      .join(', ') || 'Not specified'}
                  </td>
                  <td className="py-3 px-3">
                    {row.assigned_admin_name ? (
                      <div>
                        <p className="font-bold text-[#166534]">{row.assigned_admin_name}</p>
                        <p className="text-[11px] text-slate-500">
                          {[row.admin_village, row.admin_district].filter(Boolean).join(', ')}
                        </p>
                      </div>
                    ) : (
                      <span className="text-amber-700 font-bold">Unassigned</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-slate-700">
                    <p className="font-semibold text-xs">{row.assignment_method || 'UNASSIGNED'}</p>
                    {row.assigned_distance_km !== null && row.assigned_distance_km !== undefined && (
                      <p className="text-[11px] text-slate-500">
                        ~{Number(row.assigned_distance_km)} km approx.
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        row.assignment_status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {row.assignment_status || 'AWAITING_ASSIGNMENT'}
                    </span>
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => openReassignModal(row)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-[#166534] hover:text-white text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      <span>Reassign</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Allocation History Log */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs space-y-3">
        <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
          <History className="w-5 h-5 text-[#166534]" />
          <span>Recent Allocation &amp; Reassignment History</span>
        </h2>
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {data.history.map((h) => (
            <div
              key={h.id}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-bold text-slate-900">
                  {h.user_name} ({h.user_role}) &mdash;{' '}
                  <span className="text-[#166534]">{h.action_type}</span>
                </p>
                <p className="text-slate-600">
                  {h.previous_admin_name ? `From: ${h.previous_admin_name} → ` : ''}
                  To: <b>{h.new_admin_name || 'Awaiting Assignment'}</b>
                  {h.distance_km !== null && h.distance_km !== undefined
                    ? ` (~${Number(h.distance_km)} km approx.)`
                    : ''}
                  {h.reason ? ` — ${h.reason}` : ''}
                </p>
              </div>
              <span className="text-[11px] text-slate-500 shrink-0">
                {new Date(h.created_at).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Manual Reassign Modal */}
      {reassignTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-lg font-black text-slate-900">
              Reassign {reassignTarget.full_name}
            </h3>
            <p className="text-xs text-slate-600">
              Select an active Area Admin to support this {reassignTarget.user_role.toLowerCase()}.
            </p>
            <form onSubmit={handleConfirmReassign} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Target Active Area Admin
                </label>
                <select
                  required
                  value={selectedAdminId}
                  onChange={(e) => setSelectedAdminId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold text-slate-900"
                >
                  {activeAdmins.map((a) => (
                    <option key={a.area_admin_id} value={String(a.area_admin_id)}>
                      {a.full_name} ({a.district}) &bull; {a.assigned_users_count}/
                      {data.maxWorkload}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">Reason</label>
                <input
                  type="text"
                  value={reassignReason}
                  onChange={(e) => setReassignReason(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReassignTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={reassigning}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-sm font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{reassigning ? 'Saving...' : 'Confirm Assignment'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
