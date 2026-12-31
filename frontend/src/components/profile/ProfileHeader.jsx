import { useState, useRef } from 'react'
import {
  User,
  ShieldCheck,
  CheckCircle2,
  Clock,
  MapPin,
  Calendar,
  Sparkles,
  Camera,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import authService from '../../services/authService'
import UserAvatar from '../common/UserAvatar'

const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp']
const MAX_AVATAR_BYTES = 5 * 1024 * 1024

export default function ProfileHeader({ user, activeTab, onSelectTab, locationData }) {
  const { refreshUser } = useAuth()
  const fileInputRef = useRef(null)
  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)

  const isAdminRole = ['SUPER_ADMIN', 'AREA_ADMIN'].includes(user?.role?.toUpperCase())
  const hasSavedPhoto = Boolean(user?.profile_image_url)

  const clearPreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setSelectedFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleFilePicked = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      toast.error('Please select a JPG, PNG, or WEBP image file.')
      e.target.value = ''
      return
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('Profile picture must be 5 MB or smaller.')
      e.target.value = ''
      return
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleUploadAvatar = async () => {
    if (!selectedFile || isUploadingAvatar) return
    try {
      setIsUploadingAvatar(true)
      const res = await authService.uploadAdminAvatar(selectedFile)
      if (res?.success) {
        await refreshUser()
        clearPreview()
        toast.success('Admin profile picture updated!')
      } else {
        toast.error(res?.message || 'Failed to upload profile picture')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to upload profile picture')
    } finally {
      setIsUploadingAvatar(false)
    }
  }

  const handleRemoveAvatar = async () => {
    if (isUploadingAvatar) return
    try {
      setIsUploadingAvatar(true)
      const res = await authService.removeAdminAvatar()
      if (res?.success) {
        clearPreview()
        await refreshUser()
        toast.success('Profile picture removed. Using default avatar.')
      } else {
        toast.error(res?.message || 'Failed to remove profile picture')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to remove profile picture')
    } finally {
      setIsUploadingAvatar(false)
    }
  }

  // Format role label & color
  const getRoleBadge = (role) => {
    switch (role?.toUpperCase()) {
      case 'SUPER_ADMIN':
        return {
          label: 'Super Administrator',
          classes: 'bg-amber-100 text-amber-900 border-amber-300',
          dot: 'bg-amber-500',
        }
      case 'AREA_ADMIN':
        return {
          label: 'Area Administrator',
          classes: 'bg-purple-100 text-purple-900 border-purple-300',
          dot: 'bg-purple-500',
        }
      case 'OWNER':
        return {
          label: 'Equipment Owner',
          classes: 'bg-blue-100 text-blue-900 border-blue-300',
          dot: 'bg-blue-500',
        }
      case 'FARMER':
      default:
        return {
          label: 'Farmer (Renter)',
          classes: 'bg-emerald-100 text-emerald-900 border-emerald-300',
          dot: 'bg-emerald-500',
        }
    }
  }

  const roleMeta = getRoleBadge(user?.role)
  const isVerifiedOwner = user?.role === 'OWNER' && user?.verification_status === 'VERIFIED'
  const isPendingOwner = user?.role === 'OWNER' && user?.verification_status === 'PENDING'

  // Format created date
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric',
      })
    : 'Active Member'

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-6">
      {/* Top Agricultural Pattern Banner */}
      <div className="h-32 bg-gradient-to-r from-emerald-800 via-green-700 to-emerald-900 relative">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="absolute top-4 right-4 flex items-center space-x-2 text-white/90 text-xs font-medium bg-black/20 backdrop-blur-sm px-3 py-1.5 rounded-full border border-white/10">
          <Calendar className="w-3.5 h-3.5" />
          <span>Member since {memberSince}</span>
        </div>
      </div>

      {/* Profile Details Container */}
      <div className="px-6 pb-6 pt-0 relative">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between -mt-16 sm:-mt-12 mb-6 gap-4">
          {/* Avatar and Basic Identifiers */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="flex flex-col items-start gap-2">
              <div className="relative group">
                <UserAvatar
                  user={user}
                  previewUrl={previewUrl}
                  size="xl"
                  className="border-4 border-white shadow-md"
                />
                {isAdminRole && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                    title={hasSavedPhoto ? 'Change profile picture' : 'Upload optional profile picture'}
                    className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#166534] hover:bg-[#14532d] text-white shadow flex items-center justify-center border-2 border-white cursor-pointer disabled:opacity-60"
                    aria-label="Choose admin profile picture"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                )}
                {!isAdminRole && (
                  <div
                    className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white shadow flex items-center justify-center border border-slate-200"
                    title="Account Status: Active"
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 animate-pulse" />
                  </div>
                )}
              </div>

              {isAdminRole && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    onChange={handleFilePicked}
                    className="hidden"
                  />
                  {previewUrl ? (
                    <>
                      <button
                        type="button"
                        onClick={handleUploadAvatar}
                        disabled={isUploadingAvatar}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#166534] text-white text-[11px] font-bold hover:bg-[#14532d] cursor-pointer disabled:opacity-50"
                      >
                        <Upload className="w-3 h-3" />
                        <span>{isUploadingAvatar ? 'Saving...' : 'Save Photo'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={clearPreview}
                        disabled={isUploadingAvatar}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold hover:bg-slate-200 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                        <span>Cancel</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingAvatar}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[#166534] text-[11px] font-bold hover:bg-emerald-100 cursor-pointer"
                      >
                        <Camera className="w-3 h-3" />
                        <span>{hasSavedPhoto ? 'Change Photo' : 'Add Photo (Optional)'}</span>
                      </button>
                      {hasSavedPhoto && (
                        <button
                          type="button"
                          onClick={handleRemoveAvatar}
                          disabled={isUploadingAvatar}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold hover:bg-red-100 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="pt-2 sm:pt-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {user?.full_name || 'AgriRent User'}
                </h1>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${roleMeta.classes}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${roleMeta.dot}`} />
                  {roleMeta.label}
                </span>

                {isVerifiedOwner && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    <CheckCircle2 className="w-3 h-3 mr-1" /> Verified Owner
                  </span>
                )}
                {isPendingOwner && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300">
                    <Clock className="w-3 h-3 mr-1" /> Pending Verification
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-y-1 gap-x-4 mt-1 text-sm text-slate-600">
                <span className="font-medium text-slate-700">{user?.email}</span>
                <span>•</span>
                <span>+91 {user?.phone}</span>
                {locationData && (
                  <>
                    <span>•</span>
                    <span className="inline-flex items-center text-emerald-700">
                      <MapPin className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                      {locationData.village}, {locationData.mandal}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Quick CTA Tab trigger */}
          <div className="flex items-center space-x-2 pt-2 sm:pt-0">
            {activeTab !== 'edit' ? (
              <button
                type="button"
                onClick={() => onSelectTab('edit')}
                className="inline-flex items-center px-4 py-2 border border-emerald-600 rounded-xl text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors shadow-sm"
              >
                <Sparkles className="w-4 h-4 mr-2 text-emerald-600" />
                Edit Profile
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectTab('overview')}
                className="inline-flex items-center px-4 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-sm"
              >
                View Profile
              </button>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="border-t border-slate-100 pt-4 flex items-center overflow-x-auto no-scrollbar space-x-2">
          {[
            { id: 'overview', label: 'My Profile', icon: User },
            { id: 'edit', label: 'Edit Profile', icon: Sparkles },
            { id: 'location', label: 'Location & Area', icon: MapPin },
            { id: 'settings', label: 'Account & Security', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`flex items-center px-4 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-emerald-700 text-white shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-4 h-4 mr-2 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

