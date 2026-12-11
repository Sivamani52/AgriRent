import { useState } from 'react'
import { CheckCircle2, AlertTriangle, ShieldCheck, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import inspectionService from '../../services/inspectionService'
import InspectionRecordCard from './InspectionRecordCard'
import ConfirmationDialog from '../common/ConfirmationDialog'
import Button from '../common/Button'

export default function ReturnConfirmation({
  bookingId,
  bookingStatus = '',
  returnCompletedAt = null,
  initialOwner = null,
  initialFarmer = null,
  finalOwner = null,
  finalFarmer = null,
  userRole = '',
  onConfirmed,
}) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isConfirming, setIsConfirming] = useState(false)

  const canActAsParty = userRole === 'OWNER' || userRole === 'FARMER'
  const myRecord = userRole === 'OWNER' ? finalOwner : userRole === 'FARMER' ? finalFarmer : null
  const otherRecord = userRole === 'OWNER' ? finalFarmer : userRole === 'FARMER' ? finalOwner : null

  const myConfirmed = Boolean(myRecord?.is_confirmed)
  const bothConfirmed = Boolean(finalOwner?.is_confirmed && finalFarmer?.is_confirmed)
  const damageFlagged = Boolean(finalOwner?.is_damage_reported || finalFarmer?.is_damage_reported)
  const canConfirm = canActAsParty && bookingStatus === 'IN_PROGRESS' && Boolean(myRecord) && !myConfirmed

  const handleConfirmReturn = async () => {
    if (!canConfirm || isConfirming) return
    try {
      setIsConfirming(true)
      const res = await inspectionService.confirmFinalInspection(bookingId)
      if (res?.success) {
        if (res.data?.returnFinalized) {
          if (res.data?.damageReported) {
            toast.error('Return confirmed. Damage flagged — booking routed to DISPUTED for review.')
          } else {
            toast.success('Return confirmed by both parties! Rental marked COMPLETED.')
          }
        } else {
          toast.success(res.message || 'Return inspection confirmed. Awaiting counterpart sign-off.')
        }
        setConfirmOpen(false)
        if (onConfirmed) await onConfirmed(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to confirm return inspection')
    } finally {
      setIsConfirming(false)
    }
  }

  return (
    <div className="space-y-4 text-left">
      {/* Stage 2 Status Banner */}
      <div
        className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          bookingStatus === 'DISPUTED' || (bothConfirmed && damageFlagged)
            ? 'bg-red-50 border-red-200 text-red-900'
            : bookingStatus === 'COMPLETED' || bothConfirmed
            ? 'bg-[#f0fdf4] border-green-200 text-[#166534]'
            : 'bg-amber-50 border-amber-200 text-amber-950'
        }`}
      >
        <div className="flex items-start gap-2.5 text-xs">
          {bookingStatus === 'DISPUTED' || (bothConfirmed && damageFlagged) ? (
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          ) : bookingStatus === 'COMPLETED' || bothConfirmed ? (
            <ShieldCheck className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
          ) : (
            <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          )}

          <div>
            <p className="font-bold text-sm">
              {bookingStatus === 'DISPUTED'
                ? 'Return Disputed — Damage Under Investigation'
                : bookingStatus === 'COMPLETED'
                ? 'Return Finalized & Rental Completed'
                : 'Stage 2 Return Inspection & Completion'}
            </p>
            <p className="text-xs opacity-90 mt-0.5">
              {bookingStatus === 'DISPUTED'
                ? 'Damage was reported during return inspection. Equipment status is DAMAGED and an Area Admin damage dispute has been opened with all evidence preserved.'
                : bookingStatus === 'COMPLETED'
                ? `Both parties confirmed clean return${
                    returnCompletedAt ? ` on ${new Date(returnCompletedAt).toLocaleString()}` : ''
                  }. Equipment availability has been restored.`
                : 'Both Farmer and Owner must record and confirm Stage 2 Final Return Inspection to close the rental.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canConfirm && (
            <Button
              type="button"
              variant={damageFlagged ? 'danger' : 'primary'}
              size="md"
              icon={CheckCircle2}
              onClick={() => setConfirmOpen(true)}
            >
              Confirm Return Inspection
            </Button>
          )}

          {bookingStatus === 'DISPUTED' && (userRole === 'AREA_ADMIN' || userRole === 'SUPER_ADMIN') && (
            <Link
              to={userRole === 'AREA_ADMIN' ? '/area-admin/disputes' : '/super-admin/complaints'}
              className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors"
            >
              Open Dispute Case
            </Link>
          )}
        </div>
      </div>

      {/* Guidance if current party hasn't saved draft yet */}
      {canActAsParty && bookingStatus === 'IN_PROGRESS' && !myRecord && (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">
          {otherRecord
            ? 'The other party has submitted their Stage 2 return inspection below. Review their condition notes and media, then submit and confirm your Stage 2 inspection above.'
            : 'Submit your Stage 2 Return Inspection checklist above first to unlock Return Confirmation.'}
        </div>
      )}

      {/* Side-by-Side Stage 2 Records (highlighting differences against Stage 1) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <InspectionRecordCard
          record={finalOwner}
          title="Owner Final Return Inspection"
          emptyMessage="Equipment owner has not submitted their final return inspection yet."
          bookingStatus={bookingStatus}
          highlightDiffAgainst={initialOwner}
        />
        <InspectionRecordCard
          record={finalFarmer}
          title="Farmer Return Inspection"
          emptyMessage="Farmer has not initiated their return condition inspection yet."
          bookingStatus={bookingStatus}
          highlightDiffAgainst={initialFarmer || initialOwner}
        />
      </div>

      <ConfirmationDialog
        isOpen={confirmOpen}
        onClose={() => !isConfirming && setConfirmOpen(false)}
        onConfirm={handleConfirmReturn}
        isLoading={isConfirming}
        variant={damageFlagged ? 'danger' : 'primary'}
        title={damageFlagged ? 'Confirm Return With Damage Flagged' : 'Confirm Clean Equipment Return'}
        message={
          damageFlagged
            ? 'Damage has been reported in Stage 2. Once both parties confirm, this booking will move to DISPUTED, equipment status will become DAMAGED, and all inspection media will be preserved for Area Admin investigation.'
            : otherRecord?.is_confirmed
            ? 'The counterpart has already confirmed Stage 2. Confirming now completes this booking (COMPLETED) and restores equipment status.'
            : 'Confirming locks your Stage 2 return checklist. Once the counterpart confirms, the rental will finalize.'
        }
        confirmText={damageFlagged ? 'Confirm & Route to Dispute' : 'Yes, Confirm Return'}
      />
    </div>
  )
}
