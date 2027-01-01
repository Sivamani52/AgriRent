import { useState, useEffect, useRef } from 'react'
import { Tractor, Users, CheckCircle2, AlertCircle, Loader2, ShieldCheck } from 'lucide-react'
import equipmentService from '../../services/equipmentService'

/**
 * Shared "Choose Your Booking Type" + Live Date-Based Driver Availability Selector
 * Used across Farmer BookingModal, Farmer Date Update, and Area Admin Assisted Booking.
 */
export default function BookingDriverSelector({
  equipmentId,
  startDate,
  endDate,
  excludeBookingId = null,
  selectedType = 'EQUIPMENT_ONLY',
  onSelectType,
  onAvailabilityChange,
}) {
  const [availability, setAvailability] = useState(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const selectedTypeRef = useRef(selectedType)
  const onSelectTypeRef = useRef(onSelectType)
  const onAvailabilityChangeRef = useRef(onAvailabilityChange)

  useEffect(() => {
    selectedTypeRef.current = selectedType
    onSelectTypeRef.current = onSelectType
    onAvailabilityChangeRef.current = onAvailabilityChange
  }, [selectedType, onSelectType, onAvailabilityChange])

  const hasValidRange = Boolean(
    equipmentId &&
      startDate &&
      endDate &&
      new Date(endDate).getTime() > new Date(startDate).getTime()
  )

  useEffect(() => {
    let isMounted = true
    if (!hasValidRange) {
      return undefined
    }

    const timer = setTimeout(() => {
      if (isMounted) {
        setLoading(true)
        setErrorMsg('')
      }
      equipmentService
        .checkAvailability(equipmentId, {
          start_date: startDate,
          end_date: endDate,
          exclude_booking_id: excludeBookingId,
        })
        .then((res) => {
          if (!isMounted) return
          if (res?.success && res.data) {
            setAvailability(res.data)
            onAvailabilityChangeRef.current?.(res.data)
            if (selectedTypeRef.current === 'EQUIPMENT_WITH_DRIVER' && !res.data.driverAvailable) {
              onSelectTypeRef.current?.('EQUIPMENT_ONLY')
            }
          }
        })
        .catch((err) => {
          if (!isMounted) return
          setErrorMsg(err?.message || 'Unable to verify availability for selected dates')
          setAvailability(null)
        })
        .finally(() => {
          if (isMounted) setLoading(false)
        })
    }, 50)

    return () => {
      isMounted = false
      clearTimeout(timer)
    }
  }, [equipmentId, startDate, endDate, excludeBookingId, hasValidRange])

  if (!hasValidRange) {
    return (
      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
        Select start and end dates to check equipment &amp; optional driver availability.
      </div>
    )
  }

  if (loading) {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs font-semibold text-slate-700">
        <Loader2 className="w-4 h-4 animate-spin text-[#166534]" />
        <span>Checking machinery and driver availability for selected dates...</span>
      </div>
    )
  }

  if (errorMsg) {
    return (
      <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
        <span>{errorMsg}</span>
      </div>
    )
  }

  if (!availability) return null

  const driverProvided = Boolean(availability.driverProvided)
  const driverAvailable = Boolean(availability.driverAvailable)

  const driverStatusText = !driverProvided
    ? 'Driver service is not provided by this Owner.'
    : driverAvailable
      ? 'Driver Available.'
      : 'No driver available for these dates.'

  const activeTotal =
    selectedType === 'EQUIPMENT_WITH_DRIVER' && driverAvailable
      ? availability.totalWithDriver
      : availability.totalWithEquipmentOnly
  const activeAdvance =
    selectedType === 'EQUIPMENT_WITH_DRIVER' && driverAvailable
      ? availability.advanceWithDriver
      : availability.advanceWithEquipmentOnly
  const activeRemaining =
    selectedType === 'EQUIPMENT_WITH_DRIVER' && driverAvailable
      ? availability.remainingWithDriver
      : availability.remainingWithEquipmentOnly
  const activeDriverFee =
    selectedType === 'EQUIPMENT_WITH_DRIVER' && driverAvailable ? availability.driverChargeAmount : 0

  return (
    <div className="space-y-3 text-left">
      {!availability.equipmentAvailable && availability.equipmentConflictReason && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{availability.equipmentConflictReason}</span>
        </div>
      )}

      <div className="space-y-2">
        <p className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
          Choose Your Booking Type
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Option 1: Equipment Only */}
          <button
            type="button"
            onClick={() => onSelectType?.('EQUIPMENT_ONLY')}
            className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer space-y-1 ${
              selectedType === 'EQUIPMENT_ONLY'
                ? 'bg-[#f0fdf4] border-[#166534] shadow-2xs'
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-black text-slate-900">
                <Tractor className="w-4 h-4 text-[#166534]" />
                Equipment Only
              </span>
              {selectedType === 'EQUIPMENT_ONLY' && (
                <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
              )}
            </div>
            <p className="text-xs text-slate-600">
              ₹{Number(availability.equipmentRentalAmount || 0).toLocaleString('en-IN')} ({availability.rentalDays} day
              {availability.rentalDays > 1 ? 's' : ''})
            </p>
          </button>

          {/* Option 2: Equipment with Driver */}
          <button
            type="button"
            disabled={!driverProvided || !driverAvailable}
            onClick={() => driverProvided && driverAvailable && onSelectType?.('EQUIPMENT_WITH_DRIVER')}
            className={`p-3.5 rounded-2xl border-2 text-left transition-all space-y-1 ${
              !driverProvided || !driverAvailable
                ? 'bg-slate-100 border-slate-200 opacity-75 cursor-not-allowed'
                : selectedType === 'EQUIPMENT_WITH_DRIVER'
                  ? 'bg-[#f0fdf4] border-[#166534] shadow-2xs cursor-pointer'
                  : 'bg-white border-slate-200 hover:border-[#166534] cursor-pointer'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-black text-slate-900">
                <Users className="w-4 h-4 text-[#166534]" />
                Equipment with Driver
              </span>
              {driverAvailable ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                  {driverStatusText}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
                  Unavailable
                </span>
              )}
            </div>

            {driverProvided ? (
              driverAvailable ? (
                <p className="text-xs font-semibold text-[#166534]">
                  + ₹{Number(availability.driverChargeAmount || 0).toLocaleString('en-IN')} Driver Charge (₹
                  {Number(availability.driverChargeRate || 0).toLocaleString('en-IN')}{' '}
                  {availability.driverChargeType === 'PER_BOOKING' ? 'per booking' : 'per day'})
                </p>
              ) : (
                <p className="text-xs font-semibold text-amber-800">{driverStatusText}</p>
              )
            ) : (
              <p className="text-xs text-slate-500">{driverStatusText}</p>
            )}
          </button>
        </div>

        {availability.driverDetails && driverProvided && (
          <p className="text-[11px] text-slate-600 px-1">
            Operator note: {availability.driverDetails}
            {availability.driverSchedule ? ` • Schedule: ${availability.driverSchedule}` : ''}
          </p>
        )}
      </div>

      {/* Transparent Itemized Price Summary */}
      <div className="p-4 bg-[#f0fdf4] border border-green-200 rounded-2xl space-y-2 text-xs sm:text-sm">
        <div className="flex justify-between text-slate-700">
          <span>Equipment Rental Amount ({availability.rentalDays} days):</span>
          <span className="font-bold text-slate-900">
            ₹{Number(availability.equipmentRentalAmount || 0).toLocaleString('en-IN')}
          </span>
        </div>
        <div className="flex justify-between text-slate-700">
          <span>Driver Charge:</span>
          <span className="font-bold text-slate-900">
            {activeDriverFee > 0 ? `+ ₹${Number(activeDriverFee).toLocaleString('en-IN')}` : '₹0 (Not selected)'}
          </span>
        </div>
        <div className="flex justify-between pt-2 border-t border-green-200 text-slate-900 font-black text-base">
          <span>Total Rental Amount:</span>
          <span>₹{Number(activeTotal || 0).toLocaleString('en-IN')}</span>
        </div>
        <div className="flex justify-between items-center bg-green-100/90 text-[#14532d] font-bold p-2.5 rounded-xl">
          <span className="inline-flex items-center gap-1.5 text-xs">
            <ShieldCheck className="w-4 h-4 text-[#166534]" />
            20% Advance Payable After Acceptance:
          </span>
          <span>₹{Number(activeAdvance || 0).toLocaleString('en-IN')}</span>
        </div>
        <div className="flex justify-between text-xs text-slate-600">
          <span>Remaining Amount (80%):</span>
          <span className="font-semibold">₹{Number(activeRemaining || 0).toLocaleString('en-IN')}</span>
        </div>
      </div>
    </div>
  )
}
