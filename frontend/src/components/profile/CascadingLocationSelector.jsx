import { useState, useEffect, useMemo } from 'react'
import { Check, Loader2, Info } from 'lucide-react'
import locationService from '../../services/locationService'

export default function CascadingLocationSelector({
  selectedLocationId,
  onChange,
  disabled = false,
  required = false,
}) {
  const [locations, setLocations] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const [selectedDistrict, setSelectedDistrict] = useState('')
  const [selectedMandal, setSelectedMandal] = useState('')
  const [selectedVillage, setSelectedVillage] = useState('')

  // Load all available locations from backend API
  useEffect(() => {
    let isMounted = true
    const fetchLocations = async () => {
      try {
        setIsLoading(true)
        setError(null)
        const res = await locationService.getLocations({ limit: 200 })
        if (isMounted && res.success && Array.isArray(res.data)) {
          setLocations(res.data)
          if (selectedLocationId) {
            const match = res.data.find((l) => Number(l.id) === Number(selectedLocationId))
            if (match) {
              setSelectedDistrict(match.district)
              setSelectedMandal(match.mandal)
              setSelectedVillage(match.village)
            }
          }
        }
      } catch {
        if (isMounted) {
          setError('Failed to load registered locations. Please try again.')
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    fetchLocations()
    return () => {
      isMounted = false
    }
  }, [selectedLocationId])

  // Extract unique sorted districts
  const districts = useMemo(() => {
    const list = [...new Set(locations.map((l) => l.district).filter(Boolean))]
    return list.sort((a, b) => a.localeCompare(b))
  }, [locations])

  // Extract unique sorted mandals for the chosen district
  const mandals = useMemo(() => {
    if (!selectedDistrict) return []
    const filtered = locations.filter(
      (l) => l.district.toLowerCase() === selectedDistrict.toLowerCase()
    )
    const list = [...new Set(filtered.map((l) => l.mandal).filter(Boolean))]
    return list.sort((a, b) => a.localeCompare(b))
  }, [locations, selectedDistrict])

  // Extract unique sorted villages for the chosen mandal & district
  const villages = useMemo(() => {
    if (!selectedDistrict || !selectedMandal) return []
    const filtered = locations.filter(
      (l) =>
        l.district.toLowerCase() === selectedDistrict.toLowerCase() &&
        l.mandal.toLowerCase() === selectedMandal.toLowerCase()
    )
    const list = [...new Set(filtered.map((l) => l.village).filter(Boolean))]
    return list.sort((a, b) => a.localeCompare(b))
  }, [locations, selectedDistrict, selectedMandal])

  // Find currently matched location object
  const activeLocation = useMemo(() => {
    if (!selectedDistrict || !selectedMandal || !selectedVillage) return null
    return locations.find(
      (l) =>
        l.district.toLowerCase() === selectedDistrict.toLowerCase() &&
        l.mandal.toLowerCase() === selectedMandal.toLowerCase() &&
        l.village.toLowerCase() === selectedVillage.toLowerCase()
    )
  }, [locations, selectedDistrict, selectedMandal, selectedVillage])

  const handleDistrictChange = (e) => {
    const newDistrict = e.target.value
    setSelectedDistrict(newDistrict)
    setSelectedMandal('')
    setSelectedVillage('')
    onChange(null, null)
  }

  const handleMandalChange = (e) => {
    const newMandal = e.target.value
    setSelectedMandal(newMandal)
    setSelectedVillage('')
    onChange(null, null)
  }

  const handleVillageChange = (e) => {
    const newVillage = e.target.value
    setSelectedVillage(newVillage)

    const match = locations.find(
      (l) =>
        l.district.toLowerCase() === selectedDistrict.toLowerCase() &&
        l.mandal.toLowerCase() === selectedMandal.toLowerCase() &&
        l.village.toLowerCase() === newVillage.toLowerCase()
    )

    if (match) {
      onChange(match.id, match)
    } else {
      onChange(null, null)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center space-x-2 py-4 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
        <span>Loading registered locations from server...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200">
        {error}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* 1. District Selection */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            District {required && <span className="text-red-500">*</span>}
          </label>
          <select
            value={selectedDistrict}
            onChange={handleDistrictChange}
            disabled={disabled || districts.length === 0}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-slate-100 disabled:text-slate-400"
          >
            <option value="">-- Select District --</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {/* 2. Mandal Selection (dependent on District) */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Mandal {required && <span className="text-red-500">*</span>}
          </label>
          <select
            value={selectedMandal}
            onChange={handleMandalChange}
            disabled={disabled || !selectedDistrict || mandals.length === 0}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-slate-100 disabled:text-slate-400"
          >
            <option value="">
              {!selectedDistrict ? 'Select District first' : '-- Select Mandal --'}
            </option>
            {mandals.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {/* 3. Village Selection (dependent on Mandal) */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Village {required && <span className="text-red-500">*</span>}
          </label>
          <select
            value={selectedVillage}
            onChange={handleVillageChange}
            disabled={disabled || !selectedMandal || villages.length === 0}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-slate-100 disabled:text-slate-400"
          >
            <option value="">
              {!selectedMandal ? 'Select Mandal first' : '-- Select Village --'}
            </option>
            {villages.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Selected Location Summary Confirmation Badge */}
      {activeLocation && (
        <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900">
          <div className="flex items-center space-x-2">
            <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>
              <strong>Selected Location:</strong> {activeLocation.village},{' '}
              {activeLocation.panchayat ? `${activeLocation.panchayat}, ` : ''}
              {activeLocation.mandal} Mandal, {activeLocation.district} District (
              {activeLocation.state})
            </span>
          </div>
          <span className="font-mono text-[11px] bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded font-semibold ml-2">
            ID: #{activeLocation.id}
          </span>
        </div>
      )}

      {!activeLocation && selectedDistrict && selectedMandal && (
        <p className="text-xs text-slate-500 flex items-center">
          <Info className="w-3.5 h-3.5 mr-1 text-slate-400" />
          Please select your village to finalize your equipment location.
        </p>
      )}
    </div>
  )
}

