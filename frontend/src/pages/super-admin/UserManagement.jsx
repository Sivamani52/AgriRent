import { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Users,
  Search,
  RotateCcw,
  Eye,
  ShieldAlert,
  Ban,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MapPin,
  Phone,
  Mail,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import superAdminService from '../../services/superAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'

const ROLE_OPTIONS = [
  { value: '', label: 'All Roles' },
  { value: 'FARMER', label: 'Farmer' },
  { value: 'OWNER', label: 'Equipment Owner' },
  { value: 'AREA_ADMIN', label: 'Area Admin' },
  { value: 'SUPER_ADMIN', label: 'Super Admin' },
]

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING', label: 'Pending OTP' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'BLOCKED', label: 'Blocked' },
]

export default function UserManagement() {
  const { user: currentUser } = useAuth()
  const [searchParams] = useSearchParams()
  const initialRole = searchParams.get('role') || ''

  const [users, setUsers] = useState([])
  const [locations, setLocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  // Filters & Pagination
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState(initialRole)
  const [statusFilter, setStatusFilter] = useState('')
  const [locationFilter, setLocationFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 })

  // Details + Audit History Modal
  const [selectedUser, setSelectedUser] = useState(null)
  const [auditData, setAuditData] = useState(null)
  const [auditLoading, setAuditLoading] = useState(false)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)

  // Account Action Confirmation Modal
  const [actionTarget, setActionTarget] = useState(null)
  const [actionType, setActionType] = useState('SUSPEND') // WARN | SUSPEND | BLOCK | REACTIVATE
  const [actionReason, setActionReason] = useState('')
  const [durationDays, setDurationDays] = useState(7)
  const [isExecutingAction, setIsExecutingAction] = useState(false)

  // Load locations once for display and filtering
  useEffect(() => {
    let isMounted = true
    superAdminService
      .getLocations({ limit: 200 })
      .then((res) => {
        if (isMounted && res?.success && Array.isArray(res.data)) {
          setLocations(res.data)
        }
      })
      .catch(() => {})
    return () => {
      isMounted = false
    }
  }, [])

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchTerm])

  // Fetch users
  useEffect(() => {
    let isMounted = true
    const numericIdQuery = /^\d+$/.test(debouncedSearch.trim())

    superAdminService
      .getUsers({
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        search: numericIdQuery ? undefined : debouncedSearch.trim() || undefined,
        page,
        limit: locationFilter || numericIdQuery ? 100 : 25,
      })
      .then((res) => {
        if (!isMounted) return
        if (res?.success && Array.isArray(res.data)) {
          setUsers(res.data)
          if (res.pagination) {
            setPagination(res.pagination)
          }
        } else {
          setUsers([])
        }
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load users:', err)
        setError(err?.message || 'Unable to load platform users.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [roleFilter, statusFilter, debouncedSearch, page, locationFilter, refreshTrigger])

  const locationMap = useMemo(() => {
    const map = new Map()
    locations.forEach((l) => map.set(Number(l.id), l))
    return map
  }, [locations])

  const formatLocation = (locId) => {
    if (!locId) return 'Not Assigned'
    const loc = locationMap.get(Number(locId))
    if (!loc) return `Location #${locId}`
    return [loc.village, loc.mandal, loc.district].filter(Boolean).join(', ')
  }

  // Client-side location + numeric ID filtering when needed
  const visibleUsers = useMemo(() => {
    let list = users
    const trimmed = debouncedSearch.trim()
    if (/^\d+$/.test(trimmed)) {
      list = list.filter(
        (u) =>
          String(u.id) === trimmed ||
          u.phone?.includes(trimmed) ||
          u.full_name?.includes(trimmed)
      )
    }
    if (locationFilter) {
      list = list.filter((u) => String(u.location_id) === String(locationFilter))
    }
    return list
  }, [users, debouncedSearch, locationFilter])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  const handleOpenDetails = async (u) => {
    setSelectedUser(u)
    setIsDetailsOpen(true)
    setAuditLoading(true)
    setAuditData(null)

    try {
      const res = await superAdminService.getUserAuditHistory(u.id)
      if (res?.success && res.data) {
        setAuditData(res.data)
      }
    } catch {
      setAuditData(null)
    } finally {
      setAuditLoading(false)
    }
  }

  const openActionModal = (u, type) => {
    setActionTarget(u)
    setActionType(type)
    setActionReason('')
    setDurationDays(7)
  }

  const handleConfirmAccountAction = async (e) => {
    e.preventDefault()
    if (!actionTarget) return

    if (!actionReason.trim()) {
      toast.error('Please enter a justification reason for this account action.')
      return
    }

    try {
      setIsExecutingAction(true)
      const payload = {
        actionType,
        reason: actionReason.trim(),
        durationDays: actionType === 'SUSPEND' ? Number(durationDays) || 7 : undefined,
      }

      const res = await superAdminService.executeUserAccountAction(actionTarget.id, payload)
      if (res?.success) {
        toast.success(res.message || `Account action '${actionType}' applied successfully.`)
        setActionTarget(null)
        setActionReason('')
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Account action failed.')
      }
    } catch (err) {
      console.error('Account action error:', err)
      toast.error(err?.message || 'Unable to execute account action.')
    } finally {
      setIsExecutingAction(false)
    }
  }

  const statusBadgeVariant = (status) => {
    switch (status) {
      case 'ACTIVE':
        return 'success'
      case 'SUSPENDED':
      case 'PENDING':
        return 'warning'
      case 'BLOCKED':
        return 'danger'
      default:
        return 'neutral'
    }
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Platform User Management
            </h1>
            <Badge variant="success" size="sm">
              {pagination.total} Users
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Monitor accounts across all roles, review disciplinary audit trails, and execute suspensions or blocks.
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

      {/* Authority Notice */}
      <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Super Admin Final Authority:</strong> Only Super Administrators can warn, temporarily suspend, permanently block, or reactivate user accounts. Super Admin accounts cannot be suspended or modified, and roles cannot be altered from user administration.
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search name, email, phone, or ID..."
            className="w-full pl-9 pr-8 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#1e293b]"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <select
          value={roleFilter}
          onChange={(e) => {
            setLoading(true)
            setRoleFilter(e.target.value)
            setPage(1)
          }}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
        >
          {ROLE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setLoading(true)
            setStatusFilter(e.target.value)
            setPage(1)
          }}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
        >
          <option value="">All Locations</option>
          {locations.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {[loc.village, loc.mandal, loc.district].filter(Boolean).join(', ')}
            </option>
          ))}
        </select>
      </div>

      {/* Users Table */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading platform users..." />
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
      ) : visibleUsers.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <Users className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1e293b]">No matching users found</p>
          <p className="text-xs text-[#64748b]">
            Try clearing or adjusting your role, status, location, or search filters.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs overflow-hidden">
          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-[#e2e8f0]">
            {visibleUsers.map((u) => {
              const isProtected =
                u.role === 'SUPER_ADMIN' || Number(u.id) === Number(currentUser?.id)
              return (
                <div key={`mu-${u.id}`} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-[#1e293b] truncate">{u.full_name}</p>
                      <p className="text-[11px] text-[#64748b]">User #{u.id} &bull; {u.role}</p>
                    </div>
                    <Badge variant={statusBadgeVariant(u.status)} size="sm">{u.status}</Badge>
                  </div>
                  <p className="text-[#1e293b] truncate">{u.email}</p>
                  <p className="text-[#64748b]">{u.phone || 'N/A'} &bull; {formatLocation(u.location_id)}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenDetails(u)}
                      className="px-3 py-2 rounded-xl border border-[#e2e8f0] text-[#1e293b] font-semibold"
                    >
                      Details
                    </button>
                    {!isProtected && u.status !== 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => openActionModal(u, 'REACTIVATE')}
                        className="px-3 py-2 rounded-xl bg-[#f0fdf4] border border-green-200 text-[#166534] font-bold"
                      >
                        Reactivate
                      </button>
                    )}
                    {!isProtected && u.status !== 'SUSPENDED' && u.status !== 'BLOCKED' && (
                      <button
                        type="button"
                        onClick={() => openActionModal(u, 'SUSPEND')}
                        className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold"
                      >
                        Suspend
                      </button>
                    )}
                    {!isProtected && u.status !== 'BLOCKED' && (
                      <button
                        type="button"
                        onClick={() => openActionModal(u, 'BLOCK')}
                        className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold"
                      >
                        Block
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                  <th className="py-3.5 px-4 sm:px-5">ID & Name</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Registered</th>
                  <th className="py-3.5 px-4 sm:px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {visibleUsers.map((u) => {
                  const isProtected =
                    u.role === 'SUPER_ADMIN' || Number(u.id) === Number(currentUser?.id)
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4 sm:px-5">
                        <p className="font-bold text-[#1e293b]">{u.full_name}</p>
                        <p className="text-[11px] text-[#64748b]">User #{u.id}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-[#1e293b] font-medium">{u.email}</p>
                        <p className="text-[11px] text-[#64748b]">{u.phone || 'N/A'}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant="neutral" size="sm">
                          {u.role}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-[#64748b] max-w-[180px] truncate">
                        {formatLocation(u.location_id)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col items-start gap-1">
                          <Badge variant={statusBadgeVariant(u.status)} size="sm">
                            {u.status}
                          </Badge>
                          {Number(u.warning_count) > 0 && (
                            <span className="text-[10px] font-bold text-amber-700">
                              {u.warning_count} warning(s)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#64748b] whitespace-nowrap">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="py-3.5 px-4 sm:px-5 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] text-[#1e293b] hover:bg-slate-100 font-semibold cursor-pointer"
                            title="Inspect user profile & audit history"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Details</span>
                          </button>

                          {!isProtected && u.status !== 'ACTIVE' && (
                            <button
                              type="button"
                              onClick={() => openActionModal(u, 'REACTIVATE')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f0fdf4] border border-green-200 text-[#166534] hover:bg-green-100 font-bold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Reactivate</span>
                            </button>
                          )}

                          {!isProtected && u.status !== 'SUSPENDED' && u.status !== 'BLOCKED' && (
                            <button
                              type="button"
                              onClick={() => openActionModal(u, 'SUSPEND')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 font-bold cursor-pointer"
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>Suspend</span>
                            </button>
                          )}

                          {!isProtected && u.status !== 'BLOCKED' && (
                            <button
                              type="button"
                              onClick={() => openActionModal(u, 'BLOCK')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 font-bold cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Block</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="px-5 py-3.5 border-t border-[#e2e8f0] flex items-center justify-between text-xs bg-slate-50/50">
              <span className="text-[#64748b] font-medium">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setLoading(true)
                    setPage((p) => Math.max(1, p - 1))
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#e2e8f0] bg-white text-[#1e293b] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => {
                    setLoading(true)
                    setPage((p) => p + 1)
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#e2e8f0] bg-white text-[#1e293b] disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* User Details & Audit History Modal */}
      <Modal
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        title={selectedUser ? `User Profile • #${selectedUser.id} ${selectedUser.full_name}` : 'User Details'}
        size="lg"
      >
        {selectedUser && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0]">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#64748b] uppercase">Account Identity</p>
                <p className="font-bold text-sm text-[#1e293b]">{selectedUser.full_name}</p>
                <p className="flex items-center gap-1.5 text-[#64748b]">
                  <Mail className="w-3.5 h-3.5" />
                  <span>{selectedUser.email}</span>
                </p>
                <p className="flex items-center gap-1.5 text-[#64748b]">
                  <Phone className="w-3.5 h-3.5" />
                  <span>{selectedUser.phone || 'N/A'}</span>
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#64748b] uppercase">Role & Status</p>
                <div className="flex items-center gap-2">
                  <Badge variant="neutral" size="sm">
                    {selectedUser.role}
                  </Badge>
                  <Badge variant={statusBadgeVariant(selectedUser.status)} size="sm">
                    {selectedUser.status}
                  </Badge>
                </div>
                <p className="flex items-center gap-1.5 text-[#64748b]">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{formatLocation(selectedUser.location_id)}</span>
                </p>
                <p className="text-[11px] text-[#64748b]">
                  Registered:{' '}
                  {selectedUser.created_at
                    ? new Date(selectedUser.created_at).toLocaleString()
                    : 'N/A'}
                </p>
              </div>
            </div>

            {selectedUser.role !== 'SUPER_ADMIN' &&
              Number(selectedUser.id) !== Number(currentUser?.id) && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsDetailsOpen(false)
                      openActionModal(selectedUser, 'WARN')
                    }}
                    className="px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 font-bold hover:bg-amber-100 cursor-pointer"
                  >
                    Issue Warning
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsDetailsOpen(false)
                      openActionModal(selectedUser, 'SUSPEND')
                    }}
                    className="px-3 py-2 rounded-xl border border-orange-200 bg-orange-50 text-orange-800 font-bold hover:bg-orange-100 cursor-pointer"
                  >
                    Suspend Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsDetailsOpen(false)
                      openActionModal(selectedUser, 'BLOCK')
                    }}
                    className="px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 font-bold hover:bg-red-100 cursor-pointer"
                  >
                    Block Permanently
                  </button>
                  {selectedUser.status !== 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsDetailsOpen(false)
                        openActionModal(selectedUser, 'REACTIVATE')
                      }}
                      className="px-3 py-2 rounded-xl border border-green-200 bg-[#f0fdf4] text-[#166534] font-bold hover:bg-green-100 cursor-pointer"
                    >
                      Reactivate Account
                    </button>
                  )}
                </div>
              )}

            {/* Disciplinary & Dispute Audit Trail */}
            <div className="space-y-2.5">
              <h4 className="font-bold text-sm text-[#1e293b]">
                Disciplinary & Dispute Audit Trail
              </h4>
              {auditLoading ? (
                <div className="p-6 text-center">
                  <LoadingSpinner size="sm" label="Loading audit history..." />
                </div>
              ) : auditData?.auditHistory?.length > 0 ? (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {auditData.auditHistory.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl border border-[#e2e8f0] bg-white space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#1e293b]">{log.action_type}</span>
                        <span className="text-[10px] text-[#64748b]">
                          {new Date(log.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748b] break-words">
                        By {log.performed_by_name} ({log.performed_by_role}): {log.details}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="p-4 rounded-xl bg-slate-50 border border-[#e2e8f0] text-[#64748b] text-center">
                  Zero disciplinary warnings, suspensions, or dispute records on file.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Account Action Confirmation Dialog */}
      <Modal
        isOpen={Boolean(actionTarget)}
        onClose={() => !isExecutingAction && setActionTarget(null)}
        title={`Confirm Account ${actionType}`}
        size="sm"
      >
        {actionTarget && (
          <form onSubmit={handleConfirmAccountAction} className="space-y-4 text-xs">
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Target: {actionTarget.full_name} ({actionTarget.role})
                </p>
                <p className="text-[11px] mt-0.5">
                  Action <strong>{actionType}</strong> will be recorded in the immutable audit trail and emailed to {actionTarget.email}.
                </p>
              </div>
            </div>

            {actionType === 'SUSPEND' && (
              <div className="space-y-1">
                <label className="block font-bold text-[#1e293b]">
                  Suspension Duration (Days) *
                </label>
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
              <label className="block font-bold text-[#1e293b]">
                Justification Reason *
              </label>
              <textarea
                rows={3}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="State the administrative justification or dispute finding..."
                className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                disabled={isExecutingAction}
                onClick={() => setActionTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isExecutingAction || !actionReason.trim()}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-50 ${
                  actionType === 'BLOCK'
                    ? 'bg-red-600 hover:bg-red-700'
                    : actionType === 'REACTIVATE'
                    ? 'bg-[#166534] hover:bg-[#14532d]'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {isExecutingAction ? 'Applying...' : `Confirm ${actionType}`}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
