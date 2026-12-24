import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Tractor,
  ArrowLeft,
  Upload,
  X,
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

export default function AddEquipment() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  const [categories, setCategories] = useState([])
  const [locations, setLocations] = useState([])
  const [isInitializing, setIsInitializing] = useState(true)

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    category_id: '',
    equipment_type: '',
    price_per_day: '',
    price_per_hour: '',
    location_id: user?.location_id ? String(user.location_id) : '',
    description: '',
  })

  // Selected media files to upload after creation
  const [selectedFiles, setSelectedFiles] = useState([])
  const [filePreviews, setFilePreviews] = useState([])

  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [uploadStatus, setUploadStatus] = useState('')

  useEffect(() => {
    let isMounted = true

    Promise.all([
      equipmentService.getCategories(),
      locationService.getLocations({ limit: 100 }),
    ])
      .then(([catRes, locRes]) => {
        if (isMounted) {
          if (catRes?.success && Array.isArray(catRes.data)) {
            setCategories(catRes.data)
            if (catRes.data.length > 0) {
              setFormData((prev) => ({
                ...prev,
                category_id: prev.category_id || String(catRes.data[0].id),
                equipment_type: prev.equipment_type || catRes.data[0].name,
              }))
            }
          }

          if (locRes?.success && Array.isArray(locRes.data)) {
            setLocations(locRes.data)
            if (locRes.data.length > 0) {
              setFormData((prev) => ({
                ...prev,
                location_id: prev.location_id || String(locRes.data[0].id),
              }))
            }
          }
          setIsInitializing(false)
        }
      })
      .catch((err) => {
        console.error('Initialization error:', err)
        if (isMounted) {
          toast.error('Failed to load categories or locations')
          setIsInitializing(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [user?.location_id])

  // Handle Category Change (auto-fill equipment_type if blank)
  const handleCategoryChange = (e) => {
    const catId = e.target.value
    const cat = categories.find((c) => String(c.id) === String(catId))
    setFormData((prev) => ({
      ...prev,
      category_id: catId,
      equipment_type: cat ? cat.name : prev.equipment_type,
    }))
  }

  // Handle File Selections
  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return

    const validFiles = []
    const previews = []

    for (const file of files) {
      const isImg = file.type.startsWith('image/')
      const isVid = file.type.startsWith('video/')

      if (!isImg && !isVid) {
        toast.error(`"${file.name}" is not a valid image or video`)
        continue
      }

      const maxSize = isVid ? 25 * 1024 * 1024 : 10 * 1024 * 1024
      if (file.size > maxSize) {
        toast.error(`"${file.name}" exceeds allowed file size`)
        continue
      }

      validFiles.push(file)
      previews.push({
        url: URL.createObjectURL(file),
        name: file.name,
        type: isVid ? 'VIDEO' : 'IMAGE',
        size: (file.size / (1024 * 1024)).toFixed(1),
      })
    }

    setSelectedFiles((prev) => [...prev, ...validFiles])
    setFilePreviews((prev) => [...prev, ...previews])
  }

  const handleRemoveFile = (index) => {
    URL.revokeObjectURL(filePreviews[index].url)
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index))
    setFilePreviews((prev) => prev.filter((_, i) => i !== index))
  }

  // Validation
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
      setUploadStatus('Saving equipment listing...')

      const payload = {
        name: formData.name.trim(),
        category_id: Number(formData.category_id),
        equipment_type: formData.equipment_type.trim() || undefined,
        location_id: Number(formData.location_id),
        price_per_day: Number(formData.price_per_day),
        description: formData.description.trim() || undefined,
      }

      if (formData.price_per_hour) {
        payload.price_per_hour = Number(formData.price_per_hour)
      }

      const res = await equipmentService.createEquipment(payload)

      if (res?.success && res.data?.equipmentId) {
        const newEquipmentId = res.data.equipmentId

        // Upload media files if any were selected
        let failedUploads = 0
        if (selectedFiles.length > 0) {
          setUploadStatus(`Uploading ${selectedFiles.length} media files to Cloudinary...`)
          for (let i = 0; i < selectedFiles.length; i++) {
            try {
              setUploadStatus(`Uploading media ${i + 1} of ${selectedFiles.length}...`)
              await equipmentService.uploadEquipmentMedia(newEquipmentId, selectedFiles[i])
            } catch (mediaErr) {
              failedUploads += 1
              console.warn('Media upload warning:', mediaErr)
            }
          }
        }

        if (failedUploads > 0) {
          toast.error(
            `Equipment listed, but ${failedUploads} of ${selectedFiles.length} media file(s) failed to upload. You can retry from My Equipment.`
          )
        } else {
          toast.success('Equipment listed successfully! Sent for admin verification.')
        }
        navigate('/owner/equipment')
      } else {
        toast.error(res?.message || 'Failed to list equipment')
      }
    } catch (err) {
      console.error('Create equipment error:', err)
      const msg = err.response?.data?.message || err.message || 'Failed to create equipment'
      toast.error(msg)
      setErrors((prev) => ({ ...prev, general: msg }))
    } finally {
      setIsSubmitting(false)
      setUploadStatus('')
    }
  }

  if (isInitializing) {
    return (
      <div className="p-12 text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-700 mx-auto" />
        <p className="text-xs text-slate-500 font-semibold">Loading equipment configuration...</p>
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
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shadow-xs">
              <Tractor className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                Add Machinery Listing
              </h1>
              <p className="text-xs text-slate-500">
                List your agricultural machinery for verified farmers to rent.
              </p>
            </div>
          </div>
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
            <label htmlFor="equip-name" className="block text-xs font-bold text-slate-800">
              Machinery Name & Model <span className="text-red-500">*</span>
            </label>
            <input
              id="equip-name"
              type="text"
              required
              placeholder="e.g. Mahindra 575 DI 45 HP Tractor with Trolley"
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
              <label htmlFor="equip-category" className="block text-xs font-bold text-slate-800">
                Equipment Category <span className="text-red-500">*</span>
              </label>
              <select
                id="equip-category"
                value={formData.category_id}
                onChange={handleCategoryChange}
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
              <label htmlFor="equip-type" className="block text-xs font-bold text-slate-800">
                Sub-Type or Specific Model
              </label>
              <input
                id="equip-type"
                type="text"
                placeholder="e.g. Rotavator / Combine / Disc Plough"
                value={formData.equipment_type}
                onChange={(e) => setFormData({ ...formData, equipment_type: e.target.value })}
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
              />
            </div>
          </div>

          {/* 3. Pricing Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="equip-price-day" className="block text-xs font-bold text-slate-800">
                Daily Rental Rate (₹ / Day) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="equip-price-day"
                  type="number"
                  min="1"
                  step="1"
                  required
                  placeholder="e.g. 1500"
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
              <label htmlFor="equip-price-hour" className="block text-xs font-bold text-slate-800">
                Hourly Rental Rate (₹ / Hour, Optional)
              </label>
              <div className="relative">
                <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="equip-price-hour"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="e.g. 350"
                  value={formData.price_per_hour}
                  onChange={(e) => setFormData({ ...formData, price_per_hour: e.target.value })}
                  className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* 4. Machinery Location Area */}
          <div className="space-y-1">
            <label htmlFor="equip-location" className="block text-xs font-bold text-slate-800">
              Equipment Operating Location <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="equip-location"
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

          {/* 5. Description */}
          <div className="space-y-1">
            <label htmlFor="equip-desc" className="block text-xs font-bold text-slate-800">
              Description & Specifications (Optional)
            </label>
            <textarea
              id="equip-desc"
              rows={3}
              placeholder="Mention tractor horsepower, fuel condition, driver availability, attachments included, or specific operating conditions..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
            />
          </div>

          {/* 6. Media Upload Section */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div>
              <div className="text-xs font-bold text-slate-800">Machinery Photos & Video</div>
              <p className="text-[11px] text-slate-500">
                Add photos now or manage them anytime from My Equipment.
              </p>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              multiple
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              className="hidden"
              id="new-equip-files"
            />

            <label
              htmlFor="new-equip-files"
              className="cursor-pointer p-4 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 hover:border-emerald-300 flex flex-col items-center justify-center space-y-2 transition-colors block text-center"
            >
              <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shadow-2xs">
                <Upload className="w-5 h-5" />
              </div>
              <div className="text-xs font-bold text-slate-800">
                Click to attach machinery photos or demo video
              </div>
              <p className="text-[10px] text-slate-400">
                JPG, PNG, WEBP (max 10MB) or MP4 (max 25MB). You can select multiple files.
              </p>
            </label>

            {/* Selected File Previews */}
            {filePreviews.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                {filePreviews.map((f, idx) => (
                  <div
                    key={idx}
                    className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-video flex items-center justify-center group"
                  >
                    {f.type === 'VIDEO' ? (
                      <video src={f.url} className="w-full h-full object-cover" />
                    ) : (
                      <img src={f.url} alt={f.name} className="w-full h-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(idx)}
                      className="absolute top-1 right-1 p-1 bg-black/60 hover:bg-red-600 text-white rounded-md transition-colors"
                      title="Remove"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[9px] px-1 py-0.5 rounded font-mono">
                      {f.size}MB
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Progress / Status Notice */}
          {uploadStatus && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center space-x-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600 shrink-0" />
              <span>{uploadStatus}</span>
            </div>
          )}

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
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>List Machinery</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
