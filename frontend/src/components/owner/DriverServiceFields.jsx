import { useState } from 'react'
import { Users, CalendarOff, Plus, X, IndianRupee, Clock, Info } from 'lucide-react'

function parseUnavailableList(raw) {
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const p = JSON.parse(raw)
      return Array.isArray(p) ? p : []
    } catch {
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    }
  }
  return []
}

/**
 * Shared Optional Driver Service Configuration Panel for Owner Equipment Add / Edit Forms.
 * Question: "Do you provide a driver with this equipment?" (Yes, Driver Available / No, Equipment Only)
 */
export default function DriverServiceFields({ values, onChange, errors = {} }) {
  const [dateDraft, setDateDraft] = useState('')
  const isEnabled = Boolean(values.driver_service_available)
  const unavailableDates = parseUnavailableList(values.driver_unavailable_dates)

  const handleToggle = (nextEnabled) => {
    onChange({
      ...values,
      driver_service_available: nextEnabled,
      ...(nextEnabled
        ? {
            driver_charge_type: values.driver_charge_type || 'PER_DAY',
            driver_count: values.driver_count || 1,
          }
        : {}),
    })
  }

  const handleAddUnavailableDate = () => {
    if (!dateDraft || !/^\d{4}-\d{2}-\d{2}$/.test(dateDraft)) return
    if (unavailableDates.includes(dateDraft)) {
      setDateDraft('')
      return
    }
    const updated = [...unavailableDates, dateDraft].sort()
    onChange({ ...values, driver_unavailable_dates: updated })
    setDateDraft('')
  }

  const handleRemoveUnavailableDate = (dateToRemove) => {
    const updated = unavailableDates.filter((d) => d !== dateToRemove)
    onChange({ ...values, driver_unavailable_dates: updated })
  }

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-4 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-[#166534] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Driver Service <span className="text-xs font-semibold text-slate-500">(Optional)</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Do you provide a driver with this equipment? Owners can rent equipment without offering a driver.
            </p>
          </div>
        </div>
      </div>

      {/* Yes / No Option Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => handleToggle(false)}
          className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
            !isEnabled
              ? 'bg-white border-[#166534] text-[#166534] shadow-2xs'
              : 'bg-white/70 border-slate-200 text-slate-600 hover:border-slate-300'
          }`}
        >
          <span className="block text-sm font-extrabold">No, Equipment Only</span>
          <span className="block text-[11px] text-slate-500 mt-0.5">
            Farmers operate or arrange their own operator.
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleToggle(true)}
          className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
            isEnabled
              ? 'bg-[#f0fdf4] border-[#166534] text-[#166534] shadow-2xs'
              : 'bg-white/70 border-slate-200 text-slate-600 hover:border-slate-300'
          }`}
        >
          <span className="block text-sm font-extrabold">Yes, Driver Available</span>
          <span className="block text-[11px] text-slate-600 mt-0.5">
            Farmers can optionally add an operator for an extra charge.
          </span>
        </button>
      </div>

      {/* Driver Configuration Fields when YES */}
      {isEnabled && (
        <div className="pt-3 border-t border-slate-200 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="driver-charge" className="block text-xs font-bold text-slate-800">
                Driver Charge (₹) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="driver-charge"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="e.g. 600"
                  value={values.driver_charge ?? ''}
                  onChange={(e) => onChange({ ...values, driver_charge: e.target.value })}
                  className={`w-full pl-9 pr-3 py-2.5 text-sm bg-white border rounded-xl ${
                    errors.driver_charge ? 'border-red-500' : 'border-slate-300'
                  }`}
                />
              </div>
              {errors.driver_charge && (
                <p className="text-[11px] text-red-600 font-semibold">{errors.driver_charge}</p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="driver-charge-type" className="block text-xs font-bold text-slate-800">
                Driver Charge Type
              </label>
              <select
                id="driver-charge-type"
                value={values.driver_charge_type || 'PER_DAY'}
                onChange={(e) => onChange({ ...values, driver_charge_type: e.target.value })}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl"
              >
                <option value="PER_DAY">Per Day</option>
                <option value="PER_BOOKING">Per Booking</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="driver-count" className="block text-xs font-bold text-slate-800">
                Drivers Available
              </label>
              <input
                id="driver-count"
                type="number"
                min="1"
                max="20"
                value={values.driver_count || 1}
                onChange={(e) => onChange({ ...values, driver_count: e.target.value })}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="driver-schedule" className="block text-xs font-bold text-slate-800">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#166534]" />
                  Available Schedule / Days (Optional)
                </span>
              </label>
              <input
                id="driver-schedule"
                type="text"
                placeholder="e.g. Mon–Sat, 6 AM – 6 PM"
                value={values.driver_available_schedule || ''}
                onChange={(e) =>
                  onChange({ ...values, driver_available_schedule: e.target.value })
                }
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="driver-details" className="block text-xs font-bold text-slate-800">
                <span className="inline-flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-[#166534]" />
                  Operator Experience / Notes (Optional)
                </span>
              </label>
              <input
                id="driver-details"
                type="text"
                placeholder="e.g. Experienced tractor & rotavator operator"
                value={values.driver_details || ''}
                onChange={(e) => onChange({ ...values, driver_details: e.target.value })}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          {/* Unavailable Dates Picker */}
          <div className="space-y-2 p-3.5 rounded-xl bg-white border border-slate-200">
            <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <CalendarOff className="w-3.5 h-3.5 text-amber-600" />
              <span>Driver Unavailable Dates (Optional)</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={dateDraft}
                onChange={(e) => setDateDraft(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white"
              />
              <button
                type="button"
                onClick={handleAddUnavailableDate}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Mark Unavailable</span>
              </button>
            </div>
            {unavailableDates.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {unavailableDates.map((dt) => (
                  <span
                    key={dt}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold"
                  >
                    <span>{dt}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveUnavailableDate(dt)}
                      aria-label={`Remove ${dt}`}
                      className="text-amber-700 hover:text-red-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
