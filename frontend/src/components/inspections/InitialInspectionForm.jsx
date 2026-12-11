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
}

function mapInitialValues(existingRecord) {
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
  }
}

export default function InitialInspectionForm({
  bookingId,
  existingRecord = null,
  bookingStatus = '',
  onSubmitted,
}) {
  const [values, setValues] = useState(() => mapInitialValues(existingRecord))
  const [files, setFiles] = useState([])
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  const isConfirmed = Boolean(existingRecord?.is_confirmed)
  const canEdit = bookingStatus === 'CONFIRMED' && !isConfirmed

  const validate = () => {
    const next = {}
    if (!values.engine_condition) next.engine_condition = 'Select engine condition'
    if (!values.tyres_condition) next.tyres_condition = 'Select tyres condition'
    if (!values.body_condition) next.body_condition = 'Select body condition'
    if (!values.fuel_level) next.fuel_level = 'Select fuel level'
    if (values.is_damage_reported && !values.damage_description?.trim()) {
      next.damage_description = 'Please describe the reported damage'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canEdit || isSubmitting) return
    setSubmitError('')

    if (!validate()) {
      toast.error('Please fill all required checklist fields')
      return
    }

    try {
      setIsSubmitting(true)
      setUploadProgress(0)
      const res = await inspectionService.submitInitialInspection(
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
          res.message || 'Initial inspection saved. Confirm below to complete your handover sign-off.'
        )
        setFiles([])
        if (onSubmitted) await onSubmitted(res.data)
      }
    } catch (err) {
      const msg = err?.message || 'Failed to save initial inspection'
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
          <p className="font-bold">Initial Inspection Signed & Locked</p>
          <p className="text-[11px] mt-0.5 text-emerald-800">
            You confirmed your Stage 1 inspection on{' '}
            {existingRecord.confirmed_at
              ? new Date(existingRecord.confirmed_at).toLocaleString()
              : 'record'}
            . Confirmed inspection records cannot be modified.
          </p>
        </div>
      </div>
    )
  }

  if (bookingStatus !== 'CONFIRMED') {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 border border-[#e2e8f0] text-xs text-[#64748b]">
        Initial inspection can only be submitted while booking status is <strong>CONFIRMED</strong> (current status:{' '}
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
            {existingRecord ? 'Update Your Initial Inspection' : 'Record Before-Rental Inspection'}
          </h3>
          <p className="text-xs text-[#64748b] mt-0.5">
            Inspect machinery before physical handover. You can update this draft until you click Confirm Handover.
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
        stage="INITIAL"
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
          {existingRecord ? 'Update Initial Inspection' : 'Save Initial Inspection'}
        </Button>
      </div>
    </form>
  )
}
