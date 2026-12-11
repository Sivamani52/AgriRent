import { useState, useEffect, useMemo } from 'react'
import {
  UserCog,
  Plus,
  MapPin,
  Phone,
  Mail,
  RotateCcw,
  Eye,
  CheckCircle2,
  Ban,
  Clock,
  ShieldAlert,
  Search,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import superAdminService from '../../services/superAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'

export default function AreaAdminManagement() {
  const [areaAdmins, setAreaAdmins] = useState([])
  const [locations, setLocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [locationFilter, setLocationFilter] = useState('')

  // Create Area Admin Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    location_id: '',
  })
  const [isCreating, setIsCreating] = useState(false)

  // Reassign Location Modal
  const [reassignTarget, setReassignTarget] = useState(null)
  const [newLocationId, setNewLocationId] = useState('')
  const [isUpdatingLoc, setIsUpdatingLoc] = useState(false)

  // Details & Audit Modal
  const [detailsTarget, setDetailsTarget] = useState(null)
  const [auditHistory, setAuditHistory] = useState([])
  const [auditLoading, setAuditLoading] = useState(false)

  // Status Action Modal (Activate / Suspend / Block)
  const [statusTarget, setStatusTarget] = useState(null)
  const [statusActionType, setStatusActionType] = useState('SUSPEND')
  const [statusReason, setStatusReason] = useState('')
  const [durationDays, setDurationDays] = useState(7)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

  useEffect(() => {
    let isMounted = true
    Promise.all([
      superAdminService.getAreaAdmins({
        status: statusFilter || undefined,
        location_id: locationFilter || undefined,
      }),
      superAdminService.getLocations({ limit: 200 }).catch(() => ({ data: [] })),
    ])
      .then(([aaRes, locRes]) => {
        if (!isMounted) return
        setAreaAdmins(Array.isArray(aaRes?.data) ? aaRes.data : [])
        setLocations(Array.isArray(locRes?.data) ? locRes.data : [])
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load Area Admins:', err)
        setError(err?.message || 'Unable to load Area Administrators.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [statusFilter, locationFilter, refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  const filteredAdmins = useMemo(() => {
    if (!searchTerm.trim()) return areaAdmins
    const term = searchTerm.toLowerCase()
    return areaAdmins.filter(
      (a) =>
        a.full_name?.toLowerCase().includes(term) ||
        a.email?.toLowerCase().includes(term) ||
        a.phone?.includes(term) ||
        a.district?.toLowerCase().includes(term) ||
        a.mandal?.toLowerCase().includes(term) ||
        String(a.area_admin_id).includes(term)
    )
  }, [areaAdmins, searchTerm])

  const handleCreateAreaAdmin = async (e) => {
    e.preventDefault()
    const { full_name, email, phone, password, location_id } = createForm

    if (!full_name.trim() || !email.trim() || !phone.trim() || !password || !location_id) {
      toast.error('Please fill all required fields.')
      return
    }
    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      toast.error('Please enter a valid 10-digit Indian mobile number starting with 6-9.')
      return
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(password)) {
      toast.error('Password must be 8+ chars with uppercase, lowercase, and a digit.')
      return
    }

    try {
      setIsCreating(true)
      const res = await superAdminService.createAreaAdmin({
        full_name: full_name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        location_id: Number(location_id),
      })
      if (res?.success) {
        toast.success('Area Admin created and assigned successfully!')
        setIsCreateOpen(false)
        setCreateForm({ full_name: '', email: '', phone: '', password: '', location_id: '' })
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Failed to create Area Admin.')
      }
    } catch (err) {
      console.error('Create Area Admin error:', err)
      toast.error(err?.message || 'Unable to create Area Admin account.')
    } finally {
      setIsCreating(false)
    }
  }

  const handleReassignLocation = async (e) => {
    e.preventDefault()
    if (!reassignTarget || !newLocationId) return

    try {
      setIsUpdatingLoc(true)
      const res = await superAdminService.updateAreaAdminLocation(
        reassignTarget.area_admin_id,
        newLocationId
      )
      if (res?.success) {
        toast.success(`Updated area assignment for ${reassignTarget.full_name}`)
        setReassignTarget(null)
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Failed to update location.')
      }
    } catch (err) {
      console.error('Reassign location error:', err)
      toast.error(err?.message || 'Failed to update assigned area.')
    } finally {
      setIsUpdatingLoc(false)
    }
  }

  const handleOpenDetails = async (aa) => {
    setDetailsTarget(aa)
    setAuditLoading(true)
    setAuditHistory([])
    try {
      const res = await superAdminService.getUserAuditHistory(aa.user_id)
      if (res?.success && res.data?.auditHistory) {
        setAuditHistory(res.data.auditHistory)
      }
    } catch {
      setAuditHistory([])
    } finally {
      setAuditLoading(false)
    }
  }

  const handleConfirmStatusAction = async (e) => {
    e.preventDefault()
    if (!statusTarget || !statusReason.trim()) {
      toast.error('Please enter a justification reason.')
      return
    }

    try {
      setIsUpdatingStatus(true)
      const res = await superAdminService.executeUserAccountAction(statusTarget.user_id, {
        actionType: statusActionType,
        reason: statusReason.trim(),
        durationDays: statusActionType === 'SUSPEND' ? Number(durationDays) || 7 : undefined,
      })
      if (res?.success) {
        toast.success(res.message || 'Area Admin status updated.')
        setStatusTarget(null)
        setStatusReason('')
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Failed to update status.')
      }
    } catch (err) {
      console.error('Area Admin status error:', err)
      toast.error(err?.message || 'Unable to execute status update.')
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Area Admin Management
            </h1>
            <Badge variant="success" size="sm">
              {areaAdmins.length} Admins
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Provision regional Area Administrators, assign districts/mandals, and govern admin account status.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Area Admin</span>
          </button>
        </div>
      </div>

      {/* Governance Notice */}
      <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Role Provisioning Rules:</strong> Area Admins can only be provisioned by a Super Admin via authenticated routes. Super Admins can reassign Area Admin jurisdictions and activate, suspend, or block Area Admin accounts. (Personal details like name/email are managed by the account holder via their profile.)
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, email, phone, or area..."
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

        <select
          value={locationFilter}
          onChange={(e) => {
            setLoading(true)
            setLocationFilter(e.target.value)
          }}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
        >
          <option value="">All Assigned Areas</option>
          {locations.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {[loc.village, loc.mandal, loc.district].filter(Boolean).join(', ')}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setLoading(true)
            setStatusFilter(e.target.value)
          }}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="BLOCKED">Blocked</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading Area Administrators..." />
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
      ) : filteredAdmins.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <UserCog className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1e293b]">No Area Admins found</p>
          <p className="text-xs text-[#64748b]">
            Click "Create Area Admin" to assign an administrator to a region.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                  <th className="py-3.5 px-4 sm:px-5">Area Admin</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Assigned Area</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Created</th>
                  <th className="py-3.5 px-4 sm:px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {filteredAdmins.map((aa) => (
                  <tr key={aa.area_admin_id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 sm:px-5">
                      <p className="font-bold text-[#1e293b]">{aa.full_name}</p>
                      <p className="text-[11px] text-[#64748b]">
                        AA #{aa.area_admin_id} &bull; User #{aa.user_id}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-[#1e293b] font-medium">{aa.email}</p>
                      <p className="text-[11px] text-[#64748b]">{aa.phone}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#166534]">
                        {[aa.mandal, aa.district].filter(Boolean).join(', ')}
                      </p>
                      <p className="text-[11px] text-[#64748b]">
                        {[aa.village, aa.state].filter(Boolean).join(', ')}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          aa.status === 'ACTIVE'
                            ? 'success'
                            : aa.status === 'SUSPENDED'
                            ? 'warning'
                            : 'danger'
                        }
                        size="sm"
                      >
                        {aa.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-[#64748b] whitespace-nowrap">
                      {aa.created_at ? new Date(aa.created_at).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4 sm:px-5 text-right">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(aa)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] text-[#1e293b] hover:bg-slate-100 font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Details</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setReassignTarget(aa)
                            setNewLocationId(String(aa.location_id || ''))
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f0fdf4] border border-green-200 text-[#166534] hover:bg-green-100 font-bold cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>Change Area</span>
                        </button>

                        {aa.status === 'ACTIVE' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setStatusTarget(aa)
                              setStatusActionType('SUSPEND')
                              setStatusReason('')
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 font-bold cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>Deactivate</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setStatusTarget(aa)
                              setStatusActionType('REACTIVATE')
                              setStatusReason('')
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f0fdf4] border border-green-200 text-[#166534] hover:bg-green-100 font-bold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Activate</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Area Admin Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => !isCreating && setIsCreateOpen(false)}
        title="Provision New Area Administrator"
        size="md"
      >
        <form onSubmit={handleCreateAreaAdmin} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="block font-bold text-[#1e293b]">Full Name *</label>
            <input
              type="text"
              value={createForm.full_name}
              onChange={(e) => setCreateForm({ ...createForm, full_name: e.target.value })}
              placeholder="e.g. Ramesh Kumar"
              className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-bold text-[#1e293b]">Email Address *</label>
              <input
                type="email"
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                placeholder="admin.area@agrirent.com"
                className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#1e293b]">10-Digit Mobile *</label>
              <input
                type="tel"
                maxLength={10}
                value={createForm.phone}
                onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                placeholder="9876543210"
                className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block font-bold text-[#1e293b]">Assign Jurisdiction Area *</label>
            <select
              value={createForm.location_id}
              onChange={(e) => setCreateForm({ ...createForm, location_id: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none"
              required
            >
              <option value="">-- Select Assigned Area --</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {[loc.village, loc.mandal, loc.district, loc.state].filter(Boolean).join(', ')} (ID #{loc.id})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block font-bold text-[#1e293b]">Temporary Password *</label>
            <input
              type="password"
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              placeholder="Min 8 chars, upper, lower, and number"
              className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e2e8f0]">
            <button
              type="button"
              disabled={isCreating}
              onClick={() => setIsCreateOpen(false)}
              className="px-4 py-2 rounded-xl font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="px-5 py-2.5 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d] disabled:opacity-50 cursor-pointer"
            >
              {isCreating ? 'Creating...' : 'Create Area Admin'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reassign Location Modal */}
      <Modal
        isOpen={Boolean(reassignTarget)}
        onClose={() => !isUpdatingLoc && setReassignTarget(null)}
        title={reassignTarget ? `Assign Area • ${reassignTarget.full_name}` : 'Assign Area'}
        size="sm"
      >
        {reassignTarget && (
          <form onSubmit={handleReassignLocation} className="space-y-4 text-xs">
            <p className="text-[#64748b]">
              Current Area:{' '}
              <strong className="text-[#1e293b]">
                {[reassignTarget.village, reassignTarget.mandal, reassignTarget.district]
                  .filter(Boolean)
                  .join(', ')}
              </strong>
            </p>

            <div className="space-y-1">
              <label className="block font-bold text-[#1e293b]">New Assigned Area *</label>
              <select
                value={newLocationId}
                onChange={(e) => setNewLocationId(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                required
              >
                <option value="">-- Select Location --</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {[loc.village, loc.mandal, loc.district, loc.state].filter(Boolean).join(', ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                disabled={isUpdatingLoc}
                onClick={() => setReassignTarget(null)}
                className="px-4 py-2 rounded-xl font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdatingLoc || !newLocationId}
                className="px-4 py-2 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d] disabled:opacity-50 cursor-pointer"
              >
                {isUpdatingLoc ? 'Updating...' : 'Save Area Assignment'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Details Modal */}
      <Modal
        isOpen={Boolean(detailsTarget)}
        onClose={() => setDetailsTarget(null)}
        title={detailsTarget ? `Area Admin #${detailsTarget.area_admin_id} • ${detailsTarget.full_name}` : ''}
        size="md"
      >
        {detailsTarget && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#1e293b]">{detailsTarget.full_name}</span>
                <Badge variant={detailsTarget.status === 'ACTIVE' ? 'success' : 'warning'} size="sm">
                  {detailsTarget.status}
                </Badge>
              </div>
              <p className="flex items-center gap-1.5 text-[#64748b]">
                <Mail className="w-3.5 h-3.5" />
                <span>{detailsTarget.email}</span>
              </p>
              <p className="flex items-center gap-1.5 text-[#64748b]">
                <Phone className="w-3.5 h-3.5" />
                <span>{detailsTarget.phone}</span>
              </p>
              <p className="flex items-center gap-1.5 text-[#166534] font-semibold">
                <MapPin className="w-3.5 h-3.5" />
                <span>
                  {[
                    detailsTarget.village,
                    detailsTarget.panchayat,
                    detailsTarget.mandal,
                    detailsTarget.district,
                    detailsTarget.state,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </p>
            </div>

            {detailsTarget.status === 'ACTIVE' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const t = detailsTarget
                    setDetailsTarget(null)
                    setStatusTarget(t)
                    setStatusActionType('BLOCK')
                    setStatusReason('')
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold hover:bg-red-100 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Block Area Admin</span>
                </button>
              </div>
            )}

            <div className="space-y-2">
              <p className="font-bold text-[#1e293b]">Account Audit Trail</p>
              {auditLoading ? (
                <LoadingSpinner size="sm" label="Loading audit log..." />
              ) : auditHistory.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {auditHistory.map((log) => (
                    <div key={log.id} className="p-2.5 rounded-xl border border-[#e2e8f0]">
                      <div className="flex justify-between font-bold">
                        <span>{log.action_type}</span>
                        <span className="text-[10px] text-[#64748b]">
                          {new Date(log.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748b]">{log.details}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[#64748b] p-3 bg-slate-50 rounded-xl border border-[#e2e8f0]">
                  No account status audit events recorded.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Activate / Suspend / Block Modal */}
      <Modal
        isOpen={Boolean(statusTarget)}
        onClose={() => !isUpdatingStatus && setStatusTarget(null)}
        title={`Confirm ${statusActionType} • Area Admin`}
        size="sm"
      >
        {statusTarget && (
          <form onSubmit={handleConfirmStatusAction} className="space-y-4 text-xs">
            <p className="text-[#64748b]">
              Updating account status for <strong>{statusTarget.full_name}</strong> ({statusTarget.email}).
            </p>

            {statusActionType === 'SUSPEND' && (
              <div className="space-y-1">
                <label className="block font-bold text-[#1e293b]">Suspension Duration (Days) *</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                  required
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="block font-bold text-[#1e293b]">Reason *</label>
              <textarea
                rows={3}
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Enter justification reason..."
                className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={() => setStatusTarget(null)}
                className="px-4 py-2 rounded-xl font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdatingStatus || !statusReason.trim()}
                className={`px-4 py-2 rounded-xl font-bold text-white cursor-pointer disabled:opacity-50 ${
                  statusActionType === 'REACTIVATE'
                    ? 'bg-[#166534] hover:bg-[#14532d]'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {isUpdatingStatus ? 'Updating...' : `Confirm ${statusActionType}`}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
