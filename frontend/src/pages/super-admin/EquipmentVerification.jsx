import { useState, useEffect } from 'react'
import {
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
  Info,
} from 'lucide-react'
import toast from 'react-hot-toast'
import superAdminService from '../../services/superAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import Modal from '../../components/common/Modal'

export default function EquipmentVerification() {
  const [equipmentList, setEquipmentList] = useState([])
  const [areaAdmins, setAreaAdmins] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  // Review modal state
  const [selectedItem, setSelectedItem] = useState(null)
  const [itemDetails, setItemDetails] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [isReviewOpen, setIsReviewOpen] = useState(false)

  // Confirmation step state
  const [remarks, setRemarks] = useState('')
  const [decisionConfirm, setDecisionConfirm] = useState(null) // 'VERIFIED' | 'REJECTED' | null
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let isMounted = true
    Promise.all([
      superAdminService.getPendingEquipment(),
      superAdminService.getAreaAdmins().catch(() => ({ data: [] })),
    ])
      .then(([pendingRes, aaRes]) => {
        if (!isMounted) return
        setEquipmentList(Array.isArray(pendingRes?.data) ? pendingRes.data : [])
        setAreaAdmins(Array.isArray(aaRes?.data) ? aaRes.data : [])
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load pending verification queue:', err)
        setError(err?.message || 'Unable to load equipment awaiting verification.')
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

  const getAreaAdminForLocation = (locationId) => {
    if (!locationId) return null
    return areaAdmins.find((aa) => Number(aa.location_id) === Number(locationId) && aa.status === 'ACTIVE')
  }

  const handleOpenReview = async (item) => {
    setSelectedItem(item)
    setItemDetails(item)
    setIsReviewOpen(true)
    setDetailsLoading(true)
    setRemarks('')
    setDecisionConfirm(null)

    try {
      const res = await superAdminService.getEquipmentDetails(item.id)
      if (res?.success && res.data) {
        setItemDetails(res.data)
      }
    } catch {
      // keep list details
    } finally {
      setDetailsLoading(false)
    }
  }

  const handleExecuteDecision = async () => {
    if (!selectedItem || !decisionConfirm) return

    if (decisionConfirm === 'REJECTED' && !remarks.trim()) {
      toast.error('Please enter a rejection reason so the equipment owner can correct the listing.')
      return
    }

    try {
      setIsSubmitting(true)
      const res = await superAdminService.verifyEquipment(selectedItem.id, {
        verification_status: decisionConfirm,
        remarks: remarks.trim() || undefined,
      })

      if (res?.success) {
        toast.success(
          decisionConfirm === 'VERIFIED'
            ? `Equipment #${selectedItem.id} verified and published!`
            : `Equipment #${selectedItem.id} rejected with remarks.`
        )
        setDecisionConfirm(null)
        setIsReviewOpen(false)
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Verification decision failed.')
      }
    } catch (err) {
      console.error('Equipment verification error:', err)
      toast.error(err?.message || 'Failed to update equipment verification status.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const mediaList = Array.isArray(itemDetails?.media) ? itemDetails.media : []

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Platform Equipment Verification
            </h1>
            <Badge variant="warning" size="sm">
              {equipmentList.length} Pending
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Review unverified machinery submissions across all regions, inspect photos & videos, and grant or reject verification.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 shadow-2xs shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* Workflow Notice */}
      <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Area Admin Coordination:</strong> Regional Area Administrators handle local verification in their assigned territories. Where an Area Admin is assigned, cards highlight their assignment so Super Admins can coordinate or step in for platform-wide approvals without bypassing standard inspection checks.
        </div>
      </div>

      {/* Queue Grid */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading verification queue..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : equipmentList.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <CheckCircle2 className="w-12 h-12 text-[#22c55e] mx-auto mb-2" />
          <p className="text-base font-bold text-[#1e293b]">All machinery verified!</p>
          <p className="text-xs text-[#64748b]">
            There are currently zero pending equipment listings awaiting administrative review across the platform.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {equipmentList.map((eq) => {
            const assignedAA = getAreaAdminForLocation(eq.location_id)
            return (
              <div
                key={eq.id}
                className="bg-white rounded-3xl border border-[#e2e8f0] p-5 shadow-xs hover:border-[#22c55e] transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                      <Tractor className="w-5 h-5" />
                    </div>
                    <Badge variant="warning" size="sm">
                      {eq.verification_status}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[#1e293b]">{eq.name}</h3>
                    <p className="text-[11px] text-[#64748b]">
                      #{eq.id} &bull; {eq.category_name || eq.equipment_type}
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] text-xs space-y-1">
                    <p className="font-semibold text-[#1e293b]">Owner: {eq.owner_name}</p>
                    <p className="text-[11px] text-[#64748b] flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-[#166534]" />
                      <span>
                        {[eq.village, eq.mandal, eq.district, eq.state].filter(Boolean).join(', ') ||
                          `Location #${eq.location_id}`}
                      </span>
                    </p>
                    <p className="font-bold text-[#166534]">
                      ₹{Number(eq.price_per_day || 0).toLocaleString()} / day
                    </p>
                  </div>

                  {assignedAA ? (
                    <p className="text-[11px] text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-xl font-medium">
                      Assigned Area Admin: {assignedAA.full_name}
                    </p>
                  ) : (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl font-medium">
                      No active Area Admin assigned to this location
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenReview(eq)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  <span>Inspect Media & Decide</span>
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Inspection & Decision Modal */}
      <Modal
        isOpen={isReviewOpen}
        onClose={() => !isSubmitting && setIsReviewOpen(false)}
        title={itemDetails ? `Verify Machinery • #${itemDetails.id} ${itemDetails.name}` : 'Verify Machinery'}
        size="lg"
      >
        {itemDetails && (
          <div className="space-y-5 text-xs">
            {detailsLoading && <LoadingSpinner size="sm" label="Loading machinery media..." />}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0]">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#64748b] uppercase">Machinery Specs</p>
                <p className="font-bold text-sm text-[#1e293b]">{itemDetails.name}</p>
                <p className="text-[#64748b]">
                  Category: <strong className="text-[#1e293b]">{itemDetails.category_name || itemDetails.equipment_type}</strong>
                </p>
                <p className="font-bold text-[#166534]">
                  ₹{Number(itemDetails.price_per_day || 0).toLocaleString()} / day
                  {itemDetails.price_per_hour ? ` • ₹${Number(itemDetails.price_per_hour).toLocaleString()} / hr` : ''}
                </p>
                <p className="text-[#64748b]">
                  Current Verification Status:{' '}
                  <Badge variant="warning" size="sm">
                    {itemDetails.verification_status}
                  </Badge>
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#64748b] uppercase">Owner & Location</p>
                <p className="font-bold text-[#1e293b]">{itemDetails.owner_name}</p>
                <p className="flex items-center gap-1.5 text-[#64748b]">
                  <Phone className="w-3.5 h-3.5" />
                  <span>{itemDetails.owner_phone}</span>
                </p>
                <p className="flex items-center gap-1.5 text-[#64748b]">
                  <Mail className="w-3.5 h-3.5" />
                  <span>{itemDetails.owner_email}</span>
                </p>
                <p className="flex items-center gap-1.5 text-[#64748b]">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {[
                      itemDetails.village,
                      itemDetails.mandal,
                      itemDetails.district,
                      itemDetails.state,
                    ]
                      .filter(Boolean)
                      .join(', ') || `Location #${itemDetails.location_id}`}
                  </span>
                </p>
              </div>
            </div>

            {itemDetails.description && (
              <div className="p-3 rounded-2xl border border-[#e2e8f0] bg-white">
                <p className="font-bold text-[#1e293b] mb-1">Description</p>
                <p className="text-[#64748b]">{itemDetails.description}</p>
              </div>
            )}

            {/* Uploaded Photos & Videos */}
            <div className="space-y-2">
              <p className="font-bold text-sm text-[#1e293b] flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#166534]" />
                <span>Uploaded Photos & Videos ({mediaList.length})</span>
              </p>

              {mediaList.length === 0 ? (
                <p className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-center">
                  No photos or videos attached yet. Reject with remarks requesting owner media if unverified.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {mediaList.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl overflow-hidden border border-[#e2e8f0] bg-slate-50"
                    >
                      {m.media_type === 'VIDEO' ? (
                        <video src={m.file_url} controls className="w-full h-44 object-cover bg-black" />
                      ) : (
                        <img
                          src={m.file_url}
                          alt="Equipment verification"
                          className="w-full h-44 object-cover"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Verification Remarks & Confirmation */}
            <div className="space-y-3 pt-3 border-t border-[#e2e8f0]">
              <div className="space-y-1">
                <label className="block font-bold text-[#1e293b]">
                  Verification Remarks (Mandatory if Rejecting)
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter verification inspection notes or rejection reason for the owner..."
                  className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                />
              </div>

              {decisionConfirm ? (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
                  <p className="font-bold text-amber-900">
                    Confirm Final Decision: Mark this equipment as {decisionConfirm}?
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setDecisionConfirm(null)}
                      className="px-4 py-2 rounded-xl font-semibold text-[#64748b] hover:bg-white cursor-pointer"
                    >
                      Go Back
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleExecuteDecision}
                      className={`px-4 py-2 rounded-xl font-bold text-white cursor-pointer disabled:opacity-50 ${
                        decisionConfirm === 'VERIFIED'
                          ? 'bg-[#166534] hover:bg-[#14532d]'
                          : 'bg-red-600 hover:bg-red-700'
                      }`}
                    >
                      {isSubmitting ? 'Submitting...' : `Confirm ${decisionConfirm}`}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!remarks.trim()) {
                        toast.error('Please enter rejection remarks before rejecting.')
                        return
                      }
                      setDecisionConfirm('REJECTED')
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold hover:bg-red-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>Reject Listing</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecisionConfirm('VERIFIED')}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d] cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>Approve & Verify</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
