import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Tractor,
  ArrowLeft,
  Camera,
  Loader2,
  CheckCircle2,
  AlertCircle,
  IndianRupee,
  MapPin,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import equipmentService from '../../services/equipmentService'
import locationService from '../../services/locationService'
import EquipmentMediaModal from '../../components/owner/EquipmentMediaModal'
import PickupLocationPicker from '../../components/owner/PickupLocationPicker'
import DriverServiceFields from '../../components/owner/DriverServiceFields'

export default function EditEquipment() {
  const { equipmentId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [categories, setCategories] = useState([])
  const [locations, setLocations] = useState([])
  const [equipment, setEquipment] = useState(null)
  const [loading, setLoading] = useState(true)
  const [locationHistory, setLocationHistory] = useState([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false)
  const [errors, setErrors] = useState({})

  const [formData, setFormData] = useState({
    name: '',
    category_id: '',
    equipment_type: '',
    price_per_day: '',
    price_per_hour: '',
    location_id: '',
    description: '',
    pickup_address: '',
    pickup_village: '',
    pickup_mandal: '',
    pickup_district: '',
    pickup_pin_code: '',
    pickup_latitude: '',
    pickup_longitude: '',
    pickup_location_source: 'MANUAL',
    driver_service_available: false,
    driver_charge: '',
    driver_charge_type: 'PER_DAY',
    driver_count: 1,
    driver_available_schedule: '',
    driver_details: '',
    driver_unavailable_dates: [],
  })

  const ownerId = user?.owner_id || user?.ownerId

  useEffect(() => {
    let isMounted = true

    Promise.all([
      equipmentService.getEquipmentById(equipmentId),
      equipmentService.getCategories(),
      locationService.getLocations({ limit: 100 }),
      equipmentService.getLocationHistory(equipmentId).catch(() => ({ data: [] })),
    ])
      .then(([eqRes, catRes, locRes, histRes]) => {
        if (isMounted) {
          if (catRes?.success && Array.isArray(catRes.data)) setCategories(catRes.data)
          if (locRes?.success && Array.isArray(locRes.data)) setLocations(locRes.data)
          if (histRes?.success && Array.isArray(histRes.data)) setLocationHistory(histRes.data)

          if (eqRes?.success && eqRes.data) {
            const eq = eqRes.data
            setEquipment(eq)

            // Ownership check
            if (eq.owner_id && ownerId && Number(eq.owner_id) !== Number(ownerId)) {
              toast.error('You are not authorized to edit equipment you do not own')
              navigate('/owner/equipment', { replace: true })
              return
            }

            setFormData({
              name: eq.name || '',
              category_id: eq.category_id ? String(eq.category_id) : '',
              equipment_type: eq.equipment_type || '',
              price_per_day: eq.price_per_day ? String(eq.price_per_day) : '',
              price_per_hour: eq.price_per_hour ? String(eq.price_per_hour) : '',
              location_id: eq.location_id ? String(eq.location_id) : '',
              description: eq.description || '',
              pickup_address: eq.pickup_address || '',
              pickup_village: eq.pickup_village || eq.village || '',
              pickup_mandal: eq.pickup_mandal || eq.mandal || '',
              pickup_district: eq.pickup_district || eq.district || '',
              pickup_pin_code: eq.pickup_pin_code || eq.pin_code || '',
              pickup_latitude: eq.pickup_latitude != null ? String(eq.pickup_latitude) : '',
              pickup_longitude: eq.pickup_longitude != null ? String(eq.pickup_longitude) : '',
              pickup_location_source: eq.pickup_location_source || 'MANUAL',
              driver_service_available: Boolean(eq.driver_service_available),
              driver_charge: eq.driver_charge ? String(eq.driver_charge) : '',
              driver_charge_type: eq.driver_charge_type || 'PER_DAY',
              driver_count: eq.driver_count || 1,
              driver_available_schedule: eq.driver_available_schedule || '',
              driver_details: eq.driver_details || '',
              driver_unavailable_dates: eq.driver_unavailable_dates || [],
            })
          } else {
            toast.error('Equipment not found')
            navigate('/owner/equipment', { replace: true })
          }
          setLoading(false)
        }
      })
      .catch((err) => {
        console.error('Failed to load equipment for editing:', err)
        if (isMounted) {
          toast.error('Unable to load equipment details')
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [equipmentId, ownerId, navigate])

  const validateForm = () => {
    const newErrors = {}

    if (!formData.name.trim()) {
      newErrors.name = 'Equipment name is required'
    } else if (formData.name.trim().length < 2 || formData.name.trim().length > 150) {
      newErrors.name = 'Name must be between 2 and 150 characters'
    }

    if (!formData.category_id) {
      newErrors.category_id = 'Category is required'
    }

    if (!formData.location_id) {
      newErrors.location_id = 'Location is required'
    }

    const priceDay = Number(formData.price_per_day)
    if (!formData.price_per_day || isNaN(priceDay) || priceDay <= 0) {
      newErrors.price_per_day = 'Daily rental price must be greater than 0'
    }

    if (formData.price_per_hour) {
      const priceHour = Number(formData.price_per_hour)
      if (isNaN(priceHour) || priceHour <= 0) {
        newErrors.price_per_hour = 'Hourly price must be greater than 0'
      }
    }

    if (formData.pickup_address && formData.pickup_address.trim().length < 3) {
      newErrors.pickup_address = 'Pickup address must be at least 3 characters'
    }

    if (formData.pickup_pin_code && !/^\d{6}$/.test(formData.pickup_pin_code.trim())) {
      newErrors.pickup_pin_code = 'PIN code must be a 6-digit number'
    }

    const hasLat = String(formData.pickup_latitude || '').trim() !== ''
    const hasLng = String(formData.pickup_longitude || '').trim() !== ''
    if (hasLat !== hasLng) {
      newErrors.pickup_coordinates = 'Both latitude and longitude must be provided together'
    } else if (hasLat && hasLng) {
      const lat = Number(formData.pickup_latitude)
      const lng = Number(formData.pickup_longitude)
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        newErrors.pickup_coordinates = 'Enter valid latitude (-90..90) and longitude (-180..180)'
      }
    }

    if (formData.driver_service_available) {
      const dc = Number(formData.driver_charge)
      if (!formData.driver_charge || isNaN(dc) || dc <= 0) {
        newErrors.driver_charge = 'Please enter a valid positive driver charge'
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) {
      toast.error('Please fix the errors in the form')
      return
    }

    try {
      setIsSubmitting(true)
      const payload = {
        name: formData.name.trim(),
        category_id: Number(formData.category_id),
        equipment_type: formData.equipment_type.trim() || undefined,
        location_id: Number(formData.location_id),
        price_per_day: Number(formData.price_per_day),
        price_per_hour: formData.price_per_hour ? Number(formData.price_per_hour) : null,
        description: formData.description.trim() || null,
        pickup_address: formData.pickup_address.trim() || null,
        pickup_village: formData.pickup_village.trim() || null,
        pickup_mandal: formData.pickup_mandal.trim() || null,
        pickup_district: formData.pickup_district.trim() || null,
        pickup_pin_code: formData.pickup_pin_code.trim() || null,
        pickup_latitude:
          String(formData.pickup_latitude).trim() !== '' ? Number(formData.pickup_latitude) : null,
        pickup_longitude:
          String(formData.pickup_longitude).trim() !== '' ? Number(formData.pickup_longitude) : null,
        pickup_location_source: formData.pickup_location_source || 'MANUAL',
        driver_service_available: Boolean(formData.driver_service_available),
        ...(formData.driver_service_available
          ? {
              driver_charge: Number(formData.driver_charge),
              driver_charge_type: formData.driver_charge_type || 'PER_DAY',
              driver_count: Math.max(1, parseInt(formData.driver_count, 10) || 1),
              driver_available_schedule: formData.driver_available_schedule?.trim() || null,
              driver_details: formData.driver_details?.trim() || null,
              driver_unavailable_dates: Array.isArray(formData.driver_unavailable_dates)
                ? formData.driver_unavailable_dates
                : [],
            }
          : {}),
      }

      const res = await equipmentService.updateEquipment(equipmentId, payload)
      if (res?.success) {
        toast.success(res.message || 'Equipment details updated successfully')
        navigate('/owner/equipment')
      } else {
        toast.error(res?.message || 'Failed to update equipment')
      }
    } catch (err) {
      console.error('Update equipment error:', err)
      const msg = err.response?.data?.message || err.message || 'Failed to update equipment'
      toast.error(msg)
      setErrors((prev) => ({ ...prev, general: msg }))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="p-12 text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-700 mx-auto" />
        <p className="text-xs text-slate-500 font-semibold">Loading equipment details...</p>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 text-left">
      {/* Top Breadcrumb & Header */}
      <div className="flex items-center justify-between pb-2">
        <Link
          to="/owner/equipment"
          className="inline-flex items-center text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          <span>Back to My Equipment</span>
        </Link>

        {equipment && (
          <button
            type="button"
            onClick={() => setIsMediaModalOpen(true)}
            className="inline-flex items-center px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-colors"
          >
            <Camera className="w-3.5 h-3.5 mr-1.5" />
            <span>Manage Photos & Media</span>
          </button>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shadow-xs">
              <Tractor className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                Edit Machinery #{equipmentId}
              </h1>
              <p className="text-xs text-slate-500">
                Update daily pricing, operational location, specifications, and model details.
              </p>
            </div>
          </div>

          {equipment?.verification_status && (
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                equipment.verification_status === 'VERIFIED'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {equipment.verification_status}
            </span>
          )}
        </div>

        {errors.general && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errors.general}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1. Name */}
          <div className="space-y-1">
            <label htmlFor="edit-name" className="block text-xs font-bold text-slate-800">
              Machinery Name & Model <span className="text-red-500">*</span>
            </label>
            <input
              id="edit-name"
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={`w-full p-2.5 text-xs bg-slate-50 border rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 transition-colors ${
                errors.name ? 'border-red-500' : 'border-slate-200 focus:border-emerald-600'
              }`}
            />
            {errors.name && <p className="text-[11px] text-red-600 font-semibold">{errors.name}</p>}
          </div>

          {/* 2. Category & Equipment Type Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="edit-category" className="block text-xs font-bold text-slate-800">
                Equipment Category <span className="text-red-500">*</span>
              </label>
              <select
                id="edit-category"
                value={formData.category_id}
                onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-type" className="block text-xs font-bold text-slate-800">
                Sub-Type / Model Variant
              </label>
              <input
                id="edit-type"
                type="text"
                value={formData.equipment_type}
                onChange={(e) => setFormData({ ...formData, equipment_type: e.target.value })}
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
              />
            </div>
          </div>

          {/* 3. Pricing Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="edit-price-day" className="block text-xs font-bold text-slate-800">
                Daily Rental Rate (₹ / Day) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="edit-price-day"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={formData.price_per_day}
                  onChange={(e) => setFormData({ ...formData, price_per_day: e.target.value })}
                  className={`w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50 border rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 transition-colors ${
                    errors.price_per_day ? 'border-red-500' : 'border-slate-200 focus:border-emerald-600'
                  }`}
                />
              </div>
              {errors.price_per_day && (
                <p className="text-[11px] text-red-600 font-semibold">{errors.price_per_day}</p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-price-hour" className="block text-xs font-bold text-slate-800">
                Hourly Rental Rate (₹ / Hour, Optional)
              </label>
              <div className="relative">
                <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="edit-price-hour"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Leave empty if daily only"
                  value={formData.price_per_hour}
                  onChange={(e) => setFormData({ ...formData, price_per_hour: e.target.value })}
                  className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* 4. Location Area & Exact Pickup Location */}
          <div className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="edit-location" className="block text-xs font-bold text-slate-800">
                Operating Location <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="edit-location"
                  value={formData.location_id}
                  onChange={(e) => setFormData({ ...formData, location_id: e.target.value })}
                  className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.village ? `${loc.village}, ` : ''}{loc.mandal ? `${loc.mandal}, ` : ''}{loc.district} ({loc.state})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <PickupLocationPicker
              values={formData}
              onChange={(next) => setFormData(next)}
              errors={errors}
            />

            {locationHistory.length > 0 && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-left">
                <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                  Equipment Location Move History ({locationHistory.length})
                </h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {locationHistory.map((h) => (
                    <div
                      key={h.id}
                      className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">
                          {[h.previous_village, h.previous_district].filter(Boolean).join(', ') || h.previous_address || 'Previous'}
                          {' -> '}
                          <span className="text-[#166534] font-bold">
                            {[h.new_village, h.new_district].filter(Boolean).join(', ') || h.new_address}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Source: {h.location_source} &bull; Affected bookings: {h.affected_bookings_count}
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {new Date(h.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 4B. Optional Driver Service Settings */}
          <DriverServiceFields
            values={formData}
            onChange={(next) => setFormData(next)}
            errors={errors}
          />

          {/* 5. Description */}
          <div className="space-y-1">
            <label htmlFor="edit-desc" className="block text-xs font-bold text-slate-800">
              Description & Specifications
            </label>
            <textarea
              id="edit-desc"
              rows={4}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
            />
          </div>

          {/* Form Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => navigate('/owner/equipment')}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs flex items-center space-x-1.5 transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Media Management Modal */}
      {isMediaModalOpen && equipment && (
        <EquipmentMediaModal
          equipment={equipment}
          isOpen={isMediaModalOpen}
          onClose={() => setIsMediaModalOpen(false)}
        />
      )}
    </div>
  )
}
