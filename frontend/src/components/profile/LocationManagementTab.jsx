import { useState, useEffect } from 'react'
import {
  MapPin,
  Building,
  Info,
  Loader2,
  Save,
  Search,
  Globe,
} from 'lucide-react'
import toast from 'react-hot-toast'
import authService from '../../services/authService'
import locationService from '../../services/locationService'
import CascadingLocationSelector from './CascadingLocationSelector'

export default function LocationManagementTab({ user, locationData, onLocationUpdated }) {
  const [selectedLocationId, setSelectedLocationId] = useState(user?.location_id || null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [platformLocations, setPlatformLocations] = useState([])
  const [isLoadingAll, setIsLoadingAll] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')

  // If Super Admin, fetch all registered locations for platform directory
  useEffect(() => {
    let isMounted = true
    if (user?.role === 'SUPER_ADMIN') {
      const fetchAll = async () => {
        try {
          setIsLoadingAll(true)
          const res = await locationService.getLocations({ limit: 200 })
          if (isMounted && res.success && Array.isArray(res.data)) {
            setPlatformLocations(res.data)
          }
        } catch {
          // ignore
        } finally {
          if (isMounted) setIsLoadingAll(false)
        }
      }
      fetchAll()
    }
    return () => {
      isMounted = false
    }
  }, [user])

  const handleSaveLocation = async () => {
    if (!selectedLocationId) {
      toast.error('Please select a valid location from the dropdowns')
      return
    }

    try {
      setIsUpdating(true)
      const res = await authService.updateProfile({
        location_id: Number(selectedLocationId),
      })
      if (res.success) {
        toast.success('Location updated successfully!')
        onLocationUpdated(res.data)
      } else {
        toast.error(res.message || 'Failed to update location')
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update location')
    } finally {
      setIsUpdating(false)
    }
  }

  // Filter locations for Super Admin view
  const filteredLocations = platformLocations.filter((l) => {
    if (!searchTerm) return true
    const term = searchTerm.toLowerCase()
    return (
      l.village?.toLowerCase().includes(term) ||
      l.mandal?.toLowerCase().includes(term) ||
      l.district?.toLowerCase().includes(term) ||
      l.state?.toLowerCase().includes(term)
    )
  })

  return (
    <div className="space-y-6">
      {/* 1. Current Active Location Hierarchy Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-2 pb-4 mb-4 border-b border-slate-100">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Current Assigned Location</h2>
            <p className="text-xs text-slate-500">
              Your registered base for nearby equipment and farmer bookings.
            </p>
          </div>
        </div>

        {locationData ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-500 uppercase block">State</span>
              <span className="text-sm font-bold text-slate-900 mt-0.5 block">
                {locationData.state}
              </span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-500 uppercase block">
                District
              </span>
              <span className="text-sm font-bold text-slate-900 mt-0.5 block">
                {locationData.district}
              </span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-500 uppercase block">Mandal</span>
              <span className="text-sm font-bold text-slate-900 mt-0.5 block">
                {locationData.mandal}
              </span>
            </div>

            <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200">
              <span className="text-[11px] font-semibold text-emerald-800 uppercase block">
                Village / Area
              </span>
              <span className="text-sm font-bold text-emerald-950 mt-0.5 block">
                {locationData.village}
              </span>
            </div>
          </div>
        ) : (
          <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 flex items-center space-x-2">
            <Info className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>No operational location assigned. Please choose your village and mandal below.</span>
          </div>
        )}
      </div>

      {/* 2. Interactive Location Selector (for Farmer & Owner) */}
      {(user?.role === 'FARMER' || user?.role === 'OWNER') && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="pb-4 mb-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Change Operational Area</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Select your District, Mandal, and Village using the cascading dropdowns below.
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
              Self-service location update
            </span>
          </div>

          <div className="space-y-4">
            <CascadingLocationSelector
              selectedLocationId={selectedLocationId}
              onChange={(locId) => setSelectedLocationId(locId)}
              disabled={isUpdating}
              required
            />

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={handleSaveLocation}
                disabled={isUpdating || Number(selectedLocationId) === Number(user?.location_id)}
                className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-bold shadow-sm transition-all flex items-center space-x-2 disabled:bg-slate-300 disabled:cursor-not-allowed"
              >
                {isUpdating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Updating Location...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 text-white" />
                    <span>Apply Location</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Area Admin Jurisdiction Card */}
      {user?.role === 'AREA_ADMIN' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center flex-shrink-0">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Administrative Territorial Governance</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                As an Area Administrator, you hold operational jurisdiction over{' '}
                <strong>
                  {locationData ? `${locationData.mandal} Mandal (${locationData.district} District)` : 'your designated area'}
                </strong>
                . Area Admins conduct verification of machinery listings and manage dispute arbitration within this region.
              </p>
              <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500">
                To request territorial boundary changes, please submit an administrative re-assignment request to the Super Administrator.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Super Admin Platform Directory */}
      {user?.role === 'SUPER_ADMIN' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 mb-4 border-b border-slate-100 gap-3">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Platform Location Registry</h3>
                <p className="text-xs text-slate-500">
                  Directory of all active operational territories across AgriRent.
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <input
                type="text"
                placeholder="Search village, mandal..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:ring-1 focus:ring-emerald-500"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          {isLoadingAll ? (
            <div className="py-8 flex items-center justify-center text-xs text-slate-500 space-x-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              <span>Fetching registered locations...</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <th className="py-2.5 px-3">ID</th>
                    <th className="py-2.5 px-3">State</th>
                    <th className="py-2.5 px-3">District</th>
                    <th className="py-2.5 px-3">Mandal</th>
                    <th className="py-2.5 px-3">Village</th>
                    <th className="py-2.5 px-3">Panchayat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLocations.map((loc) => (
                    <tr key={loc.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-500">#{loc.id}</td>
                      <td className="py-2.5 px-3 text-slate-700">{loc.state}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{loc.district}</td>
                      <td className="py-2.5 px-3 text-emerald-800 font-medium">{loc.mandal}</td>
                      <td className="py-2.5 px-3 text-slate-800 font-semibold">{loc.village}</td>
                      <td className="py-2.5 px-3 text-slate-500">{loc.panchayat || '—'}</td>
                    </tr>
                  ))}
                  {filteredLocations.length === 0 && (
                    <tr>
                      <td colSpan="6" className="py-6 text-center text-slate-400">
                        No locations matching your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

