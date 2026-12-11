import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Tractor,
  Search,
  RotateCcw,
  Eye,
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  Image as ImageIcon,
  X,
  Wrench,
} from 'lucide-react'
import toast from 'react-hot-toast'
import superAdminService from '../../services/superAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'

const EQUIPMENT_STATUSES = [
  'AVAILABLE',
  'BOOKED',
  'IN_USE',
  'MAINTENANCE',
  'DAMAGED',
  'UNDER_INSPECTION',
]

const VERIFICATION_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED']

export default function EquipmentManagement() {
  const [equipmentList, setEquipmentList] = useState([])
  const [locations, setLocations] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [locationFilter, setLocationFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [verificationFilter, setVerificationFilter] = useState('')

  // Details & Media Inspector Modal
  const [selectedItem, setSelectedItem] = useState(null)
  const [itemDetails, setItemDetails] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [newStatus, setNewStatus] = useState('')
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

  useEffect(() => {
    let isMounted = true
    Promise.all([
      superAdminService.getAllPlatformEquipment(),
      superAdminService.getLocations({ limit: 200 }).catch(() => ({ data: [] })),
      superAdminService.getCategories({ status: 'ACTIVE' }).catch(() => ({ data: [] })),
    ])
      .then(([eqList, locRes, catRes]) => {
        if (!isMounted) return
        setEquipmentList(Array.isArray(eqList) ? eqList : [])
        setLocations(Array.isArray(locRes?.data) ? locRes.data : [])
        setCategories(Array.isArray(catRes?.data) ? catRes.data : [])
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load platform equipment:', err)
        setError(err?.message || 'Unable to load platform equipment directory.')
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

  const locationMap = useMemo(() => {
    const map = new Map()
    locations.forEach((l) => map.set(Number(l.id), l))
    return map
  }, [locations])

  const formatLocation = (eq) => {
    if (eq.district || eq.mandal || eq.village) {
      return [eq.village, eq.mandal, eq.district, eq.state].filter(Boolean).join(', ')
    }
    const loc = locationMap.get(Number(eq.location_id))
    if (!loc) return `Location #${eq.location_id || 'N/A'}`
    return [loc.village, loc.mandal, loc.district, loc.state].filter(Boolean).join(', ')
  }

  const filteredEquipment = useMemo(() => {
    return equipmentList.filter((eq) => {
      if (categoryFilter && String(eq.category_id) !== String(categoryFilter)) return false
      if (locationFilter && String(eq.location_id) !== String(locationFilter)) return false
      if (statusFilter && eq.status !== statusFilter) return false
      if (verificationFilter && eq.verification_status !== verificationFilter) return false
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase()
        const matches =
          eq.name?.toLowerCase().includes(term) ||
          eq.owner_name?.toLowerCase().includes(term) ||
          eq.equipment_type?.toLowerCase().includes(term) ||
          eq.category_name?.toLowerCase().includes(term) ||
          String(eq.id).includes(term)
        if (!matches) return false
      }
      return true
    })
  }, [
    equipmentList,
    categoryFilter,
    locationFilter,
    statusFilter,
    verificationFilter,
    searchTerm,
  ])

  const handleOpenInspector = async (eq) => {
    setSelectedItem(eq)
    setItemDetails(eq)
    setNewStatus(eq.status || '')
    setDetailsLoading(true)

    try {
      const res = await superAdminService.getEquipmentDetails(eq.id)
      if (res?.success && res.data) {
        setItemDetails(res.data)
        setNewStatus(res.data.status || eq.status || '')
      }
    } catch {
      // Fallback to list metadata
    } finally {
      setDetailsLoading(false)
    }
  }

  const handleStatusUpdate = async () => {
    if (!itemDetails || !newStatus || newStatus === itemDetails.status) return

    try {
      setIsUpdatingStatus(true)
      const res = await superAdminService.updateEquipmentStatus(itemDetails.id, newStatus)
      if (res?.success) {
        toast.success(`Equipment status updated to ${newStatus}.`)
        setSelectedItem(null)
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Status update failed.')
      }
    } catch (err) {
      console.error('Equipment status update error:', err)
      toast.error(err?.message || 'Backend rejected this status transition.')
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const eqStatusVariant = (status) => {
    switch (status) {
      case 'AVAILABLE':
        return 'success'
      case 'BOOKED':
      case 'IN_USE':
        return 'info'
      case 'MAINTENANCE':
      case 'UNDER_INSPECTION':
        return 'warning'
      case 'DAMAGED':
        return 'danger'
      default:
        return 'neutral'
    }
  }

  const verificationVariant = (vStatus) => {
    switch (vStatus) {
      case 'VERIFIED':
        return 'success'
      case 'PENDING':
        return 'warning'
      case 'REJECTED':
        return 'danger'
      default:
        return 'neutral'
    }
  }

  const mediaList = Array.isArray(itemDetails?.media) ? itemDetails.media : []

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Platform Equipment Management
            </h1>
            <Badge variant="success" size="sm">
              {equipmentList.length} Listings
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Monitor machinery listings across all districts, inspect media, and manage operational states.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/super-admin/equipment-verification"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold hover:bg-amber-100"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Verification Queue</span>
          </Link>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search name, owner, ID..."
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
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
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

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
        >
          <option value="">All Operational Statuses</option>
          {EQUIPMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={verificationFilter}
          onChange={(e) => setVerificationFilter(e.target.value)}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium"
        >
          <option value="">All Verification States</option>
          {VERIFICATION_STATUSES.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </div>

      {/* Equipment Directory */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading platform-wide equipment inventory..." />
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
      ) : filteredEquipment.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <Tractor className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1e293b]">No machinery listings match your filters</p>
          <p className="text-xs text-[#64748b]">Try broadening category, location, or status filters.</p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                  <th className="py-3.5 px-4 sm:px-5">Equipment</th>
                  <th className="py-3.5 px-4">Owner</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Pricing</th>
                  <th className="py-3.5 px-4">Op. Status</th>
                  <th className="py-3.5 px-4">Verification</th>
                  <th className="py-3.5 px-4">Registered</th>
                  <th className="py-3.5 px-4 sm:px-5 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {filteredEquipment.map((eq) => (
                  <tr key={eq.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 sm:px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-slate-100 border border-[#e2e8f0] overflow-hidden shrink-0 flex items-center justify-center">
                          {eq.thumbnail_url ? (
                            <img
                              src={eq.thumbnail_url}
                              alt={eq.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Tractor className="w-5 h-5 text-[#94a3b8]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#1e293b] truncate max-w-[180px]">
                            {eq.name}
                          </p>
                          <p className="text-[11px] text-[#64748b]">
                            #{eq.id} &bull; {eq.category_name || eq.equipment_type}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1e293b]">{eq.owner_name}</p>
                      <p className="text-[11px] text-[#64748b]">{eq.owner_phone}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[#64748b] max-w-[170px] truncate">
                      {formatLocation(eq)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-bold text-[#166534]">
                        ₹{Number(eq.price_per_day || 0).toLocaleString()}/day
                      </p>
                      {eq.price_per_hour && (
                        <p className="text-[10px] text-[#64748b]">
                          ₹{Number(eq.price_per_hour).toLocaleString()}/hr
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={eqStatusVariant(eq.status)} size="sm">
                        {eq.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={verificationVariant(eq.verification_status)} size="sm">
                        {eq.verification_status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-[#64748b] whitespace-nowrap">
                      {eq.created_at ? new Date(eq.created_at).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4 sm:px-5 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenInspector(eq)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#e2e8f0] text-[#1e293b] hover:bg-slate-100 font-semibold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Equipment Detail & Media Inspector Modal */}
      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={itemDetails ? `Machinery Inspector • #${itemDetails.id} ${itemDetails.name}` : 'Machinery Inspector'}
        size="lg"
      >
        {itemDetails && (
          <div className="space-y-5 text-xs">
            {detailsLoading && (
              <LoadingSpinner size="sm" label="Loading full machinery dossier and media..." />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0]">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#64748b] uppercase">Specifications</p>
                <p className="font-bold text-sm text-[#1e293b]">{itemDetails.name}</p>
                <p className="text-[#64748b]">
                  Category: <strong className="text-[#1e293b]">{itemDetails.category_name || itemDetails.equipment_type}</strong>
                </p>
                <p className="text-[#166534] font-bold">
                  ₹{Number(itemDetails.price_per_day || 0).toLocaleString()} / day
                  {itemDetails.price_per_hour ? ` • ₹${Number(itemDetails.price_per_hour).toLocaleString()} / hr` : ''}
                </p>
                <p className="flex items-center gap-1.5 text-[#64748b]">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{formatLocation(itemDetails)}</span>
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#64748b] uppercase">Owner & Verification</p>
                <p className="font-bold text-[#1e293b]">{itemDetails.owner_name}</p>
                <p className="flex items-center gap-1.5 text-[#64748b]">
                  <Phone className="w-3.5 h-3.5" />
                  <span>{itemDetails.owner_phone}</span>
                </p>
                <p className="flex items-center gap-1.5 text-[#64748b]">
                  <Mail className="w-3.5 h-3.5" />
                  <span>{itemDetails.owner_email}</span>
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <Badge variant={eqStatusVariant(itemDetails.status)} size="sm">
                    {itemDetails.status}
                  </Badge>
                  <Badge variant={verificationVariant(itemDetails.verification_status)} size="sm">
                    {itemDetails.verification_status}
                  </Badge>
                </div>
              </div>
            </div>

            {itemDetails.description && (
              <div className="p-3.5 rounded-2xl border border-[#e2e8f0] bg-white">
                <p className="font-bold text-[#1e293b] mb-1">Owner Description</p>
                <p className="text-[#64748b] leading-relaxed">{itemDetails.description}</p>
              </div>
            )}

            {/* Media Photos & Videos */}
            <div className="space-y-2">
              <p className="font-bold text-sm text-[#1e293b] flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#166534]" />
                <span>Uploaded Photos & Videos ({mediaList.length})</span>
              </p>

              {mediaList.length === 0 ? (
                <p className="p-4 rounded-xl bg-slate-50 border border-[#e2e8f0] text-[#64748b] text-center">
                  No photos or videos uploaded for this machinery yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {mediaList.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl overflow-hidden border border-[#e2e8f0] bg-slate-50"
                    >
                      {m.media_type === 'VIDEO' ? (
                        <video src={m.file_url} controls className="w-full h-44 object-cover bg-black" />
                      ) : (
                        <img
                          src={m.file_url}
                          alt="Equipment media"
                          className="w-full h-44 object-cover"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Operational Status Control */}
            <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-200 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-[#166534]">
                <Wrench className="w-4 h-4" />
                <span>Administrative Status Override</span>
              </div>
              <p className="text-[11px] text-emerald-800">
                Status changes enforce AgriRent backend state-machine rules (e.g., DAMAGED machinery requires MAINTENANCE or UNDER_INSPECTION before returning to AVAILABLE).
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="flex-1 p-2.5 rounded-xl border border-green-300 bg-white focus:ring-2 focus:ring-[#166534] focus:outline-none font-semibold"
                >
                  {EQUIPMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isUpdatingStatus || newStatus === itemDetails.status}
                  onClick={handleStatusUpdate}
                  className="px-4 py-2.5 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d] disabled:opacity-40 cursor-pointer"
                >
                  {isUpdatingStatus ? 'Updating...' : 'Update Status'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
