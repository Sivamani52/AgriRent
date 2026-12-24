import { useState, useEffect } from 'react'
import {
  ShieldCheck,
  CheckCircle2,
  Tractor,
  Eye,
  MapPin,
  Phone,
  Mail,
  RotateCcw,
  Image as ImageIcon,
  Check,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import areaAdminService from '../../services/areaAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'

export default function EquipmentVerification() {
  const [equipmentList, setEquipmentList] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  // Verification Review Modal
  const [selectedItem, setSelectedItem] = useState(null)
  const [itemDetails, setItemDetails] = useState(null)
  const [itemLoading, setItemLoading] = useState(false)
  const [isReviewOpen, setIsReviewOpen] = useState(false)

  // Decision state
  const [remarks, setRemarks] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [actionType, setActionType] = useState(null) // 'VERIFY' | 'REJECT'

  useEffect(() => {
    let isMounted = true
    areaAdminService
      .getPendingEquipment()
      .then((res) => {
        if (!isMounted) return
        if (res?.success && Array.isArray(res.data)) {
          setEquipmentList(res.data)
        } else {
          setEquipmentList([])
        }
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load pending equipment:', err)
        setError(err?.message || 'Unable to load pending equipment verification queue.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  // Open equipment for thorough inspection
  const handleOpenReview = async (item) => {
    setSelectedItem(item)
    setIsReviewOpen(true)
    setItemLoading(true)
    setRemarks('')
    setActionType(null)

    try {
      const res = await areaAdminService.getEquipmentDetails(item.id)
      if (res?.success && res.data) {
        setItemDetails(res.data)
      } else {
        setItemDetails(item)
      }
    } catch {
      setItemDetails(item)
    } finally {
      setItemLoading(false)
    }
  }

  // Handle Verify or Reject
  const handleSubmitDecision = async (statusToSet) => {
    if (statusToSet === 'REJECTED' && !remarks.trim()) {
      toast.error('Please provide a reason or remarks for rejection.')
      return
    }

    try {
      setIsSubmitting(true)
      const res = await areaAdminService.verifyEquipment(selectedItem.id, {
        verification_status: statusToSet,
        remarks: remarks.trim() || undefined,
      })

      if (res?.success) {
        toast.success(
          statusToSet === 'VERIFIED'
            ? 'Equipment listing verified and approved! Owner notified.'
            : 'Equipment listing rejected. Owner notified with remarks.'
        )
        setIsReviewOpen(false)
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Verification update failed.')
      }
    } catch (err) {
      console.error('Verification error:', err)
      toast.error(err?.message || 'Failed to submit verification status.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Equipment Verification Queue
            </h1>
            <Badge variant="warning" size="sm">
              {equipmentList.length} Pending
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Review submitted machinery listings in your area before they become available for farmer booking.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 transition-colors shadow-2xs shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* Verification Instructions Strip */}
      <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs space-y-1">
        <div className="flex items-center gap-2 font-bold">
          <ShieldCheck className="w-4 h-4 text-[#22c55e]" />
          <span>Two-Stage Verification Policy</span>
        </div>
        <p className="text-[11px] leading-relaxed text-emerald-800">
          Verify machinery specifications, check clear images of the tractor/implement, ensure rental pricing is standard, and confirm operational readiness. Approved equipment becomes immediately discoverable to local farmers.
        </p>
      </div>

      {/* Pending Items List */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading equipment verification queue..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : equipmentList.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <CheckCircle2 className="w-12 h-12 text-[#22c55e] mx-auto mb-2" />
          <p className="text-base font-bold text-[#1e293b]">Verification queue is clear!</p>
          <p className="text-xs text-[#64748b] max-w-md mx-auto">
            All registered agricultural equipment in your assigned area has been verified and approved.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {equipmentList.map((eq) => (
            <div
              key={eq.id}
              className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden"
            >
              <div className="p-5 sm:p-6 space-y-4">
                {/* Header: Title & Badges */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider bg-amber-50 px-2 py-0.5 rounded-md inline-block mb-1">
                      {eq.category_name || eq.equipment_type || 'Agricultural Machine'}
                    </span>
                    <h3 className="text-base font-bold text-[#1e293b] truncate leading-tight">
                      {eq.name}
                    </h3>
                    <p className="text-[10px] text-[#94a3b8] font-mono mt-0.5">ID: #{eq.id}</p>
                  </div>
                  <Badge variant="warning" size="sm">
                    PENDING
                  </Badge>
                </div>

                {/* Price tag */}
                <div className="p-3 bg-emerald-50/70 rounded-2xl border border-emerald-100 flex items-center justify-between">
                  <span className="text-xs text-[#64748b] font-medium">Daily Rental:</span>
                  <span className="text-sm font-black text-[#166534]">
                    ₹{Number(eq.price_per_day).toLocaleString()}/day
                  </span>
                </div>

                {/* Owner info */}
                <div className="space-y-1.5 text-xs text-[#64748b] border-t border-[#f1f5f9] pt-3">
                  <div className="flex items-center gap-2 font-medium text-[#1e293b]">
                    <Tractor className="w-3.5 h-3.5 text-[#166534] shrink-0" />
                    <span className="truncate">Owner: {eq.owner_name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
                    <span>{eq.owner_phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
                    <span className="truncate">
                      {eq.village ? `${eq.village}, ` : ''}{eq.mandal || eq.district}
                    </span>
                  </div>
                </div>

                {/* Description preview */}
                {eq.description && (
                  <p className="text-[11px] text-[#64748b] line-clamp-2 leading-relaxed">
                    {eq.description}
                  </p>
                )}
              </div>

              {/* Action Bar */}
              <div className="p-4 bg-slate-50/80 border-t border-[#e2e8f0] flex items-center justify-between gap-2">
                <span className="text-[10px] text-[#94a3b8]">
                  Submitted {new Date(eq.created_at).toLocaleDateString()}
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenReview(eq)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] transition-colors shadow-2xs cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Inspect & Verify</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Inspection & Verification Modal */}
      {selectedItem && (
        <Modal
          isOpen={isReviewOpen}
          onClose={() => setIsReviewOpen(false)}
          title={`Equipment Verification: ${selectedItem.name}`}
          size="lg"
        >
          <div className="space-y-5 py-1 text-left text-xs">
            {itemLoading ? (
              <div className="p-8 text-center">
                <LoadingSpinner size="md" label="Loading equipment details & media..." />
              </div>
            ) : (
              <>
                {/* Media Showcase */}
                <div>
                  <h4 className="text-xs font-bold text-[#1e293b] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#166534]" />
                    <span>Uploaded Machinery Photos & Evidence</span>
                  </h4>

                  {itemDetails?.media && itemDetails.media.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {itemDetails.media.map((m) =>
                        m.media_type === 'VIDEO' ? (
                          <div
                            key={m.id}
                            className="relative rounded-2xl overflow-hidden border border-[#e2e8f0] bg-black aspect-video"
                          >
                            <video
                              src={m.file_url}
                              controls
                              className="w-full h-full object-contain"
                            />
                          </div>
                        ) : (
                          <a
                            key={m.id}
                            href={m.file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="group relative rounded-2xl overflow-hidden border border-[#e2e8f0] bg-slate-100 block aspect-video hover:opacity-90"
                          >
                            <img
                              src={m.file_url}
                              alt="Equipment photo"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold">
                              View Full Photo
                            </div>
                          </a>
                        )
                      )}
                    </div>
                  ) : (
                    <div className="p-6 bg-slate-50 rounded-2xl border border-[#e2e8f0] text-center text-[#64748b]">
                      No media files uploaded with this listing. Review specifications below.
                    </div>
                  )}
                </div>

                {/* Specs Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                    <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Category</span>
                    <p className="text-xs font-bold text-[#1e293b] mt-0.5">
                      {itemDetails?.category_name || itemDetails?.equipment_type || 'N/A'}
                    </p>
                  </div>
                  <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                    <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Rental Rate</span>
                    <p className="text-xs font-bold text-[#166534] mt-0.5">
                      ₹{itemDetails?.price_per_day}/day {itemDetails?.price_per_hour ? `| ₹${itemDetails?.price_per_hour}/hr` : ''}
                    </p>
                  </div>
                  <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                    <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Location</span>
                    <p className="text-xs font-bold text-[#1e293b] mt-0.5 truncate">
                      {itemDetails?.village ? `${itemDetails.village}, ` : ''}{itemDetails?.mandal || itemDetails?.district}
                    </p>
                  </div>
                </div>

                {/* Owner info card */}
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-[#e2e8f0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#94a3b8]">Machinery Owner</span>
                    <p className="text-xs font-bold text-[#1e293b]">
                      {itemDetails?.owner_name} &bull; ID: #{itemDetails?.owner_id}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#64748b]">
                    <span className="flex items-center gap-1 font-medium text-[#1e293b]">
                      <Phone className="w-3.5 h-3.5 text-[#166534]" />
                      {itemDetails?.owner_phone}
                    </span>
                    {itemDetails?.owner_email && (
                      <span className="flex items-center gap-1 truncate max-w-[160px]">
                        <Mail className="w-3.5 h-3.5 text-[#94a3b8]" />
                        {itemDetails.owner_email}
                      </span>
                    )}
                  </div>
                </div>

                {/* Description */}
                {itemDetails?.description && (
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-[#94a3b8]">
                      Owner Submitted Description
                    </span>
                    <p className="text-xs text-[#1e293b] leading-relaxed bg-[#f8fafc] p-3 rounded-xl border border-[#e2e8f0]">
                      {itemDetails.description}
                    </p>
                  </div>
                )}

                {/* Remarks & Decision Input */}
                <div className="space-y-2 pt-2 border-t border-[#e2e8f0]">
                  <label className="block text-xs font-bold text-[#1e293b]">
                    Verification Notes & Remarks {actionType === 'REJECT' && <span className="text-red-600">*</span>}
                  </label>
                  <textarea
                    rows={2}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder={
                      actionType === 'REJECT'
                        ? 'Enter reason for rejection (required, will be emailed to owner)...'
                        : 'Optional inspection remarks or condition notes...'
                    }
                    className="w-full p-3 text-xs rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                  />
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#e2e8f0]">
                  <button
                    type="button"
                    onClick={() => setIsReviewOpen(false)}
                    className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setActionType('REJECT')
                        handleSubmitDecision('REJECTED')
                      }}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-300 text-red-600 font-bold text-xs hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      <span>Reject Listing</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setActionType('VERIFY')
                        handleSubmitDecision('VERIFIED')
                      }}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#166534] text-white font-bold text-xs hover:bg-[#14532d] shadow-xs disabled:opacity-50 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isSubmitting ? 'Verifying...' : 'Approve & Verify'}</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
