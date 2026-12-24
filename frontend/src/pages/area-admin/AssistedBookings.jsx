import { useState, useEffect, useMemo, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import {
  PhoneCall,
  Users,
  Tractor,
  Calendar,
  ShieldCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import areaAdminService from '../../services/areaAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'

export default function AssistedBookings() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const adminLocationId = user?.location_id || user?.locationId
  const initialFarmerId = searchParams.get('farmer_id')

  // Form State
  const [selectedFarmerId, setSelectedFarmerId] = useState(initialFarmerId || '')
  const [selectedEquipmentId, setSelectedEquipmentId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [notes, setNotes] = useState('')

  // Data Lists
  const [farmers, setFarmers] = useState([])
  const [equipmentList, setEquipmentList] = useState([])
  const [loadingFarmers, setLoadingFarmers] = useState(true)
  const [loadingEquipment, setLoadingEquipment] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Search filter inside lists
  const [farmerSearch, setFarmerSearch] = useState('')
  const [equipmentSearch, setEquipmentSearch] = useState('')

  // Minimum date today
  const minDate = useMemo(() => new Date().toISOString().split('T')[0], [])

  // 1. Fetch Farmers
  const loadFarmers = useCallback(() => {
    let isMounted = true
    areaAdminService
      .getFarmers({ limit: 100 })
      .then((res) => {
        if (isMounted) {
          if (res?.success && Array.isArray(res.data)) {
            setFarmers(res.data)
          }
          setLoadingFarmers(false)
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Failed to load farmers for assisted booking:', err)
          toast.error('Unable to load regional farmers list.')
          setLoadingFarmers(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [])

  // 2. Fetch Available Equipment in Area
  const loadEquipment = useCallback(() => {
    let isMounted = true
    areaAdminService
      .searchEquipment({
        location_id: adminLocationId || undefined,
        limit: 100,
      })
      .then((res) => {
        if (isMounted) {
          if (res?.success && Array.isArray(res.data)) {
            setEquipmentList(res.data)
          }
          setLoadingEquipment(false)
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Failed to load equipment for assisted booking:', err)
          toast.error('Unable to load available equipment.')
          setLoadingEquipment(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [adminLocationId])

  useEffect(() => {
    const cleanupFarmers = loadFarmers()
    const cleanupEquipment = loadEquipment()
    return () => {
      cleanupFarmers()
      cleanupEquipment()
    }
  }, [loadFarmers, loadEquipment])

  // Selected Farmer Object
  const selectedFarmer = useMemo(() => {
    return farmers.find((f) => String(f.farmer_id) === String(selectedFarmerId))
  }, [farmers, selectedFarmerId])

  // Selected Equipment Object
  const selectedEquipment = useMemo(() => {
    return equipmentList.find((e) => String(e.id) === String(selectedEquipmentId))
  }, [equipmentList, selectedEquipmentId])

  // Filtered lists for selector
  const filteredFarmers = useMemo(() => {
    if (!farmerSearch.trim()) return farmers
    const term = farmerSearch.toLowerCase()
    return farmers.filter(
      (f) =>
        f.full_name?.toLowerCase().includes(term) ||
        f.phone?.includes(term) ||
        String(f.farmer_id).includes(term)
    )
  }, [farmers, farmerSearch])

  const filteredEquipment = useMemo(() => {
    if (!equipmentSearch.trim()) return equipmentList
    const term = equipmentSearch.toLowerCase()
    return equipmentList.filter(
      (e) =>
        e.name?.toLowerCase().includes(term) ||
        e.category_name?.toLowerCase().includes(term) ||
        e.equipment_type?.toLowerCase().includes(term)
    )
  }, [equipmentList, equipmentSearch])

  // Rental Duration & Cost Calculations
  const calculations = useMemo(() => {
    if (!startDate || !endDate || !selectedEquipment) {
      return { rentalDays: 0, totalAmount: 0, advanceAmount: 0 }
    }

    const start = new Date(startDate)
    const end = new Date(endDate)

    if (end <= start) {
      return { rentalDays: 0, totalAmount: 0, advanceAmount: 0, error: 'End date must be after start date' }
    }

    const diffTime = end.getTime() - start.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    const total = Number((diffDays * Number(selectedEquipment.price_per_day || 0)).toFixed(2))
    const advance = Number((total * 0.2).toFixed(2))

    return { rentalDays: diffDays, totalAmount: total, advanceAmount: advance }
  }, [startDate, endDate, selectedEquipment])

  // Form Submission
  const handleSubmitBooking = async (e) => {
    e.preventDefault()

    if (!selectedFarmerId) {
      toast.error('Please select a farmer.')
      return
    }
    if (!selectedEquipmentId) {
      toast.error('Please select agricultural equipment.')
      return
    }
    if (!startDate || !endDate) {
      toast.error('Please select rental start and end dates.')
      return
    }
    if (calculations.error) {
      toast.error(calculations.error)
      return
    }

    try {
      setIsSubmitting(true)
      const res = await areaAdminService.createAssistedBooking({
        equipment_id: selectedEquipmentId,
        farmer_id: selectedFarmerId,
        start_date: startDate,
        end_date: endDate,
        notes: notes.trim() || undefined,
      })

      if (res?.success) {
        toast.success(
          `Assisted booking #${res.data?.bookingId || ''} created successfully! Forwarded to owner for acceptance.`
        )
        navigate('/area-admin/bookings')
      } else {
        throw new Error(res?.message || 'Failed to create assisted booking.')
      }
    } catch (err) {
      console.error('Assisted booking error:', err)
      toast.error(err?.message || 'Failed to submit assisted booking request.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6 text-left max-w-5xl mx-auto">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
            Assisted Booking Desk
          </h1>
          <Badge variant="warning" size="sm">
            Area Admin Facilitation
          </Badge>
        </div>
        <p className="text-xs sm:text-sm text-[#64748b] mt-1">
          Help local farmers place reservations for agricultural equipment without needing smartphones.
        </p>
      </div>

      {/* Policy Reminder */}
      <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-[#166534] text-xs space-y-1">
        <div className="flex items-center gap-2 font-bold">
          <ShieldCheck className="w-4 h-4 text-[#22c55e]" />
          <span>Transparent Assisted Booking Workflow</span>
        </div>
        <p className="text-[11px] text-emerald-800 leading-relaxed">
          Assisted bookings follow the standard AgriRent lifecycle: 1) Booking is submitted on behalf of the farmer; 2) The equipment owner reviews and accepts/rejects the request; 3) Once accepted, the farmer locks the reservation by depositing the 20% advance. Area Admins cannot bypass owner acceptance or payment rules.
        </p>
      </div>

      <form onSubmit={handleSubmitBooking} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Form Fields (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Farmer Selection */}
            <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1e293b] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#166534]" />
                  <span>Step 1: Select Farmer</span>
                </span>
                {selectedFarmer && (
                  <Badge variant="success" size="sm">
                    Selected
                  </Badge>
                )}
              </div>

              {loadingFarmers ? (
                <div className="p-4 text-center">
                  <LoadingSpinner size="sm" label="Loading farmers in area..." />
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={farmerSearch}
                    onChange={(e) => setFarmerSearch(e.target.value)}
                    placeholder="Search farmer by name or phone..."
                    className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534]"
                  />

                  <select
                    value={selectedFarmerId}
                    onChange={(e) => setSelectedFarmerId(e.target.value)}
                    className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
                    required
                  >
                    <option value="">-- Choose a farmer from directory --</option>
                    {filteredFarmers.map((f) => (
                      <option key={f.farmer_id} value={f.farmer_id}>
                        {f.full_name} ({f.phone}) &bull; ID: #{f.farmer_id}
                      </option>
                    ))}
                  </select>

                  {selectedFarmer && (
                    <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 text-xs text-[#166534] space-y-1">
                      <p className="font-bold">{selectedFarmer.full_name}</p>
                      <p className="text-[11px] text-emerald-800">
                        Phone: {selectedFarmer.phone} &bull; Village: {selectedFarmer.village || 'Assigned Area'}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Step 2: Equipment Selection */}
            <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1e293b] flex items-center gap-2">
                  <Tractor className="w-4 h-4 text-[#166534]" />
                  <span>Step 2: Select Equipment</span>
                </span>
                {selectedEquipment && (
                  <Badge variant="success" size="sm">
                    Selected
                  </Badge>
                )}
              </div>

              {loadingEquipment ? (
                <div className="p-4 text-center">
                  <LoadingSpinner size="sm" label="Loading available machinery in area..." />
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={equipmentSearch}
                    onChange={(e) => setEquipmentSearch(e.target.value)}
                    placeholder="Search equipment by name or category..."
                    className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#166534]"
                  />

                  <select
                    value={selectedEquipmentId}
                    onChange={(e) => setSelectedEquipmentId(e.target.value)}
                    className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
                    required
                  >
                    <option value="">-- Choose verified equipment in area --</option>
                    {filteredEquipment.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.name} ({eq.category_name || eq.equipment_type}) &bull; ₹{eq.price_per_day}/day &bull; ID: #{eq.id}
                      </option>
                    ))}
                  </select>

                  {selectedEquipment && (
                    <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 text-xs text-[#166534] space-y-1">
                      <p className="font-bold">{selectedEquipment.name}</p>
                      <p className="text-[11px] text-emerald-800">
                        Category: {selectedEquipment.category_name || selectedEquipment.equipment_type} &bull; Daily Rate: ₹{selectedEquipment.price_per_day}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Step 3: Dates & Notes */}
            <div className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-3.5">
              <span className="text-xs font-bold text-[#1e293b] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#166534]" />
                <span>Step 3: Rental Schedule & Assistance Notes</span>
              </span>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#64748b]">Rental Start Date</label>
                  <input
                    type="date"
                    min={minDate}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#64748b]">Rental End Date</label>
                  <input
                    type="date"
                    min={startDate || minDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#64748b]">Assistance Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Farmer requested assistance in person at Tenali regional hub..."
                  className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Review & Submission Summary (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white p-6 rounded-3xl border border-[#e2e8f0] shadow-xs space-y-4 sticky top-24">
              <h3 className="text-base font-bold text-[#1e293b]">
                Booking Summary Review
              </h3>

              <div className="space-y-3 divide-y divide-[#f1f5f9] text-xs">
                <div className="pt-2">
                  <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Beneficiary Farmer</span>
                  <p className="font-bold text-[#1e293b]">
                    {selectedFarmer ? selectedFarmer.full_name : 'Not yet selected'}
                  </p>
                  {selectedFarmer && (
                    <p className="text-[11px] text-[#64748b]">{selectedFarmer.phone}</p>
                  )}
                </div>

                <div className="pt-2">
                  <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Machinery Item</span>
                  <p className="font-bold text-[#1e293b]">
                    {selectedEquipment ? selectedEquipment.name : 'Not yet selected'}
                  </p>
                  {selectedEquipment && (
                    <p className="text-[11px] text-[#64748b]">
                      ₹{selectedEquipment.price_per_day} per day
                    </p>
                  )}
                </div>

                <div className="pt-2">
                  <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Schedule</span>
                  <p className="font-bold text-[#1e293b]">
                    {startDate && endDate ? `${startDate} to ${endDate}` : 'Dates not set'}
                  </p>
                  <p className="text-[11px] text-[#64748b]">
                    Total: <strong>{calculations.rentalDays} days</strong>
                  </p>
                </div>

                <div className="pt-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#64748b]">
                    <span>Total Rental Amount:</span>
                    <span className="font-bold text-[#1e293b]">
                      ₹{calculations.totalAmount.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#166534] font-bold p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
                    <span>20% Advance Lock:</span>
                    <span className="text-sm">
                      ₹{calculations.advanceAmount.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#94a3b8] leading-tight">
                    * The 20% advance will be payable after the owner accepts this request.
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  !selectedFarmerId ||
                  !selectedEquipmentId ||
                  !startDate ||
                  !endDate ||
                  Boolean(calculations.error)
                }
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#166534] text-white font-bold text-xs hover:bg-[#14532d] shadow-sm disabled:opacity-50 transition-all cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" />
                <span>{isSubmitting ? 'Submitting Reservation...' : 'Submit Assisted Booking'}</span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
