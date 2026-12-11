import { useState } from 'react'
import { Save, Lock, CheckCircle2, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import inspectionService from '../../services/inspectionService'
import InspectionChecklist from './InspectionChecklist'
import InspectionMediaUpload from './InspectionMediaUpload'
import Button from '../common/Button'

const DEFAULT_VALUES = {
  engine_condition: '',
  tyres_condition: '',
  body_condition: '',
  fuel_level: '',
  odometer_hours: '',
  checklist_notes: '',
  is_damage_reported: false,
  damage_description: '',
  estimated_damage_cost: '',
}

function mapReturnValues(existingRecord) {
  if (!existingRecord) return DEFAULT_VALUES
  return {
    engine_condition: existingRecord.engine_condition || '',
    tyres_condition: existingRecord.tyres_condition || '',
    body_condition: existingRecord.body_condition || '',
    fuel_level: existingRecord.fuel_level || '',
    odometer_hours: existingRecord.odometer_hours ?? '',
    checklist_notes: existingRecord.checklist_notes || '',
    is_damage_reported: Boolean(existingRecord.is_damage_reported),
    damage_description: existingRecord.damage_description || '',
    estimated_damage_cost: existingRecord.estimated_damage_cost ?? '',
  }
}

export default function ReturnInspectionForm({
  bookingId,
  existingRecord = null,
  bookingStatus = '',
  userRole = 'OWNER',
  onSubmitted,
}) {
  const [values, setValues] = useState(() => mapReturnValues(existingRecord))
  const [files, setFiles] = useState([])
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  const isConfirmed = Boolean(existingRecord?.is_confirmed)
  const canEdit = bookingStatus === 'IN_PROGRESS' && !isConfirmed

  const validate = () => {
    const next = {}
    if (!values.engine_condition) next.engine_condition = 'Select engine condition'
    if (!values.tyres_condition) next.tyres_condition = 'Select tyres condition'
    if (!values.body_condition) next.body_condition = 'Select body condition'
    if (!values.fuel_level) next.fuel_level = 'Select fuel level'
    if (values.is_damage_reported && !values.damage_description?.trim()) {
      next.damage_description = 'Please describe the damage observed at return'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canEdit || isSubmitting) return
    setSubmitError('')

    if (!validate()) {
      toast.error('Please complete all required return checklist fields')
      return
    }

    try {
      setIsSubmitting(true)
      setUploadProgress(0)
      const res = await inspectionService.submitFinalInspection(
        bookingId,
        values,
        files,
        (evt) => {
          if (evt.total) {
            setUploadProgress(Math.round((evt.loaded * 100) / evt.total))
          }
        }
      )

      if (res?.success) {
        toast.success(
          res.message || 'Return inspection saved. Confirm below to finalize equipment return.'
        )
        setFiles([])
        if (onSubmitted) await onSubmitted(res.data)
      }
    } catch (err) {
      const msg = err?.message || 'Failed to save return inspection'
      setSubmitError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
      setUploadProgress(0)
    }
  }

  if (isConfirmed) {
    return (
      <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-200 flex items-start gap-3 text-xs text-[#166534]">
        <Lock className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">Return Inspection Signed & Locked</p>
          <p className="text-[11px] mt-0.5 text-emerald-800">
            You confirmed your Stage 2 return inspection on{' '}
            {existingRecord.confirmed_at
              ? new Date(existingRecord.confirmed_at).toLocaleString()
              : 'record'}
            .
          </p>
        </div>
      </div>
    )
  }

  if (bookingStatus !== 'IN_PROGRESS') {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 border border-[#e2e8f0] text-xs text-[#64748b]">
        Final return inspection is only available while rental status is <strong>IN_PROGRESS</strong> (current status:{' '}
        <strong>{bookingStatus}</strong>).
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-2xs space-y-5 text-left"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#f1f5f9]">
        <div>
          <h3 className="text-base font-bold text-[#1e293b]">
            {userRole === 'FARMER'
              ? 'Initiate Equipment Return & Condition Check'
              : 'Record Final Return Inspection'}
          </h3>
          <p className="text-xs text-[#64748b] mt-0.5">
            {userRole === 'FARMER'
              ? 'Submit the equipment condition as you return it. Both farmer and owner must confirm Stage 2 to complete the rental.'
              : 'Inspect the returned machinery against the initial handover checklist and report any damage.'}
          </p>
        </div>
        {existingRecord && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Draft Saved &bull; Awaiting Confirmation</span>
          </span>
        )}
      </div>

      {submitError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      <InspectionChecklist
        values={values}
        onChange={setValues}
        stage="FINAL"
        disabled={isSubmitting}
        errors={errors}
      />

      <InspectionMediaUpload
        files={files}
        onFilesChange={setFiles}
        uploadProgress={uploadProgress}
        isUploading={isSubmitting}
        disabled={isSubmitting}
      />

      <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#f1f5f9]">
        <Button
          type="submit"
          variant="primary"
          size="md"
          icon={Save}
          isLoading={isSubmitting}
          disabled={!canEdit}
        >
          {existingRecord
            ? 'Update Return Inspection'
            : userRole === 'FARMER'
            ? 'Submit Return Inspection'
            : 'Save Final Inspection'}
        </Button>
      </div>
    </form>
  )
}
