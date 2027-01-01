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
import useLanguage from '../../hooks/useLanguage'
import SpeakButton from '../../components/common/SpeakButton'
import equipmentService from '../../services/equipmentService'
import locationService from '../../services/locationService'
import PickupLocationPicker from '../../components/owner/PickupLocationPicker'
import DriverServiceFields from '../../components/owner/DriverServiceFields'

export default function AddEquipment() {
  const { user } = useAuth()
  const { language, t } = useLanguage()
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
              setFormData((prev) => {
                const chosenId = prev.location_id || String(locRes.data[0].id)
                const locMatch = locRes.data.find((l) => String(l.id) === String(chosenId)) || locRes.data[0]
                return {
                  ...prev,
                  location_id: chosenId,
                  pickup_village: prev.pickup_village || locMatch?.village || '',
                  pickup_mandal: prev.pickup_mandal || locMatch?.mandal || '',
                  pickup_district: prev.pickup_district || locMatch?.district || '',
                  pickup_pin_code: prev.pickup_pin_code || locMatch?.pin_code || '',
                  pickup_latitude:
                    prev.pickup_latitude || (locMatch?.latitude != null ? String(locMatch.latitude) : ''),
                  pickup_longitude:
                    prev.pickup_longitude || (locMatch?.longitude != null ? String(locMatch.longitude) : ''),
                }
              })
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

    setSelectedFiles((prev) => prev.concat(validFiles))
    setFilePreviews((prev) => prev.concat(previews))
    if (validFiles.length > 0) {
      setErrors((prev) => ({ ...prev, media: null }))
    }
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

    if (!formData.pickup_address || formData.pickup_address.trim().length < 3) {
      newErrors.pickup_address =
        language === 'te'
          ? 'యంత్రం తీసుకునే చిరునామా కనీసం 3 అక్షరాలు ఉండాలి'
          : 'Pickup address / landmark is required (minimum 3 characters)'
    }

    if (formData.pickup_pin_code && !/^\d{6}$/.test(formData.pickup_pin_code.trim())) {
      newErrors.pickup_pin_code =
        language === 'te' ? 'పిన్ కోడ్ 6 అంకెలుగా ఉండాలి' : 'PIN code must be a 6-digit number'
    }

    const hasLat = String(formData.pickup_latitude || '').trim() !== ''
    const hasLng = String(formData.pickup_longitude || '').trim() !== ''
    if (hasLat !== hasLng) {
      newErrors.pickup_coordinates = 'Both latitude and longitude must be entered together'
    } else if (hasLat && hasLng) {
      const lat = Number(formData.pickup_latitude)
      const lng = Number(formData.pickup_longitude)
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        newErrors.pickup_coordinates = 'Enter valid latitude (-90..90) and longitude (-180..180)'
      }
    }

    if (selectedFiles.length === 0) {
      newErrors.media =
        language === 'te'
          ? 'దయచేసి కనీసం ఒక యంత్రం ఫోటో లేదా వీడియోను అప్‌లోడ్ చేయండి.'
          : 'Please upload at least one photo or video of your equipment before submitting.'
    }

    if (formData.driver_service_available) {
      const dc = Number(formData.driver_charge)
      if (!formData.driver_charge || isNaN(dc) || dc <= 0) {
        newErrors.driver_charge = 'Please enter a valid driver charge greater than 0'
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) {
      toast.error(
        selectedFiles.length === 0
          ? language === 'te'
            ? 'కనీసం ఒక ఫోటో లేదా వీడియో తప్పనిసరి.'
            : 'Please upload at least one photo or video of your equipment before submitting.'
          : 'Please fix the errors in the form'
      )
      return
    }

    try {
      setIsSubmitting(true)
      setUploadStatus(
        language === 'te'
          ? `${selectedFiles.length} మీడియా ఫైల్(ల)తో యంత్రం వివరాలు సేవ్ అవుతున్నాయి...`
          : `Uploading ${selectedFiles.length} photo/video file(s) & creating listing...`
      )

      const submitForm = new FormData()
      submitForm.append('name', formData.name.trim())
      submitForm.append('category_id', String(Number(formData.category_id)))
      if (formData.equipment_type.trim()) {
        submitForm.append('equipment_type', formData.equipment_type.trim())
      }
      submitForm.append('location_id', String(Number(formData.location_id)))
      submitForm.append('price_per_day', String(Number(formData.price_per_day)))
      if (formData.price_per_hour) {
        submitForm.append('price_per_hour', String(Number(formData.price_per_hour)))
      }
      if (formData.description.trim()) {
        submitForm.append('description', formData.description.trim())
      }
      submitForm.append('pickup_address', formData.pickup_address.trim())
      if (formData.pickup_village.trim()) submitForm.append('pickup_village', formData.pickup_village.trim())
      if (formData.pickup_mandal.trim()) submitForm.append('pickup_mandal', formData.pickup_mandal.trim())
      if (formData.pickup_district.trim()) submitForm.append('pickup_district', formData.pickup_district.trim())
      if (formData.pickup_pin_code.trim()) submitForm.append('pickup_pin_code', formData.pickup_pin_code.trim())
      submitForm.append('pickup_location_source', formData.pickup_location_source || 'MANUAL')

      if (String(formData.pickup_latitude).trim() !== '' && String(formData.pickup_longitude).trim() !== '') {
        submitForm.append('pickup_latitude', String(Number(formData.pickup_latitude)))
        submitForm.append('pickup_longitude', String(Number(formData.pickup_longitude)))
      }

      submitForm.append('driver_service_available', formData.driver_service_available ? 'true' : 'false')
      if (formData.driver_service_available) {
        submitForm.append('driver_charge', String(Number(formData.driver_charge)))
        submitForm.append('driver_charge_type', formData.driver_charge_type || 'PER_DAY')
        submitForm.append('driver_count', String(Math.max(1, parseInt(formData.driver_count, 10) || 1)))
        if (formData.driver_available_schedule.trim()) {
          submitForm.append('driver_available_schedule', formData.driver_available_schedule.trim())
        }
        if (formData.driver_details.trim()) {
          submitForm.append('driver_details', formData.driver_details.trim())
        }
        if (Array.isArray(formData.driver_unavailable_dates) && formData.driver_unavailable_dates.length > 0) {
          submitForm.append('driver_unavailable_dates', JSON.stringify(formData.driver_unavailable_dates))
        }
      }

      for (const file of selectedFiles) {
        submitForm.append('media', file)
      }

      const res = await equipmentService.createEquipment(submitForm)

      if (res?.success && res.data?.equipmentId) {
        toast.success(t('owner.add.submittedSuccess'))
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
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 rounded-2xl bg-[#166534] text-white flex items-center justify-center shadow-xs shrink-0">
              <Tractor className="w-6 h-6 text-emerald-200" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {t('owner.add.title')}
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                {language === 'te'
                  ? 'రైతులకు అద్దెకు ఇవ్వడానికి ఈ 6 సులభ దశల్లో మీ యంత్రం వివరాలు చేర్చండి.'
                  : 'Follow these 6 simple steps to list your farm equipment for local farmers.'}
              </p>
            </div>
          </div>
          <SpeakButton
            text={`${t('owner.add.title')}. ${t('owner.add.step1')}. ${t('owner.add.step2')}. ${t('owner.add.step3')}. ${t('owner.add.step4')}. ${t('owner.add.step5')}. ${t('owner.add.step6')}.`}
            size="sm"
          />
        </div>

        {errors.general && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-sm text-red-800 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errors.general}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Step 1: Name */}
          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-2">
            <label htmlFor="equip-name" className="block text-sm font-extrabold text-slate-900">
              {t('owner.add.step1')} <span className="text-red-500">*</span>
            </label>
            <p className="text-xs text-slate-600">{t('owner.add.step1Hint')}</p>
            <input
              id="equip-name"
              type="text"
              required
              placeholder="e.g. Mahindra 575 DI 45 HP Tractor"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={`w-full p-3 text-sm bg-white border rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 transition-colors ${
                errors.name ? 'border-red-500' : 'border-slate-300 focus:border-emerald-600'
              }`}
            />
            {errors.name && <p className="text-xs text-red-600 font-semibold">{errors.name}</p>}
          </div>

          {/* Step 2: Category & Equipment Type Grid */}
          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">{t('owner.add.step2')}</h2>
              <p className="text-xs text-slate-600">{t('owner.add.step2Hint')}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="equip-category" className="block text-xs font-bold text-slate-800">
                  {language === 'te' ? 'యంత్రం విభాగం' : 'Category'} <span className="text-red-500">*</span>
                </label>
                <select
                  id="equip-category"
                  value={formData.category_id}
                  onChange={handleCategoryChange}
                  className="w-full p-3 text-sm bg-white border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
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
                  {language === 'te' ? 'మోడల్ / ఉప-రకం (ఐచ్ఛికం)' : 'Model or Type (Optional)'}
                </label>
                <input
                  id="equip-type"
                  type="text"
                  placeholder="e.g. Rotavator / Combine / 4WD"
                  value={formData.equipment_type}
                  onChange={(e) => setFormData({ ...formData, equipment_type: e.target.value })}
                  className="w-full p-3 text-sm bg-white border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Step 3: Rental Price */}
          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">{t('owner.add.step3')}</h2>
              <p className="text-xs text-slate-600">{t('owner.add.step3Hint')}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="equip-price-day" className="block text-xs font-bold text-slate-800">
                  {language === 'te' ? 'రోజుకు అద్దె (₹)' : 'Price per Day (₹)'} <span className="text-red-500">*</span>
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
                    className={`w-full pl-9 pr-3 py-3 text-sm bg-white border rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 transition-colors ${
                      errors.price_per_day ? 'border-red-500' : 'border-slate-300 focus:border-emerald-600'
                    }`}
                  />
                </div>
                {errors.price_per_day && (
                  <p className="text-xs text-red-600 font-semibold">{errors.price_per_day}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="equip-price-hour" className="block text-xs font-bold text-slate-800">
                  {language === 'te' ? 'గంటకు అద్దె (₹, ఐచ్ఛికం)' : 'Price per Hour (₹, Optional)'}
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
                    className="w-full pl-9 pr-3 py-3 text-sm bg-white border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Step 4: Machinery Location Area */}
          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-2">
            <label htmlFor="equip-location" className="block text-sm font-extrabold text-slate-900">
              {t('owner.add.step4')} <span className="text-red-500">*</span>
            </label>
            <p className="text-xs text-slate-600">{t('owner.add.step4Hint')}</p>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="equip-location"
                value={formData.location_id}
                onChange={(e) => {
                  const nextId = e.target.value
                  const locMatch = locations.find((l) => String(l.id) === String(nextId))
                  setFormData((prev) => ({
                    ...prev,
                    location_id: nextId,
                    pickup_village: locMatch?.village || prev.pickup_village,
                    pickup_mandal: locMatch?.mandal || prev.pickup_mandal,
                    pickup_district: locMatch?.district || prev.pickup_district,
                    pickup_pin_code: locMatch?.pin_code || prev.pickup_pin_code,
                    pickup_latitude:
                      prev.pickup_location_source === 'GPS'
                        ? prev.pickup_latitude
                        : locMatch?.latitude != null
                        ? String(locMatch.latitude)
                        : prev.pickup_latitude,
                    pickup_longitude:
                      prev.pickup_location_source === 'GPS'
                        ? prev.pickup_longitude
                        : locMatch?.longitude != null
                        ? String(locMatch.longitude)
                        : prev.pickup_longitude,
                  }))
                }}
                className="w-full pl-9 pr-3 py-3 text-sm bg-white border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.village ? `${loc.village}, ` : ''}{loc.mandal ? `${loc.mandal}, ` : ''}{loc.district} ({loc.state})
                  </option>
                ))}
              </select>
            </div>
            <div className="pt-2">
              <PickupLocationPicker
                values={formData}
                onChange={(next) => setFormData(next)}
                errors={errors}
              />
            </div>
            <div className="pt-2">
              <label htmlFor="equip-desc" className="block text-xs font-bold text-slate-800 mb-1">
                {language === 'te' ? 'అదనపు వివరాలు (ఐచ్ఛికం)' : 'Extra Notes for Farmers (Optional)'}
              </label>
              <textarea
                id="equip-desc"
                rows={2}
                placeholder={
                  language === 'te'
                    ? 'హార్స్‌పవర్, డ్రైవర్ అందుబాటులో ఉన్నారా, ఇతర వివరాలు...'
                    : 'Horsepower, attachments, fuel policy...'
                }
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full p-3 text-sm bg-white border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
              />
            </div>
          </div>

          {/* Optional Step: Owner-Provided Driver Service */}
          <DriverServiceFields
            values={formData}
            onChange={(next) => setFormData(next)}
            errors={errors}
          />

          {/* Step 5: Mandatory Media Upload Section */}
          <div className={`p-4 rounded-2xl border space-y-3 ${errors.media ? 'bg-red-50/50 border-red-300' : 'bg-slate-50/70 border-slate-200'}`}>
            <div>
              <div className="text-sm font-extrabold text-slate-900">
                {t('owner.add.step5')} <span className="text-red-600">* ({language === 'te' ? 'తప్పనిసరి' : 'Required'})</span>
              </div>
              <p className="text-xs text-slate-600">{t('owner.add.step5Hint')}</p>
            </div>
            {errors.media && (
              <p className="text-xs font-bold text-red-700 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errors.media}</span>
              </p>
            )}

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

          {/* Step 6: Submit for Approval */}
          <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-extrabold text-[#166534]">{t('owner.add.step6')}</p>
              <p className="text-xs text-slate-600">
                {language === 'te'
                  ? 'సమర్పించిన తర్వాత ఏరియా అడ్మిన్ తనిఖీ చేసి ఆమోదిస్తారు.'
                  : 'Once submitted, your Area Admin reviews and approves the listing.'}
              </p>
            </div>
            <div className="flex items-center space-x-3 shrink-0">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => navigate('/owner/equipment')}
                className="px-4 py-3 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-sm font-bold transition-colors"
              >
                {t('common.cancel')}
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-3 bg-[#166534] hover:bg-emerald-900 text-white rounded-xl text-sm font-bold shadow-xs flex items-center space-x-2 transition-colors"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{language === 'te' ? 'పంపబడుతోంది...' : 'Submitting...'}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t('owner.add.submitBtn')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
