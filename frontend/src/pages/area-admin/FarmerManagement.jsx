import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  Search,
  Phone,
  Mail,
  MapPin,
  PhoneCall,
  Info,
  ShieldAlert,
  RotateCcw,
  X,
} from 'lucide-react'
import areaAdminService from '../../services/areaAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'

export default function FarmerManagement() {
  const [farmers, setFarmers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  // Details Modal
  const [selectedFarmer, setSelectedFarmer] = useState(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm)
    }, 300)
    return () => clearTimeout(handler)
  }, [searchTerm])

  useEffect(() => {
    let isMounted = true
    areaAdminService
      .getFarmers({
        q: debouncedSearch.trim() || undefined,
        limit: 50,
      })
      .then((res) => {
        if (!isMounted) return
        if (res?.success && Array.isArray(res.data)) {
          setFarmers(res.data)
        } else {
          setFarmers([])
        }
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load farmers:', err)
        setError(err?.message || 'Unable to load local farmers. Please try again.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [debouncedSearch, refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  const handleOpenDetails = (farmer) => {
    setSelectedFarmer(farmer)
    setIsDetailsOpen(true)
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Farmer Directory
            </h1>
            <Badge variant="success" size="sm">
              Assigned Area
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Registered farmers residing within your administrative jurisdiction.
          </p>
        </div>

        <Link
          to="/area-admin/assisted-bookings"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] shadow-xs transition-colors shrink-0"
        >
          <PhoneCall className="w-4 h-4" />
          <span>New Assisted Booking</span>
        </Link>
      </div>

      {/* Role Permission Notice Strip */}
      <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Administrative Scope Notice:</strong> Area Administrators can review farmer profiles and place assisted booking reservations. In accordance with system security rules, account suspensions, blocking, and deletions are strictly restricted to Super Administrators.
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
            placeholder="Search farmers by name, phone, email, or farmer code..."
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
          Showing {farmers.length} {farmers.length === 1 ? 'farmer' : 'farmers'}
        </span>
      </div>

      {/* Farmers Table / Grid */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Searching regional farmer directory..." />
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
      ) : farmers.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <Users className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1e293b]">No farmers found</p>
          <p className="text-xs text-[#64748b]">
            {searchTerm
              ? `No registered farmers matching "${searchTerm}" in your area.`
              : 'There are currently no farmers assigned to your area.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs overflow-hidden">
          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-[#f1f5f9]">
            {farmers.map((f) => (
              <div key={`mf-${f.farmer_id}`} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 text-[#166534] flex items-center justify-center font-bold text-xs shrink-0">
                      {f.full_name?.charAt(0) || 'F'}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-[#1e293b] truncate">{f.full_name}</p>
                      <span className="text-[10px] text-[#64748b] font-mono">#{f.farmer_id}</span>
                    </div>
                  </div>
                  <Badge variant="success" size="sm">ACTIVE</Badge>
                </div>
                <p className="text-[#1e293b] font-medium">{f.phone}{f.email ? ` • ${f.email}` : ''}</p>
                <p className="text-[#64748b]">
                  {f.village ? `${f.village}, ` : ''}{f.mandal || f.district || 'Assigned Area'}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenDetails(f)}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#e2e8f0] font-semibold text-[#1e293b]"
                  >
                    View Details
                  </button>
                  <Link
                    to={`/area-admin/assisted-bookings?farmer_id=${f.farmer_id}`}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#166534] text-white font-bold"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>Assist</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                  <th className="py-3.5 px-4 sm:px-6">Farmer</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {farmers.map((f) => (
                  <tr key={f.farmer_id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Farmer Name & Code */}
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-emerald-100 text-[#166534] flex items-center justify-center font-bold text-xs shrink-0">
                          {f.full_name?.charAt(0) || 'F'}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#1e293b] truncate">{f.full_name}</p>
                          <span className="text-[10px] text-[#64748b] font-mono">
                            ID: #{f.farmer_id} {f.external_farmer_code ? `(${f.external_farmer_code})` : ''}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Contact details */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 text-[#1e293b] font-medium">
                          <Phone className="w-3 h-3 text-[#166534] shrink-0" />
                          <span>{f.phone}</span>
                        </div>
                        {f.email && (
                          <div className="flex items-center gap-1.5 text-[#64748b] text-[11px] truncate max-w-[180px]">
                            <Mail className="w-3 h-3 text-[#94a3b8] shrink-0" />
                            <span className="truncate">{f.email}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Location */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 text-[#64748b] text-xs">
                        <MapPin className="w-3.5 h-3.5 text-[#166534] shrink-0" />
                        <span className="truncate max-w-[180px]">
                          {f.village ? `${f.village}, ` : ''}{f.mandal || f.district || 'Assigned Area'}
                        </span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      <Badge variant="success" size="sm">
                        ACTIVE
                      </Badge>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 sm:px-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(f)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] text-xs font-semibold text-[#1e293b] hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          View Details
                        </button>
                        <Link
                          to={`/area-admin/assisted-bookings?farmer_id=${f.farmer_id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] transition-colors"
                        >
                          <PhoneCall className="w-3 h-3" />
                          <span>Assist</span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Farmer Details Modal */}
      {selectedFarmer && (
        <Modal
          isOpen={isDetailsOpen}
          onClose={() => setIsDetailsOpen(false)}
          title="Farmer Profile Details"
          size="md"
        >
          <div className="space-y-4 py-1 text-left text-xs">
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
              <div className="w-12 h-12 rounded-xl bg-[#166534] text-white flex items-center justify-center font-bold text-base">
                {selectedFarmer.full_name?.charAt(0) || 'F'}
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-[#1e293b] truncate">
                  {selectedFarmer.full_name}
                </h4>
                <p className="text-[11px] text-[#64748b]">
                  Farmer System ID: #{selectedFarmer.farmer_id} &bull; User ID: #{selectedFarmer.user_id}
                </p>
                {selectedFarmer.external_farmer_code && (
                  <span className="inline-block mt-0.5 text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded border border-emerald-200 text-[#166534]">
                    Code: {selectedFarmer.external_farmer_code}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Mobile Phone</span>
                <p className="text-xs font-bold text-[#1e293b] mt-0.5">{selectedFarmer.phone}</p>
              </div>

              <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Email Address</span>
                <p className="text-xs font-bold text-[#1e293b] mt-0.5 truncate">
                  {selectedFarmer.email || 'N/A'}
                </p>
              </div>
            </div>

            <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0] space-y-1">
              <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Location & Address</span>
              <p className="text-xs text-[#1e293b] font-medium">
                {selectedFarmer.address || 'Address on file for assigned area.'}
              </p>
              <p className="text-[11px] text-[#64748b]">
                {selectedFarmer.village ? `${selectedFarmer.village}, ` : ''}
                {selectedFarmer.mandal ? `${selectedFarmer.mandal} Mandal, ` : ''}
                {selectedFarmer.district ? `${selectedFarmer.district} District, ` : ''}
                {selectedFarmer.state || ''}
              </p>
            </div>

            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Account status is <strong>ACTIVE</strong>. Account disciplinary actions such as suspension or blocking are strictly restricted to Super Admin.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                onClick={() => setIsDetailsOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
              <Link
                to={`/area-admin/assisted-bookings?farmer_id=${selectedFarmer.farmer_id}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d]"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Create Assisted Booking</span>
              </Link>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
