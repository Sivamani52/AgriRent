import { AlertTriangle, CheckSquare } from 'lucide-react'

const CONDITIONS = [
  { value: 'EXCELLENT', label: 'Excellent' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
  { value: 'POOR', label: 'Poor' },
  { value: 'DAMAGED', label: 'Damaged' },
]

const FUEL_LEVELS = [
  { value: 'FULL', label: 'Full Tank (100%)' },
  { value: '3/4', label: '3/4 Tank (75%)' },
  { value: '1/2', label: 'Half Tank (50%)' },
  { value: '1/4', label: 'Quarter Tank (25%)' },
  { value: 'EMPTY', label: 'Low / Empty' },
]

export default function InspectionChecklist({
  values,
  onChange,
  stage = 'INITIAL',
  disabled = false,
  errors = {},
}) {
  const handleField = (name, val) => {
    if (disabled) return
    onChange({ ...values, [name]: val })
  }

  return (
    <div className="space-y-4 text-left">
      <div className="flex items-center gap-2 text-xs font-bold text-[#1e293b]">
        <CheckSquare className="w-4 h-4 text-[#166534]" />
        <span>
          {stage === 'FINAL'
            ? 'Post-Rental Return Condition Checklist'
            : 'Pre-Handover Condition Checklist'}
        </span>
      </div>

      {/* Engine, Tyres & Body Condition Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { key: 'engine_condition', label: 'Engine Condition *' },
          { key: 'tyres_condition', label: 'Tyres / Tracks *' },
          { key: 'body_condition', label: 'Body & Frame *' },
        ].map(({ key, label }) => (
          <div key={key} className="space-y-1">
            <label htmlFor={`insp-${stage}-${key}`} className="block text-xs font-bold text-[#1e293b]">
              {label}
            </label>
            <select
              id={`insp-${stage}-${key}`}
              value={values[key] || ''}
              onChange={(e) => handleField(key, e.target.value)}
              disabled={disabled}
              className={`w-full px-3 py-2.5 text-xs rounded-xl border bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium disabled:opacity-60 ${
                errors[key] ? 'border-red-400 bg-red-50/40' : 'border-[#e2e8f0]'
              }`}
              required
            >
              <option value="">Select condition</option>
              {CONDITIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            {errors[key] && <p className="text-[11px] text-red-600 font-medium">{errors[key]}</p>}
          </div>
        ))}
      </div>

      {/* Fuel Level & Odometer Hours */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor={`insp-${stage}-fuel`} className="block text-xs font-bold text-[#1e293b]">
            Fuel Level *
          </label>
          <select
            id={`insp-${stage}-fuel`}
            value={values.fuel_level || ''}
            onChange={(e) => handleField('fuel_level', e.target.value)}
            disabled={disabled}
            className={`w-full px-3 py-2.5 text-xs rounded-xl border bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534] font-medium disabled:opacity-60 ${
              errors.fuel_level ? 'border-red-400 bg-red-50/40' : 'border-[#e2e8f0]'
            }`}
            required
          >
            <option value="">Select fuel level</option>
            {FUEL_LEVELS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          {errors.fuel_level && (
            <p className="text-[11px] text-red-600 font-medium">{errors.fuel_level}</p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor={`insp-${stage}-odometer`} className="block text-xs font-bold text-[#1e293b]">
            Meter / Odometer Reading (Hours)
          </label>
          <input
            id={`insp-${stage}-odometer`}
            type="number"
            step="0.1"
            min="0"
            value={values.odometer_hours ?? ''}
            onChange={(e) => handleField('odometer_hours', e.target.value)}
            disabled={disabled}
            placeholder="e.g. 1245.5"
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534] disabled:opacity-60"
          />
        </div>
      </div>

      {/* Checklist Notes */}
      <div className="space-y-1">
        <label htmlFor={`insp-${stage}-notes`} className="block text-xs font-bold text-[#1e293b]">
          Inspection Notes & Observations
        </label>
        <textarea
          id={`insp-${stage}-notes`}
          rows={3}
          value={values.checklist_notes || ''}
          onChange={(e) => handleField('checklist_notes', e.target.value)}
          disabled={disabled}
          placeholder="Note attachments included, hydraulic fluid, lights, PTO shaft, or general condition..."
          className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534] disabled:opacity-60"
        />
      </div>

      {/* Damage Reporting Toggle & Details */}
      <div
        className={`p-3.5 rounded-2xl border space-y-3 ${
          values.is_damage_reported
            ? 'bg-red-50/70 border-red-200'
            : 'bg-slate-50 border-[#e2e8f0]'
        }`}
      >
        <label className="flex items-start gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={Boolean(values.is_damage_reported)}
            onChange={(e) => handleField('is_damage_reported', e.target.checked)}
            disabled={disabled}
            className="mt-0.5 w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
          />
          <div className="text-xs">
            <span className="font-bold text-[#1e293b] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>Report Existing or New Damage / Mechanical Problem</span>
            </span>
            <p className="text-[11px] text-[#64748b] mt-0.5">
              {stage === 'FINAL'
                ? 'If flagged at return, confirming both inspections automatically routes this booking to DISPUTED for Area Admin investigation and preserves all evidence.'
                : 'Document any scratches, leaks, worn tyres, or pre-existing faults before equipment handover.'}
            </p>
          </div>
        </label>

        {values.is_damage_reported && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
            <div className={stage === 'FINAL' ? 'sm:col-span-8 space-y-1' : 'sm:col-span-12 space-y-1'}>
              <label
                htmlFor={`insp-${stage}-damage-desc`}
                className="block text-xs font-bold text-red-900"
              >
                Damage Description *
              </label>
              <textarea
                id={`insp-${stage}-damage-desc`}
                rows={2}
                value={values.damage_description || ''}
                onChange={(e) => handleField('damage_description', e.target.value)}
                disabled={disabled}
                placeholder="Describe exact part damaged, location, and severity..."
                className={`w-full p-2.5 text-xs rounded-xl border bg-white focus:outline-none focus:ring-2 focus:ring-red-500 ${
                  errors.damage_description ? 'border-red-500' : 'border-red-200'
                }`}
              />
              {errors.damage_description && (
                <p className="text-[11px] text-red-600 font-medium">{errors.damage_description}</p>
              )}
            </div>

            {stage === 'FINAL' && (
              <div className="sm:col-span-4 space-y-1">
                <label
                  htmlFor={`insp-${stage}-damage-cost`}
                  className="block text-xs font-bold text-red-900"
                >
                  Est. Repair Cost (₹)
                </label>
                <input
                  id={`insp-${stage}-damage-cost`}
                  type="number"
                  min="0"
                  step="1"
                  value={values.estimated_damage_cost ?? ''}
                  onChange={(e) => handleField('estimated_damage_cost', e.target.value)}
                  disabled={disabled}
                  placeholder="0"
                  className="w-full p-2.5 text-xs rounded-xl border border-red-200 bg-white focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
