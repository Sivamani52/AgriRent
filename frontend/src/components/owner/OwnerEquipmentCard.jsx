import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Tractor,
  Camera,
  Edit3,
  Trash2,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  MapPin,
  Loader2,
  Wrench,
  ChevronDown,
} from 'lucide-react'
import toast from 'react-hot-toast'
import equipmentService from '../../services/equipmentService'
import { StarRatingDisplay } from '../common/StarRating'

export default function OwnerEquipmentCard({
  equipment,
  onManageMedia,
  onDeleted,
  onStatusUpdated,
}) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [isChangingStatus, setIsChangingStatus] = useState(false)
  const [showStatusMenu, setShowStatusMenu] = useState(false)

  const {
    id,
    name,
    category_name,
    equipment_type,
    price_per_day,
    price_per_hour,
    status,
    verification_status,
    verification_remarks,
    thumbnail_url,
    location_id,
    average_rating,
    total_reviews,
  } = equipment

  const getVerificationBadge = (vStatus) => {
    switch (vStatus) {
      case 'VERIFIED':
        return {
          label: 'Verified by Admin',
          classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          dot: 'bg-emerald-500',
          icon: CheckCircle2,
        }
      case 'REJECTED':
        return {
          label: 'Verification Rejected',
          classes: 'bg-red-50 text-red-800 border-red-200',
          dot: 'bg-red-500',
          icon: XCircle,
        }
      case 'PENDING':
      default:
        return {
          label: 'Pending Admin Verification',
          classes: 'bg-amber-50 text-amber-800 border-amber-200',
          dot: 'bg-amber-500',
          icon: Clock,
        }
    }
  }

  const getStatusBadge = (eStatus) => {
    switch (eStatus) {
      case 'AVAILABLE':
        return {
          label: 'Available for Rent',
          classes: 'bg-emerald-100 text-emerald-900 border-emerald-300',
          dot: 'bg-emerald-600',
        }
      case 'BOOKED':
        return {
          label: 'Booked',
          classes: 'bg-blue-100 text-blue-900 border-blue-300',
          dot: 'bg-blue-600',
        }
      case 'IN_USE':
        return {
          label: 'In Field Use',
          classes: 'bg-purple-100 text-purple-900 border-purple-300',
          dot: 'bg-purple-600',
        }
      case 'MAINTENANCE':
        return {
          label: 'In Maintenance',
          classes: 'bg-amber-100 text-amber-900 border-amber-300',
          dot: 'bg-amber-600',
        }
      case 'DAMAGED':
        return {
          label: 'Damaged',
          classes: 'bg-red-100 text-red-900 border-red-300',
          dot: 'bg-red-600',
        }
      case 'UNDER_INSPECTION':
      default:
        return {
          label: 'Under Inspection',
          classes: 'bg-orange-100 text-orange-900 border-orange-300',
          dot: 'bg-orange-600',
        }
    }
  }

  const vBadge = getVerificationBadge(verification_status)
  const VIcon = vBadge.icon
  const sBadge = getStatusBadge(status)

  // Handle owner delete
  const handleDelete = async () => {
    const confirmMsg = `Are you sure you want to delete "${name}"? This action cannot be reversed.`
    if (!window.confirm(confirmMsg)) return

    try {
      setIsDeleting(true)
      const res = await equipmentService.deleteEquipment(id)
      if (res?.success) {
        toast.success(`Equipment "${name}" deleted`)
        if (onDeleted) onDeleted(id)
      } else {
        toast.error(res?.message || 'Failed to delete equipment')
      }
    } catch (err) {
      console.error('Delete equipment error:', err)
      const msg =
        err.response?.data?.message || err.message || 'Cannot delete equipment with active bookings'
      toast.error(msg)
    } finally {
      setIsDeleting(false)
    }
  }

  // Handle status update (e.g., AVAILABLE <-> MAINTENANCE)
  const handleStatusChange = async (newStatus) => {
    setShowStatusMenu(false)
    if (newStatus === status) return

    try {
      setIsChangingStatus(true)
      const res = await equipmentService.updateEquipmentStatus(id, newStatus)
      if (res?.success) {
        toast.success(`Status updated to ${newStatus}`)
        if (onStatusUpdated) onStatusUpdated(id, newStatus)
      } else {
        toast.error(res?.message || 'Failed to update status')
      }
    } catch (err) {
      console.error('Update status error:', err)
      toast.error(err.response?.data?.message || err.message || 'Failed to update status')
    } finally {
      setIsChangingStatus(false)
    }
  }

  const isVerified = verification_status === 'VERIFIED'

  return (
    <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between text-left group">
      {/* Top Media & Badges */}
      <div>
        <div className="relative aspect-video w-full bg-slate-100 overflow-hidden flex items-center justify-center">
          {thumbnail_url ? (
            <img
              src={thumbnail_url}
              alt={name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-slate-300 space-y-1">
              <Tractor className="w-12 h-12" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                No Photo Uploaded
              </span>
            </div>
          )}

          {/* Operational Status Pill */}
          <span
            className={`absolute top-3 left-3 inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border backdrop-blur-xs shadow-xs ${sBadge.classes}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${sBadge.dot}`} />
            {sBadge.label}
          </span>

          {/* Media shortcut trigger */}
          <button
            type="button"
            onClick={() => onManageMedia(equipment)}
            className="absolute top-3 right-3 p-2 rounded-xl bg-white/90 hover:bg-white text-slate-700 shadow-xs backdrop-blur-xs transition-colors"
            title="Manage Media & Photos"
          >
            <Camera className="w-4 h-4 text-slate-700" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 space-y-3">
          {/* Verification Badge */}
          <div className="flex items-center justify-between">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${vBadge.classes}`}
            >
              <VIcon className="w-3 h-3 mr-1" />
              {vBadge.label}
            </span>

            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
              {category_name || equipment_type || 'Machinery'}
            </span>
          </div>

          {verification_status === 'REJECTED' && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-900 space-y-0.5">
              <span className="font-bold block text-red-800">Rejection Reason:</span>
              <p className="leading-snug">
                {verification_remarks || 'Rejected by administrator. Please review listing details and contact Area Admin.'}
              </p>
            </div>
          )}

          {/* Title & Ref */}
          <div>
            <h3 className="text-base font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-1">
              {name}
            </h3>
            <div className="mt-1">
              <StarRatingDisplay averageRating={average_rating} totalReviews={total_reviews} compact />
            </div>
            <div className="flex items-center text-xs text-slate-500 space-x-1 mt-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Location Area #{location_id || 'Primary'}</span>
            </div>
          </div>

          {/* Pricing Box */}
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-medium text-slate-400 block uppercase">Daily Rate</span>
              <span className="text-base font-black text-slate-900">
                ₹{Number(price_per_day || 0).toLocaleString('en-IN')}
                <span className="text-xs font-semibold text-slate-500 font-normal"> / day</span>
              </span>
            </div>

            {price_per_hour && (
              <div className="text-right">
                <span className="text-[10px] font-medium text-slate-400 block uppercase">Hourly Rate</span>
                <span className="text-xs font-bold text-slate-700">
                  ₹{Number(price_per_hour).toLocaleString('en-IN')} / hr
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-4 sm:p-5 pt-0 border-t border-slate-100/80 mt-2 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          {/* Manage Media */}
          <button
            type="button"
            onClick={() => onManageMedia(equipment)}
            className="w-full flex items-center justify-center space-x-1.5 py-2 px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold border border-slate-200 transition-colors"
          >
            <Camera className="w-3.5 h-3.5 text-emerald-700" />
            <span>Photos</span>
          </button>

          {/* Edit */}
          <Link
            to={`/owner/equipment/${id}/edit`}
            className="w-full flex items-center justify-center space-x-1.5 py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold border border-emerald-200 transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5 text-emerald-700" />
            <span>Edit Details</span>
          </Link>
        </div>

        {/* Status Dropdown & Delete Action */}
        <div className="flex items-center justify-between pt-1">
          {/* Status Changer (for verified machinery) */}
          {isVerified ? (
            <div className="relative">
              <button
                type="button"
                disabled={isChangingStatus}
                onClick={() => setShowStatusMenu(!showStatusMenu)}
                className="inline-flex items-center space-x-1 text-xs font-bold text-slate-600 hover:text-slate-900 py-1 px-2 rounded-lg hover:bg-slate-100 transition-colors"
              >
                {isChangingStatus ? (
                  <Loader2 className="w-3 h-3 animate-spin text-emerald-600" />
                ) : (
                  <Wrench className="w-3 h-3 text-slate-500" />
                )}
                <span>Status</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {showStatusMenu && (
                <div className="absolute bottom-full left-0 mb-1 w-44 bg-white border border-slate-200 rounded-2xl shadow-xl p-1 z-20 space-y-0.5 animate-in fade-in zoom-in-95">
                  <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                    Set Operational Status
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStatusChange('AVAILABLE')}
                    className="w-full text-left px-2.5 py-1.5 text-xs font-semibold rounded-xl hover:bg-emerald-50 hover:text-emerald-800 flex items-center space-x-1.5 text-slate-700"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>AVAILABLE</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange('MAINTENANCE')}
                    className="w-full text-left px-2.5 py-1.5 text-xs font-semibold rounded-xl hover:bg-amber-50 hover:text-amber-800 flex items-center space-x-1.5 text-slate-700"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    <span>MAINTENANCE</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <span className="text-[11px] text-amber-700 font-medium flex items-center space-x-1">
              <AlertTriangle className="w-3 h-3 text-amber-600" />
              <span>Awaiting admin check</span>
            </span>
          )}

          {/* Delete Button */}
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleDelete}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
            title="Delete equipment"
          >
            {isDeleting ? (
              <Loader2 className="w-4 h-4 animate-spin text-red-600" />
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
