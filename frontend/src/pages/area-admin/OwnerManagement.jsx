import { useState, useEffect, useMemo } from 'react'
import {
  Tractor,
  Search,
  Phone,
  Mail,
  Layers,
  ShieldAlert,
  RotateCcw,
  X,
  CheckCircle2,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import areaAdminService from '../../services/areaAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'

export default function OwnerManagement() {
  const { user } = useAuth()
  const adminLocationId = user?.location_id || user?.locationId

  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')

  // Raw data from area bookings & pending queue
  const [bookings, setBookings] = useState([])
  const [pendingList, setPendingList] = useState([])

  // Fleet Modal state
  const [selectedOwner, setSelectedOwner] = useState(null)
  const [ownerFleet, setOwnerFleet] = useState([])
  const [fleetLoading, setFleetLoading] = useState(false)
  const [fleetError, setFleetError] = useState(null)
  const [isFleetModalOpen, setIsFleetModalOpen] = useState(false)

  useEffect(() => {
    let isMounted = true
    Promise.all([
      areaAdminService.getBookings({ limit: 100 }).catch(() => ({ data: [] })),
      areaAdminService.getPendingEquipment().catch(() => ({ data: [] })),
    ])
      .then(([bookingsRes, pendingRes]) => {
        if (!isMounted) return
        const bList = Array.isArray(bookingsRes?.data) ? bookingsRes.data : []
        const pList = Array.isArray(pendingRes?.data) ? pendingRes.data : []
        setBookings(bList)
        setPendingList(pList)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load owner data:', err)
        setError(err?.message || 'Failed to load equipment owners. Please try again.')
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

  // Aggregate distinct equipment owners operating in Area Admin's assigned location
  const owners = useMemo(() => {
    const ownerMap = new Map()

    // 1. Ingest from area bookings
    bookings.forEach((b) => {
      if (b.owner_id && !ownerMap.has(b.owner_id)) {
        ownerMap.set(b.owner_id, {
          owner_id: b.owner_id,
          full_name: b.owner_name || 'Equipment Owner',
          phone: b.owner_phone || 'N/A',
          email: b.owner_email || 'N/A',
          location: b.equipment_location_id || adminLocationId,
          activeBookingsCount: 0,
          pendingVerificationCount: 0,
        })
      }
      if (b.owner_id) {
        const existing = ownerMap.get(b.owner_id)
        if (['CONFIRMED', 'IN_PROGRESS', 'ACCEPTED', 'PENDING'].includes(b.status)) {
          existing.activeBookingsCount += 1
        }
      }
    })

    // 2. Ingest from pending verification queue
    pendingList.forEach((p) => {
      if (p.owner_id && !ownerMap.has(p.owner_id)) {
        ownerMap.set(p.owner_id, {
          owner_id: p.owner_id,
          full_name: p.owner_name || 'Equipment Owner',
          phone: p.owner_phone || 'N/A',
          email: p.owner_email || 'N/A',
          location: p.location_id || adminLocationId,
          activeBookingsCount: 0,
          pendingVerificationCount: 0,
        })
      }
      if (p.owner_id) {
        const existing = ownerMap.get(p.owner_id)
        existing.pendingVerificationCount += 1
      }
    })

    return Array.from(ownerMap.values())
  }, [bookings, pendingList, adminLocationId])

  // Filtered by search
  const filteredOwners = useMemo(() => {
    if (!searchTerm.trim()) return owners
    const term = searchTerm.toLowerCase()
    return owners.filter(
      (o) =>
        o.full_name?.toLowerCase().includes(term) ||
        o.phone?.includes(term) ||
        o.email?.toLowerCase().includes(term) ||
        String(o.owner_id).includes(term)
    )
  }, [owners, searchTerm])

  // Load an owner's complete registered machinery fleet
  const handleViewFleet = async (owner) => {
    setSelectedOwner(owner)
    setIsFleetModalOpen(true)
    setFleetLoading(true)
    setFleetError(null)

    try {
      const res = await areaAdminService.getOwnerEquipment(owner.owner_id)
      if (res?.success && Array.isArray(res.data)) {
        setOwnerFleet(res.data)
      } else {
        setOwnerFleet([])
      }
    } catch (err) {
      console.error('Failed to load owner machinery fleet:', err)
      setFleetError(err?.message || 'Unable to load owner equipment fleet.')
      setOwnerFleet([])
    } finally {
      setFleetLoading(false)
    }
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Equipment Owner Management
            </h1>
            <Badge variant="success" size="sm">
              Assigned Area
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Machinery owners operating in your administrative jurisdiction.
          </p>
        </div>
      </div>

      {/* Strict Role Permissions Notice */}
      <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Security Policy:</strong> Area Administrators are authorized to inspect owner equipment listings and support local machinery verification. Blocking, account suspension, or disciplinary action against owners is strictly reserved for Super Administrators.
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search owners by name, phone, email, or owner ID..."
            className="w-full pl-9 pr-4 py-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:outline-none focus:ring-2 focus:ring-[#166534] bg-[#f8fafc]"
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
          Showing {filteredOwners.length} {filteredOwners.length === 1 ? 'owner' : 'owners'}
        </span>
      </div>

      {/* Owner Listings Table */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading equipment owners in your assigned area..." />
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
      ) : filteredOwners.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <Tractor className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1e293b]">No equipment owners found</p>
          <p className="text-xs text-[#64748b]">
            {searchTerm
              ? `No owners matching "${searchTerm}" found in your assigned area.`
              : 'There are currently no active equipment owners recorded in your jurisdiction.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                  <th className="py-3.5 px-4 sm:px-6">Equipment Owner</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Activity in Area</th>
                  <th className="py-3.5 px-4">Verification</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Fleet Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {filteredOwners.map((o) => (
                  <tr key={o.owner_id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Owner Name & ID */}
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-green-100 text-[#166534] flex items-center justify-center font-bold text-xs shrink-0">
                          <Tractor className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#1e293b] truncate">{o.full_name}</p>
                          <span className="text-[10px] text-[#64748b] font-mono">
                            Owner ID: #{o.owner_id}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Contact info */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 text-[#1e293b] font-medium">
                          <Phone className="w-3 h-3 text-[#166534] shrink-0" />
                          <span>{o.phone}</span>
                        </div>
                        {o.email && o.email !== 'N/A' && (
                          <div className="flex items-center gap-1.5 text-[#64748b] text-[11px] truncate max-w-[180px]">
                            <Mail className="w-3 h-3 text-[#94a3b8] shrink-0" />
                            <span className="truncate">{o.email}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Activity Stats */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        {o.activeBookingsCount > 0 ? (
                          <Badge variant="success" size="sm">
                            {o.activeBookingsCount} Active Bookings
                          </Badge>
                        ) : (
                          <span className="text-[11px] text-[#64748b]">No active rentals</span>
                        )}
                        {o.pendingVerificationCount > 0 && (
                          <Badge variant="warning" size="sm">
                            {o.pendingVerificationCount} Pending Verification
                          </Badge>
                        )}
                      </div>
                    </td>

                    {/* Account status */}
                    <td className="py-3.5 px-4">
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-[#166534] text-[11px] font-bold">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>VERIFIED</span>
                      </div>
                    </td>

                    {/* Fleet Details Button */}
                    <td className="py-3.5 px-4 sm:px-6 text-right">
                      <button
                        type="button"
                        onClick={() => handleViewFleet(o)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e2e8f0] text-xs font-semibold text-[#1e293b] hover:bg-slate-100 hover:border-[#cbd5e1] transition-colors cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5 text-[#166534]" />
                        <span>View Machinery Fleet</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Owner Machinery Fleet Modal */}
      {selectedOwner && (
        <Modal
          isOpen={isFleetModalOpen}
          onClose={() => setIsFleetModalOpen(false)}
          title={`Machinery Fleet: ${selectedOwner.full_name}`}
          size="lg"
        >
          <div className="space-y-4 py-1 text-left text-xs">
            {/* Owner Header */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-[#e2e8f0]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#166534] text-white flex items-center justify-center font-bold text-sm">
                  <Tractor className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-[#1e293b] text-sm">
                    {selectedOwner.full_name}
                  </h4>
                  <p className="text-[11px] text-[#64748b]">
                    Owner ID #{selectedOwner.owner_id} &bull; {selectedOwner.phone}
                  </p>
                </div>
              </div>
              <Badge variant="success" size="sm">
                Registered Owner
              </Badge>
            </div>

            {/* Fleet List */}
            {fleetLoading ? (
              <div className="p-8 text-center">
                <LoadingSpinner size="md" label="Loading owner equipment fleet..." />
              </div>
            ) : fleetError ? (
              <div className="p-4 bg-red-50 text-red-700 rounded-xl border border-red-200">
                {fleetError}
              </div>
            ) : ownerFleet.length === 0 ? (
              <div className="p-8 text-center bg-[#f8fafc] rounded-2xl border border-dashed border-[#cbd5e1] text-[#64748b]">
                No equipment records found for this owner.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
                {ownerFleet.map((eq) => (
                  <div
                    key={eq.id}
                    className="p-3.5 rounded-2xl border border-[#e2e8f0] hover:bg-slate-50 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {eq.thumbnail_url ? (
                        <img
                          src={eq.thumbnail_url}
                          alt={eq.name}
                          className="w-12 h-12 rounded-xl object-cover border border-[#e2e8f0] shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#166534] flex items-center justify-center shrink-0">
                          <Tractor className="w-6 h-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-xs text-[#1e293b] truncate">{eq.name}</p>
                          <span className="text-[10px] text-[#94a3b8] font-mono">#{eq.id}</span>
                        </div>
                        <p className="text-[11px] text-[#64748b] truncate">
                          {eq.category_name || eq.equipment_type || 'Agricultural Implement'}
                        </p>
                        <p className="text-[11px] font-bold text-[#166534]">
                          ₹{eq.price_per_day}/day {eq.price_per_hour ? `| ₹${eq.price_per_hour}/hr` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 flex flex-col items-end gap-1.5">
                      <Badge
                        variant={
                          eq.verification_status === 'VERIFIED'
                            ? 'success'
                            : eq.verification_status === 'PENDING'
                            ? 'warning'
                            : 'danger'
                        }
                        size="sm"
                      >
                        {eq.verification_status}
                      </Badge>
                      <span className="text-[10px] font-medium text-[#64748b]">
                        Status: <strong>{eq.status}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                onClick={() => setIsFleetModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
