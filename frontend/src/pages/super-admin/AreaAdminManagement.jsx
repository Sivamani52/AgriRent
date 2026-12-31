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
  Navigation,
} from 'lucide-react'
import toast from 'react-hot-toast'
import superAdminService from '../../services/superAdminService'
import allocationService from '../../services/allocationService'
import locationService from '../../services/locationService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'
import UserAvatar from '../../components/common/UserAvatar'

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
  const [isDetectingGps, setIsDetectingGps] = useState(false)
  const [createForm, setCreateForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    location_id: '',
    state: '',
    district: '',
    mandal: '',
    village: '',
    pin_code: '',
    latitude: '',
    longitude: '',
    location_source: 'MANUAL',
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

  // Super Admin: View & Manage Area Admin Public Profile Modal
  const [pubProfileTarget, setPubProfileTarget] = useState(null)
  const [pubProfileForm, setPubProfileForm] = useState(null)
  const [pubProfileLoading, setPubProfileLoading] = useState(false)
  const [pubProfileSaving, setPubProfileSaving] = useState(false)

  const handleOpenPublicProfile = async (aa) => {
    setPubProfileTarget(aa)
    setPubProfileLoading(true)
    setPubProfileForm(null)
    try {
      const res = await allocationService.getSuperAdminAreaAdminPublicProfile(aa.area_admin_id)
      if (res?.success && res.data) {
        const d = res.data
        setPubProfileForm({
          public_name: d.publicName || '',
          official_phone: d.officialPhone || '',
          official_email: d.officialEmail || '',
          office_working_hours: d.workingHours || '',
          office_name: d.officeName || '',
          office_address: d.officeAddress || '',
          office_village: d.officeVillage || '',
          office_mandal: d.officeMandal || '',
          office_district: d.officeDistrict || '',
          office_state: d.officeState || '',
          office_pin_code: d.officePinCode || '',
          office_latitude: d.officeLatitude !== null && d.officeLatitude !== undefined ? String(d.officeLatitude) : '',
          office_longitude: d.officeLongitude !== null && d.officeLongitude !== undefined ? String(d.officeLongitude) : '',
        })
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to load public profile')
      setPubProfileTarget(null)
    } finally {
      setPubProfileLoading(false)
    }
  }

  const handleSaveSuperAdminPublicProfile = async (e) => {
    e.preventDefault()
    if (!pubProfileTarget || !pubProfileForm || pubProfileSaving) return
    setPubProfileSaving(true)
    try {
      const payload = {
        ...pubProfileForm,
        office_latitude: pubProfileForm.office_latitude.trim() ? Number(pubProfileForm.office_latitude.trim()) : null,
        office_longitude: pubProfileForm.office_longitude.trim() ? Number(pubProfileForm.office_longitude.trim()) : null,
      }
      const res = await allocationService.updateSuperAdminAreaAdminPublicProfile(
        pubProfileTarget.area_admin_id,
        payload
      )
      if (res?.success) {
        toast.success(`Public profile updated for ${pubProfileTarget.full_name}`)
        setPubProfileTarget(null)
        handleRefresh()
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to update public profile')
    } finally {
      setPubProfileSaving(false)
    }
  }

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

  const handleDetectAreaAdminGps = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser. Enter location manually.')
      return
    }
    setIsDetectingGps(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(6)
        const lng = pos.coords.longitude.toFixed(6)
        let detected = { latitude: lat, longitude: lng, location_source: 'GPS' }
        try {
          const rev = await locationService.reverseGeocode(lat, lng)
          const d = rev?.data || {}
          if (d.state) detected.state = d.state
          if (d.district) detected.district = d.district
          if (d.mandal) detected.mandal = d.mandal
          if (d.village) detected.village = d.village
          if (d.pin_code) detected.pin_code = d.pin_code
        } catch {
          // keep coords even if reverse geocoder fails
        }
        setCreateForm((prev) => ({ ...prev, ...detected }))
        setIsDetectingGps(false)
        toast.success('GPS detected! Verify address fields below.')
      },
      () => {
        setIsDetectingGps(false)
        setCreateForm((prev) => ({ ...prev, location_source: 'MANUAL' }))
        toast.error('Could not read GPS. Please select or enter location manually.')
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  const handleCreateAreaAdmin = async (e) => {
    e.preventDefault()
    const {
      full_name,
      email,
      phone,
      password,
      location_id,
      state,
      district,
      mandal,
      village,
      pin_code,
      latitude,
      longitude,
      location_source,
    } = createForm

    const hasCompleteManual = Boolean(
      state.trim() && district.trim() && mandal.trim() && village.trim() && /^\d{6}$/.test(pin_code.trim())
    )

    if (!full_name.trim() || !email.trim() || !phone.trim() || !password) {
      toast.error('Please fill name, email, mobile number, and password.')
      return
    }
    if (!location_id && !hasCompleteManual) {
      toast.error('Location is mandatory: select an Area OR enter State, District, Mandal, Village, and 6-digit PIN.')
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
        ...(location_id ? { location_id: Number(location_id) } : {}),
        ...(state.trim() ? { state: state.trim() } : {}),
        ...(district.trim() ? { district: district.trim() } : {}),
        ...(mandal.trim() ? { mandal: mandal.trim() } : {}),
        ...(village.trim() ? { village: village.trim() } : {}),
        ...(pin_code.trim() ? { pin_code: pin_code.trim() } : {}),
        ...(latitude && longitude ? { latitude: Number(latitude), longitude: Number(longitude) } : {}),
        location_source: location_source || 'MANUAL',
      })
      if (res?.success) {
        toast.success('Area Admin created and assigned successfully!')
        setIsCreateOpen(false)
        setCreateForm({
          full_name: '',
          email: '',
          phone: '',
          password: '',
          location_id: '',
          state: '',
          district: '',
          mandal: '',
          village: '',
          pin_code: '',
          latitude: '',
          longitude: '',
          location_source: 'MANUAL',
        })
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
                      <div className="flex items-center gap-2.5">
                        <UserAvatar user={aa} size="sm" />
                        <div>
                          <p className="font-bold text-[#1e293b]">{aa.full_name}</p>
                          <p className="text-[11px] text-[#64748b]">
                            AA #{aa.area_admin_id} &bull; User #{aa.user_id}
                          </p>
                        </div>
                      </div>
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
                          onClick={() => handleOpenPublicProfile(aa)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-[#166534] hover:bg-emerald-100 font-bold cursor-pointer"
                        >
                          <UserCog className="w-3.5 h-3.5" />
                          <span>Public Profile</span>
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
            <label className="block font-bold text-[#1e293b]">
              Assign Jurisdiction Area (Directory OR GPS / Manual below) *
            </label>
            <select
              value={createForm.location_id}
              onChange={(e) => setCreateForm({ ...createForm, location_id: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none"
            >
              <option value="">-- Select Existing Area (or use GPS / Manual below) --</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {[loc.village, loc.mandal, loc.district, loc.state].filter(Boolean).join(', ')} (ID #{loc.id})
                </option>
              ))}
            </select>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#1e293b]">GPS or Manual Location Fields</span>
              <button
                type="button"
                onClick={handleDetectAreaAdminGps}
                disabled={isDetectingGps}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[#166534] font-bold hover:bg-emerald-50 cursor-pointer"
              >
                <Navigation className="w-3 h-3" />
                <span>{isDetectingGps ? 'Detecting...' : 'Use My Current Location'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="State"
                value={createForm.state}
                onChange={(e) => setCreateForm({ ...createForm, state: e.target.value })}
                className="p-2 rounded-lg border border-slate-200 bg-white"
              />
              <input
                type="text"
                placeholder="District"
                value={createForm.district}
                onChange={(e) => setCreateForm({ ...createForm, district: e.target.value })}
                className="p-2 rounded-lg border border-slate-200 bg-white"
              />
              <input
                type="text"
                placeholder="Mandal"
                value={createForm.mandal}
                onChange={(e) => setCreateForm({ ...createForm, mandal: e.target.value })}
                className="p-2 rounded-lg border border-slate-200 bg-white"
              />
              <input
                type="text"
                placeholder="Village / Town"
                value={createForm.village}
                onChange={(e) => setCreateForm({ ...createForm, village: e.target.value })}
                className="p-2 rounded-lg border border-slate-200 bg-white"
              />
              <input
                type="text"
                maxLength={6}
                placeholder="6-digit PIN"
                value={createForm.pin_code}
                onChange={(e) => setCreateForm({ ...createForm, pin_code: e.target.value })}
                className="p-2 rounded-lg border border-slate-200 bg-white"
              />
              <div className="flex items-center justify-center rounded-lg bg-white border border-slate-200 px-2 font-bold text-[#166534]">
                {createForm.location_source}
              </div>
            </div>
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

      {/* Super Admin: View & Manage Area Admin Public Office Profile */}
      <Modal
        isOpen={Boolean(pubProfileTarget)}
        onClose={() => !pubProfileSaving && setPubProfileTarget(null)}
        title={`Public Profile & Office • ${pubProfileTarget?.full_name || 'Area Admin'}`}
        size="md"
      >
        {pubProfileLoading ? (
          <div className="py-8 text-center">
            <LoadingSpinner size="sm" label="Loading public office details..." />
          </div>
        ) : (
          pubProfileForm && (
            <form onSubmit={handleSaveSuperAdminPublicProfile} className="space-y-3 text-xs text-left">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Public Display Name</label>
                  <input
                    type="text"
                    required
                    value={pubProfileForm.public_name}
                    onChange={(e) => setPubProfileForm((p) => ({ ...p, public_name: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Official Mobile</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={pubProfileForm.official_phone}
                    onChange={(e) => setPubProfileForm((p) => ({ ...p, official_phone: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Official Email</label>
                  <input
                    type="email"
                    value={pubProfileForm.official_email}
                    onChange={(e) => setPubProfileForm((p) => ({ ...p, official_email: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Working Hours</label>
                  <input
                    type="text"
                    value={pubProfileForm.office_working_hours}
                    onChange={(e) => setPubProfileForm((p) => ({ ...p, office_working_hours: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Office Name</label>
                  <input
                    type="text"
                    value={pubProfileForm.office_name}
                    onChange={(e) => setPubProfileForm((p) => ({ ...p, office_name: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Office Street Address</label>
                  <input
                    type="text"
                    value={pubProfileForm.office_address}
                    onChange={(e) => setPubProfileForm((p) => ({ ...p, office_address: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Village / Town</label>
                  <input
                    type="text"
                    value={pubProfileForm.office_village}
                    onChange={(e) => setPubProfileForm((p) => ({ ...p, office_village: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mandal</label>
                  <input
                    type="text"
                    value={pubProfileForm.office_mandal}
                    onChange={(e) => setPubProfileForm((p) => ({ ...p, office_mandal: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">District</label>
                  <input
                    type="text"
                    value={pubProfileForm.office_district}
                    onChange={(e) => setPubProfileForm((p) => ({ ...p, office_district: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PIN Code</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={pubProfileForm.office_pin_code}
                    onChange={(e) => setPubProfileForm((p) => ({ ...p, office_pin_code: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPubProfileTarget(null)}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pubProfileSaving}
                  className="px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white font-bold cursor-pointer"
                >
                  {pubProfileSaving ? 'Saving...' : 'Save Public Profile'}
                </button>
              </div>
            </form>
          )
        )}
      </Modal>
    </div>
  )
}
