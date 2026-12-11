import { useState } from 'react'
import { CheckCircle2, Clock, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import inspectionService from '../../services/inspectionService'
import InspectionRecordCard from './InspectionRecordCard'
import ConfirmationDialog from '../common/ConfirmationDialog'
import Button from '../common/Button'

export default function HandoverConfirmation({
  bookingId,
  bookingStatus = '',
  handoverCompletedAt = null,
  ownerInspection = null,
  farmerInspection = null,
  userRole = '',
  onConfirmed,
}) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isConfirming, setIsConfirming] = useState(false)

  const canActAsParty = userRole === 'OWNER' || userRole === 'FARMER'
  const myRecord =
    userRole === 'OWNER' ? ownerInspection : userRole === 'FARMER' ? farmerInspection : null
  const otherRecord =
    userRole === 'OWNER' ? farmerInspection : userRole === 'FARMER' ? ownerInspection : null

  const myConfirmed = Boolean(myRecord?.is_confirmed)
  const bothConfirmed = Boolean(ownerInspection?.is_confirmed && farmerInspection?.is_confirmed)
  const canConfirm = canActAsParty && bookingStatus === 'CONFIRMED' && Boolean(myRecord) && !myConfirmed

  const handleConfirmHandover = async () => {
    if (!canConfirm || isConfirming) return
    try {
      setIsConfirming(true)
      const res = await inspectionService.confirmInitialInspection(bookingId)
      if (res?.success) {
        toast.success(
          res.data?.handoverFinalized
            ? 'Handover completed! Rental is now ACTIVE (IN_PROGRESS).'
            : res.message || 'Handover confirmed. Waiting for counterpart sign-off.'
        )
        setConfirmOpen(false)
        if (onConfirmed) await onConfirmed(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to confirm handover')
    } finally {
      setIsConfirming(false)
    }
  }

  return (
    <div className="space-y-4 text-left">
      {/* Status Banner */}
      <div
        className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          bothConfirmed || bookingStatus === 'IN_PROGRESS' || bookingStatus === 'COMPLETED'
            ? 'bg-[#f0fdf4] border-green-200 text-[#166534]'
            : 'bg-sky-50 border-sky-200 text-sky-900'
        }`}
      >
        <div className="flex items-start gap-2.5 text-xs">
          {bothConfirmed ? (
            <ShieldCheck className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
          ) : (
            <Clock className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-bold text-sm">
              {bothConfirmed
                ? 'Handover Completed — Equipment In Use'
                : 'Stage 1 Handover Verification'}
            </p>
            <p className="text-xs opacity-90 mt-0.5">
              {bothConfirmed
                ? `Confirmed by both Owner and Farmer${
                    handoverCompletedAt ? ` on ${new Date(handoverCompletedAt).toLocaleString()}` : ''
                  }.`
                : 'Both the Equipment Owner and Farmer must record and confirm Stage 1 initial inspection before the rental period begins.'}
            </p>
          </div>
        </div>

        {canConfirm && (
          <Button
            type="button"
            variant="primary"
            size="md"
            icon={CheckCircle2}
            onClick={() => setConfirmOpen(true)}
            className="shrink-0"
          >
            Confirm Handover
          </Button>
        )}
      </div>

      {/* Guidance if current user hasn't saved their checklist yet */}
      {canActAsParty && bookingStatus === 'CONFIRMED' && !myRecord && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {otherRecord
            ? `The other party has already recorded an initial inspection below. Review their condition notes & media, then submit and confirm your Stage 1 inspection above to complete handover.`
            : 'Save your Stage 1 Initial Inspection checklist above first to unlock your Handover Confirmation button.'}
        </div>
      )}

      {/* Side-by-Side Initial Inspection Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <InspectionRecordCard
          record={ownerInspection}
          title="Owner Initial Inspection"
          emptyMessage="Equipment owner has not submitted their initial inspection yet."
          bookingStatus={bookingStatus}
        />
        <InspectionRecordCard
          record={farmerInspection}
          title="Farmer Handover Review"
          emptyMessage="Farmer has not submitted their initial handover review yet."
          bookingStatus={bookingStatus}
        />
      </div>

      <ConfirmationDialog
        isOpen={confirmOpen}
        onClose={() => !isConfirming && setConfirmOpen(false)}
        onConfirm={handleConfirmHandover}
        isLoading={isConfirming}
        variant="primary"
        title="Confirm Equipment Handover"
        message={
          otherRecord?.is_confirmed
            ? 'The other party has already signed off. Confirming now will immediately transition this booking to IN_PROGRESS and mark the equipment IN_USE. Your initial inspection cannot be edited afterward.'
            : 'Confirming locks your Stage 1 Initial Inspection record. Once the counterpart also confirms, the rental will begin.'
        }
        confirmText="Yes, Confirm Handover"
      />
    </div>
  )
}
