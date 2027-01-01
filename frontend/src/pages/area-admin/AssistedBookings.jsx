import { useState, useEffect, useMemo, useCallback } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import {
  PhoneCall,
  Users,
  Tractor,
  Calendar,
  ShieldCheck,
  Search,
  MapPin,
  Navigation,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Star,
  Filter,
  Loader2,
  FileText,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useLanguage from '../../hooks/useLanguage'
import areaAdminService from '../../services/areaAdminService'
import equipmentService from '../../services/equipmentService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import { StarRatingDisplay } from '../../components/common/StarRating'
import BookingDriverSelector from '../../components/farmer/BookingDriverSelector'

const DELIVERY_PREFS = [
  { value: 'SELF_PICKUP', label: 'Farmer Picks Up from Equipment Location' },
  { value: 'OWNER_DELIVERY', label: 'Request Owner Delivery (Subject to Agreement)' },
  { value: 'AREA_HUB_PICKUP', label: 'Coordinate Handover via Regional Hub' },
]

export default function AssistedBookings() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { language } = useLanguage()
  const isTe = language === 'te'

  const initialFarmerId = searchParams.get('farmer_id') || ''
  const [step, setStep] = useState(initialFarmerId ? 2 : 1)

  // Step 1: Farmer Selection
  const [farmers, setFarmers] = useState([])
  const [loadingFarmers, setLoadingFarmers] = useState(true)
  const [farmerSearch, setFarmerSearch] = useState('')
  const [selectedFarmerId, setSelectedFarmerId] = useState(initialFarmerId)

  // Step 2: Equipment Selection (distance calculated from selected Farmer)
  const [equipmentList, setEquipmentList] = useState([])
  const [categories, setCategories] = useState([])
  const [loadingEquipment, setLoadingEquipment] = useState(false)
  const [selectedEquipmentId, setSelectedEquipmentId] = useState('')
  const [eqNameFilter, setEqNameFilter] = useState('')
  const [eqCategoryFilter, setEqCategoryFilter] = useState('')
  const [eqDistrictFilter, setEqDistrictFilter] = useState('')
  const [eqVillageFilter, setEqVillageFilter] = useState('')
  const [eqMaxPriceFilter, setEqMaxPriceFilter] = useState('')

  // Step 3: Booking Details
  const minDate = useMemo(() => new Date().toISOString().split('T')[0], [])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [bookingType, setBookingType] = useState('EQUIPMENT_ONLY')
  const [availabilitySnapshot, setAvailabilitySnapshot] = useState(null)
  const [deliveryPreference, setDeliveryPreference] = useState('SELF_PICKUP')
  const [notes, setNotes] = useState('')

  // Step 4: Submission
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Load Farmers in Area Admin jurisdiction / assignment
  const loadFarmers = useCallback(async () => {
    setLoadingFarmers(true)
    try {
      const res = await areaAdminService.getFarmers({ limit: 100 })
      if (res?.success && Array.isArray(res.data)) {
        setFarmers(res.data)
      }
    } catch (err) {
      console.error('Failed to load farmers:', err)
      toast.error(err?.message || 'Unable to load farmers in your area.')
    } finally {
      setLoadingFarmers(false)
    }
  }, [])

  // Load Categories & Farmers once
  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (!active) return
      equipmentService
        .getCategories()
        .then((res) => {
          if (active && res?.success && Array.isArray(res.data)) setCategories(res.data)
        })
        .catch(() => {})
      loadFarmers()
    })
    return () => {
      active = false
    }
  }, [loadFarmers])

  // Load Eligible Verified Available Equipment sorted nearest to selected Farmer
  const loadEquipmentForFarmer = useCallback(async (fId) => {
    setLoadingEquipment(true)
    try {
      const res = await areaAdminService.searchEquipment({
        farmer_id: fId || undefined,
        sort_by: 'nearest',
        limit: 100,
      })
      if (res?.success && Array.isArray(res.data)) {
        setEquipmentList(res.data)
      } else {
        setEquipmentList([])
      }
    } catch (err) {
      console.error('Failed to load equipment:', err)
      toast.error(err?.message || 'Unable to load eligible equipment.')
    } finally {
      setLoadingEquipment(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadEquipmentForFarmer(selectedFarmerId)
    })
    return () => {
      active = false
    }
  }, [selectedFarmerId, loadEquipmentForFarmer])

  const selectedFarmer = useMemo(
    () => farmers.find((f) => String(f.farmer_id) === String(selectedFarmerId)) || null,
    [farmers, selectedFarmerId]
  )

  const selectedEquipment = useMemo(
    () => equipmentList.find((e) => String(e.id) === String(selectedEquipmentId)) || null,
    [equipmentList, selectedEquipmentId]
  )

  const filteredFarmers = useMemo(() => {
    const q = farmerSearch.trim().toLowerCase()
    if (!q) return farmers
    return farmers.filter(
      (f) =>
        f.full_name?.toLowerCase().includes(q) ||
        f.phone?.toLowerCase().includes(q) ||
        String(f.farmer_id).includes(q) ||
        String(f.external_farmer_code || '').toLowerCase().includes(q) ||
        f.village?.toLowerCase().includes(q)
    )
  }, [farmers, farmerSearch])

  const filteredEquipment = useMemo(() => {
    return equipmentList.filter((e) => {
      if (eqNameFilter.trim()) {
        const q = eqNameFilter.trim().toLowerCase()
        const match =
          e.name?.toLowerCase().includes(q) ||
          e.owner_name?.toLowerCase().includes(q) ||
          e.equipment_type?.toLowerCase().includes(q)
        if (!match) return false
      }
      if (eqCategoryFilter && String(e.category_id) !== String(eqCategoryFilter)) return false
      if (eqDistrictFilter.trim()) {
        const d = (e.pickup_district || e.district || '').toLowerCase()
        if (!d.includes(eqDistrictFilter.trim().toLowerCase())) return false
      }
      if (eqVillageFilter.trim()) {
        const v = (e.pickup_village || e.village || '').toLowerCase()
        if (!v.includes(eqVillageFilter.trim().toLowerCase())) return false
      }
      if (eqMaxPriceFilter !== '' && !Number.isNaN(Number(eqMaxPriceFilter))) {
        if (Number(e.price_per_day || 0) > Number(eqMaxPriceFilter)) return false
      }
      return true
    })
  }, [equipmentList, eqNameFilter, eqCategoryFilter, eqDistrictFilter, eqVillageFilter, eqMaxPriceFilter])

  const calculations = useMemo(() => {
    if (!startDate || !endDate || !selectedEquipment) {
      return {
        rentalDays: 0,
        equipmentRentalAmount: 0,
        driverChargeAmount: 0,
        totalAmount: 0,
        advanceAmount: 0,
        remainingAmount: 0,
      }
    }
    const start = new Date(startDate)
    const end = new Date(endDate)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      return {
        rentalDays: 0,
        equipmentRentalAmount: 0,
        driverChargeAmount: 0,
        totalAmount: 0,
        advanceAmount: 0,
        remainingAmount: 0,
        error: 'End date must be after start date',
      }
    }
    if (availabilitySnapshot && availabilitySnapshot.equipmentId === Number(selectedEquipment.id)) {
      const includeDrv =
        bookingType === 'EQUIPMENT_WITH_DRIVER' && availabilitySnapshot.driverAvailable
      const eqRent = Number(availabilitySnapshot.equipmentRentalAmount || 0)
      const drvFee = includeDrv ? Number(availabilitySnapshot.driverChargeAmount || 0) : 0
      const total = includeDrv
        ? Number(availabilitySnapshot.totalWithDriver || eqRent + drvFee)
        : Number(availabilitySnapshot.totalWithEquipmentOnly || eqRent)
      const advance = includeDrv
        ? Number(availabilitySnapshot.advanceWithDriver || total * 0.2)
        : Number(availabilitySnapshot.advanceWithEquipmentOnly || total * 0.2)
      const remaining = Number((total - advance).toFixed(2))
      return {
        rentalDays: availabilitySnapshot.rentalDays,
        equipmentRentalAmount: eqRent,
        driverChargeAmount: drvFee,
        totalAmount: total,
        advanceAmount: advance,
        remainingAmount: remaining,
      }
    }
    const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
    const eqRent = Number((diffDays * Number(selectedEquipment.price_per_day || 0)).toFixed(2))
    const drvFee =
      bookingType === 'EQUIPMENT_WITH_DRIVER' && selectedEquipment.driver_service_available
        ? selectedEquipment.driver_charge_type === 'PER_BOOKING'
          ? Number(selectedEquipment.driver_charge || 0)
          : Number((diffDays * Number(selectedEquipment.driver_charge || 0)).toFixed(2))
        : 0
    const total = Number((eqRent + drvFee).toFixed(2))
    const advance = Number((total * 0.2).toFixed(2))
    const remaining = Number((total - advance).toFixed(2))
    return {
      rentalDays: diffDays,
      equipmentRentalAmount: eqRent,
      driverChargeAmount: drvFee,
      totalAmount: total,
      advanceAmount: advance,
      remainingAmount: remaining,
    }
  }, [startDate, endDate, selectedEquipment, bookingType, availabilitySnapshot])

  const handleConfirmBooking = async () => {
    if (!selectedFarmerId || !selectedEquipmentId || !startDate || !endDate || calculations.error) {
      toast.error(calculations.error || 'Please complete all required booking details.')
      return
    }
    setIsSubmitting(true)
    try {
      const res = await areaAdminService.createAssistedBooking({
        equipment_id: selectedEquipmentId,
        farmer_id: selectedFarmerId,
        start_date: startDate,
        end_date: endDate,
        booking_type: bookingType,
        delivery_preference: deliveryPreference,
        notes: notes.trim() || undefined,
      })
      if (res?.success) {
        toast.success(
          `Assisted Booking #${res.data?.bookingId || ''} submitted! Owner and Farmer have been notified.`
        )
        navigate('/area-admin/bookings')
      } else {
        toast.error(res?.message || 'Failed to create assisted booking')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to submit assisted booking')
    } finally {
      setIsSubmitting(false)
    }
  }

  const stepsMeta = [
    { num: 1, title: isTe ? 'రైతును ఎంచుకోండి' : 'Select Farmer', icon: Users },
    { num: 2, title: isTe ? 'యంత్రాన్ని ఎంచుకోండి' : 'Select Equipment', icon: Tractor },
    { num: 3, title: isTe ? 'బుకింగ్ వివరాలు' : 'Booking Details', icon: Calendar },
    { num: 4, title: isTe ? 'సమీక్ష & నిర్ధారణ' : 'Review & Confirm', icon: CheckCircle2 },
  ]

  const pickupLocationSummary = selectedEquipment
    ? [
        selectedEquipment.pickup_address,
        selectedEquipment.pickup_village || selectedEquipment.village,
        selectedEquipment.pickup_mandal || selectedEquipment.mandal,
        selectedEquipment.pickup_district || selectedEquipment.district,
        selectedEquipment.pickup_pin_code || selectedEquipment.pin_code,
      ]
        .filter(Boolean)
        .join(', ')
    : ''

  return (
    <div className="space-y-6 text-left max-w-6xl mx-auto">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f0fdf4] text-[#166534] border border-green-200 text-xs font-extrabold">
              <PhoneCall className="w-3.5 h-3.5" />
              {isTe ? 'ఏరియా అడ్మిన్ సహాయ బుకింగ్' : 'Assisted Booking'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#1e293b]">
            {isTe ? 'రైతు కోసం సులభ బుకింగ్ (4 దశలు)' : 'Create Assisted Booking (4 Simple Steps)'}
          </h1>
          <p className="text-xs sm:text-sm text-[#64748b]">
            Area Admin assists the farmer; booking belongs to the Farmer and still requires Owner acceptance & 20% advance payment.
          </p>
        </div>
        <Link
          to="/area-admin/bookings"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold shrink-0"
        >
          <FileText className="w-4 h-4" />
          <span>Manage All Bookings</span>
        </Link>
      </div>

      {/* 4-Step Progress Stepper */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stepsMeta.map((s) => {
          const Icon = s.icon
          const isCurrent = step === s.num
          const isCompleted =
            (s.num === 1 && Boolean(selectedFarmerId) && step > 1) ||
            (s.num === 2 && Boolean(selectedEquipmentId) && step > 2) ||
            (s.num === 3 && Boolean(startDate && endDate && !calculations.error) && step > 3)

          const canJump =
            s.num === 1 ||
            (s.num === 2 && Boolean(selectedFarmerId)) ||
            (s.num === 3 && Boolean(selectedFarmerId && selectedEquipmentId)) ||
            (s.num === 4 && Boolean(selectedFarmerId && selectedEquipmentId && startDate && endDate && !calculations.error))

          return (
            <button
              key={s.num}
              type="button"
              disabled={!canJump}
              onClick={() => canJump && setStep(s.num)}
              className={`p-3.5 rounded-2xl border text-left transition-all flex items-center gap-3 ${
                isCurrent
                  ? 'bg-[#166534] text-white border-[#166534] shadow-sm'
                  : isCompleted
                  ? 'bg-[#f0fdf4] text-[#166534] border-green-300 cursor-pointer'
                  : canJump
                  ? 'bg-white text-slate-800 border-slate-200 hover:border-[#166534] cursor-pointer'
                  : 'bg-slate-50 text-slate-400 border-slate-200 opacity-70 cursor-not-allowed'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-black text-sm ${
                  isCurrent ? 'bg-white/20 text-white' : isCompleted ? 'bg-[#166534] text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {isCompleted ? <CheckCircle2 className="w-5 h-5" /> : <Icon className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <span className={`block text-[10px] font-bold uppercase ${isCurrent ? 'text-green-100' : 'text-slate-500'}`}>
                  Step {s.num} of 4
                </span>
                <span className="block text-xs sm:text-sm font-extrabold truncate">{s.title}</span>
              </div>
            </button>
          )
        })}
      </div>

      {/* STEP 1: SELECT FARMER */}
      {step === 1 && (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-[#1e293b]">STEP 1: Select Farmer</h2>
              <p className="text-xs sm:text-sm text-[#64748b]">
                Showing active farmers within your assigned jurisdiction or allocation list.
              </p>
            </div>
            <div className="relative sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={farmerSearch}
                onChange={(e) => setFarmerSearch(e.target.value)}
                placeholder="Search by Name, Mobile, or Farmer ID..."
                className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-300 bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534]"
              />
            </div>
          </div>

          {loadingFarmers ? (
            <div className="py-12 text-center">
              <LoadingSpinner size="md" label="Loading farmers in your jurisdiction..." />
            </div>
          ) : filteredFarmers.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-sm text-slate-600">
              No active farmers found matching your search inside your authorized jurisdiction.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredFarmers.map((f) => {
                const isSelected = String(f.farmer_id) === String(selectedFarmerId)
                return (
                  <button
                    key={f.farmer_id}
                    type="button"
                    onClick={() => {
                      setSelectedFarmerId(String(f.farmer_id))
                      setSelectedEquipmentId('')
                      setStep(2)
                    }}
                    className={`p-4 rounded-2xl border-2 text-left transition-all space-y-2 cursor-pointer ${
                      isSelected
                        ? 'bg-[#f0fdf4] border-[#166534] shadow-xs'
                        : 'bg-white border-slate-200 hover:border-[#166534]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-black text-slate-900">{f.full_name}</p>
                        <p className="text-xs font-mono font-bold text-[#166534]">
                          Farmer ID: #{f.farmer_id}
                          {f.external_farmer_code ? ` (${f.external_farmer_code})` : ''}
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#166534] text-[11px] font-bold">
                        Select
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-700">
                      Mobile: {f.phone}
                    </p>
                    <p className="text-xs text-slate-600 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#166534] shrink-0 mt-0.5" />
                      <span>
                        {[f.village, f.mandal, f.district].filter(Boolean).join(', ') || 'Location Assigned'}
                      </span>
                    </p>
                  </button>
                )
              })}
            </div>
          )}

          {selectedFarmer && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#166534] text-white text-sm font-black cursor-pointer"
              >
                <span>Next: Select Equipment</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: SELECT EQUIPMENT */}
      {step === 2 && (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-[#1e293b]">STEP 2: Select Equipment</h2>
              <p className="text-xs sm:text-sm text-[#64748b]">
                Showing verified &amp; available machinery sorted nearest to{' '}
                <strong>{selectedFarmer?.full_name || 'Farmer'}</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer self-start"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Change Farmer</span>
            </button>
          </div>

          {/* Search & Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 p-3.5 rounded-2xl bg-[#f8fafc] border border-slate-200">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={eqNameFilter}
                onChange={(e) => setEqNameFilter(e.target.value)}
                placeholder="Equipment name or owner..."
                className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 bg-white"
              />
            </div>

            <select
              value={eqCategoryFilter}
              onChange={(e) => setEqCategoryFilter(e.target.value)}
              className="min-h-[40px] px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={eqVillageFilter || eqDistrictFilter}
              onChange={(e) => {
                setEqVillageFilter(e.target.value)
                setEqDistrictFilter('')
              }}
              placeholder="Filter Village..."
              className="min-h-[40px] px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white"
            />

            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min="0"
                value={eqMaxPriceFilter}
                onChange={(e) => setEqMaxPriceFilter(e.target.value)}
                placeholder="Max ₹/day"
                className="w-full min-h-[40px] pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-300 bg-white"
              />
            </div>
          </div>

          {loadingEquipment ? (
            <div className="py-12 text-center">
              <LoadingSpinner size="md" label="Loading nearest verified available machinery..." />
            </div>
          ) : filteredEquipment.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-sm text-slate-600">
              No verified and available machinery matched your filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredEquipment.map((eq) => {
                const isSelected = String(eq.id) === String(selectedEquipmentId)
                const eqLoc = [eq.pickup_village || eq.village, eq.pickup_mandal || eq.mandal, eq.pickup_district || eq.district]
                  .filter(Boolean)
                  .join(', ')
                return (
                  <div
                    key={eq.id}
                    className={`rounded-2xl border-2 overflow-hidden flex flex-col justify-between transition-all ${
                      isSelected ? 'border-[#166534] bg-[#f0fdf4]/40 shadow-sm' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div>
                      <div className="h-40 bg-slate-100 relative overflow-hidden flex items-center justify-center">
                        {eq.thumbnail_url ? (
                          <img src={eq.thumbnail_url} alt={eq.name} className="w-full h-full object-cover" />
                        ) : (
                          <Tractor className="w-10 h-10 text-slate-400" />
                        )}
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#166534] text-[11px] font-bold border border-emerald-200">
                          {eq.status}
                        </span>
                        {eq.distance_km !== null && eq.distance_km !== undefined && (
                          <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 text-[#166534] text-[11px] font-extrabold border border-green-300 shadow-xs">
                            <Navigation className="w-3 h-3" />
                            {Number(eq.distance_km).toFixed(1)} km from Farmer
                          </span>
                        )}
                      </div>

                      <div className="p-4 space-y-2">
                        <h3 className="text-base font-black text-slate-900 line-clamp-1">{eq.name}</h3>
                        <p className="text-xs font-semibold text-slate-600">
                          Owner: <strong className="text-slate-800">{eq.owner_name || 'Verified Owner'}</strong>
                        </p>
                        <p className="text-xs text-slate-600 flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#166534] shrink-0 mt-0.5" />
                          <span>{eqLoc || 'Regional Location'}</span>
                        </p>
                        <div className="flex items-center justify-between pt-1">
                          <StarRatingDisplay averageRating={eq.average_rating} totalReviews={eq.total_reviews} compact />
                          <span className="text-base font-black text-[#166534]">
                            ₹{Number(eq.price_per_day || 0).toLocaleString('en-IN')}/day
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 pb-4">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEquipmentId(String(eq.id))
                          setStep(3)
                        }}
                        className="w-full py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs sm:text-sm font-black cursor-pointer"
                      >
                        {isSelected ? 'Selected — Continue' : 'Select This Equipment'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* STEP 3: ENTER BOOKING DETAILS */}
      {step === 3 && (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-[#1e293b]">STEP 3: Enter Booking Details</h2>
              <p className="text-xs sm:text-sm text-[#64748b]">
                For <strong>{selectedFarmer?.full_name}</strong> &bull; Machinery:{' '}
                <strong>{selectedEquipment?.name}</strong> (₹{Number(selectedEquipment?.price_per_day || 0).toLocaleString('en-IN')}/day)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer self-start"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Change Equipment</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold text-slate-800">
                Rental Start Date
              </label>
              <input
                type="date"
                min={minDate}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#166534] focus:outline-none"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold text-slate-800">
                Rental End Date
              </label>
              <input
                type="date"
                min={startDate || minDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#166534] focus:outline-none"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold text-slate-800">
                Pickup / Delivery Preference
              </label>
              <select
                value={deliveryPreference}
                onChange={(e) => setDeliveryPreference(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-[#166534] focus:outline-none"
              >
                {DELIVERY_PREFS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold text-slate-800">
                Registered Pickup Area Preview
              </label>
              <div className="min-h-[46px] px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-green-200 bg-[#f0fdf4] text-[#166534] font-semibold flex items-center gap-2">
                <MapPin className="w-4 h-4 shrink-0" />
                <span>{pickupLocationSummary || 'Exact pickup directions unlock after owner acceptance'}</span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs sm:text-sm font-bold text-slate-800">
              Optional Instructions / Assistance Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Farmer visited Tirupati regional hub for booking assistance; needs rotavator blade check before pickup."
              className="w-full p-3.5 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#166534] focus:outline-none"
            />
          </div>

          {calculations.error && (
            <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-3.5 py-2 rounded-xl">
              {calculations.error}
            </p>
          )}

          {/* Optional Owner-Provided Driver Choice & Live Availability */}
          {selectedEquipment && startDate && endDate && !calculations.error && (
            <BookingDriverSelector
              equipmentId={selectedEquipment.id}
              startDate={startDate}
              endDate={endDate}
              selectedType={bookingType}
              onSelectType={setBookingType}
              onAvailabilityChange={setAvailabilitySnapshot}
            />
          )}

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              disabled={!startDate || !endDate || Boolean(calculations.error)}
              onClick={() => setStep(4)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#166534] hover:bg-[#14532d] disabled:opacity-50 text-white text-sm font-black cursor-pointer"
            >
              <span>Review &amp; Confirm</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: REVIEW & CONFIRM */}
      {step === 4 && (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-7 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-[#166534] text-xs font-extrabold">
                FINAL REVIEW &bull; SOURCE: AREA_ADMIN_ASSISTED
              </span>
              <h2 className="text-xl font-black text-slate-900 mt-1">STEP 4: Review and Confirm Assisted Booking</h2>
            </div>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer self-start"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Edit Details</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="text-[11px] uppercase font-bold text-slate-500">Beneficiary Farmer</span>
              <p className="text-base font-black text-slate-900">{selectedFarmer?.full_name}</p>
              <p className="text-xs text-slate-700">Mobile: {selectedFarmer?.phone}</p>
              <p className="text-xs text-slate-600">
                {[selectedFarmer?.village, selectedFarmer?.mandal, selectedFarmer?.district].filter(Boolean).join(', ')}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="text-[11px] uppercase font-bold text-slate-500">Equipment &amp; Owner</span>
              <p className="text-base font-black text-slate-900">{selectedEquipment?.name}</p>
              <p className="text-xs text-slate-700">
                Owner: <strong>{selectedEquipment?.owner_name || 'Verified Owner'}</strong>
              </p>
              <p className="text-xs text-slate-600 flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                {selectedEquipment?.total_reviews > 0
                  ? `${selectedEquipment.average_rating} (${selectedEquipment.total_reviews} reviews)`
                  : 'Verified Equipment'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-200 space-y-1">
              <span className="text-[11px] uppercase font-bold text-[#166534]">Dates &amp; Pickup</span>
              <p className="text-base font-black text-slate-900">
                {startDate} &rarr; {endDate} ({calculations.rentalDays} days)
              </p>
              <p className="text-xs text-slate-700">
                {DELIVERY_PREFS.find((p) => p.value === deliveryPreference)?.label}
              </p>
              <p className="text-xs text-slate-600">{pickupLocationSummary}</p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 text-white grid grid-cols-1 sm:grid-cols-4 gap-4 items-center">
            <div>
              <span className="text-xs text-slate-300 block">Booking Type</span>
              <span className="text-sm font-black text-green-300">
                {bookingType === 'EQUIPMENT_WITH_DRIVER' ? 'Equipment + Driver' : 'Equipment Only'}
              </span>
              {calculations.driverChargeAmount > 0 && (
                <span className="text-[11px] text-slate-300 block">
                  Driver Fee: +₹{calculations.driverChargeAmount.toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <div>
              <span className="text-xs text-slate-300 block">Total Rental Amount</span>
              <span className="text-xl font-black">₹{calculations.totalAmount.toLocaleString('en-IN')}</span>
            </div>
            <div>
              <span className="text-xs text-green-300 block font-bold">20% Advance (Due After Owner Accepts)</span>
              <span className="text-2xl font-black text-green-400">
                ₹{calculations.advanceAmount.toLocaleString('en-IN')}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-300 block">Remaining Amount (80%)</span>
              <span className="text-xl font-black">₹{calculations.remainingAmount.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              After submission, both Owner and Farmer receive immediate notifications. The Owner uses normal Accept/Reject workflow, and the Farmer completes 20% advance payment cleanly.
            </span>
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-5 py-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 cursor-pointer"
            >
              Back to Edit
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleConfirmBooking}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-[#166534] hover:bg-[#14532d] disabled:opacity-60 text-white text-sm sm:text-base font-black shadow-sm cursor-pointer"
            >
              {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
              <span>{isSubmitting ? 'Submitting Assisted Booking...' : 'Confirm Assisted Booking'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
