import { useState, useEffect, useCallback } from 'react'
import {
  UserCheck,
  Building2,
  MapPin,
  Phone,
  Mail,
  Clock,
  Camera,
  Trash2,
  Navigation,
  Save,
  Eye,
  Edit3,
  Loader2,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import allocationService from '../../services/allocationService'
import authService from '../../services/authService'
import LoadingSpinner from '../../components/common/LoadingSpinner'

export default function AreaAdminPublicProfile() {
  const { refreshUser } = useAuth()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState('EDIT') // 'EDIT' | 'PREVIEW'
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [detectingGps, setDetectingGps] = useState(false)

  const [form, setForm] = useState({
    public_name: '',
    official_email: '',
    official_phone: '',
    office_working_hours: '',
    office_name: '',
    office_address: '',
    office_village: '',
    office_mandal: '',
    office_district: '',
    office_state: '',
    office_pin_code: '',
    office_latitude: '',
    office_longitude: '',
  })

  const syncForm = (p) => {
    setForm({
      public_name: p.publicName || '',
      official_email: p.officialEmail || '',
      official_phone: p.officialPhone || '',
      office_working_hours: p.workingHours || '',
      office_name: p.officeName || '',
      office_address: p.officeAddress || '',
      office_village: p.officeVillage || '',
      office_mandal: p.officeMandal || '',
      office_district: p.officeDistrict || '',
      office_state: p.officeState || '',
      office_pin_code: p.officePinCode || '',
      office_latitude: p.officeLatitude !== null && p.officeLatitude !== undefined ? String(p.officeLatitude) : '',
      office_longitude: p.officeLongitude !== null && p.officeLongitude !== undefined ? String(p.officeLongitude) : '',
    })
  }

  const loadProfile = useCallback(async () => {
    setLoading(true)
    try {
      const res = await allocationService.getMyAreaAdminPublicProfile()
      if (res?.success && res.data) {
        setProfile(res.data)
        syncForm(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to load public profile')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadProfile()
    })
    return () => {
      active = false
    }
  }, [loadProfile])

  const handleFieldChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingPhoto(true)
    try {
      const res = await authService.uploadAdminAvatar(file)
      if (res?.success) {
        toast.success('Profile picture uploaded to Cloudinary!')
        setProfile((prev) => (prev ? { ...prev, profileImageUrl: res.data?.profile_image_url || null } : prev))
        if (refreshUser) await refreshUser()
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to upload profile photo')
    } finally {
      setUploadingPhoto(false)
      e.target.value = ''
    }
  }

  const handleRemoveAvatar = async () => {
    setUploadingPhoto(true)
    try {
      const res = await authService.removeAdminAvatar()
      if (res?.success) {
        toast.success('Profile picture removed. Using default avatar.')
        setProfile((prev) => (prev ? { ...prev, profileImageUrl: null } : prev))
        if (refreshUser) await refreshUser()
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to remove profile picture')
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in your browser. Enter coordinates manually.')
      return
    }
    setDetectingGps(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))
        setForm((prev) => ({
          ...prev,
          office_latitude: String(lat),
          office_longitude: String(lng),
        }))
        setDetectingGps(false)
        toast.success('Office GPS coordinates filled cleanly!')
      },
      () => {
        setDetectingGps(false)
        toast.error('GPS access declined. Please enter office address & coordinates manually.')
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  const handleSaveChanges = async (e) => {
    e.preventDefault()
    if (!form.public_name.trim() || form.public_name.trim().length < 2) {
      toast.error('Public name must be at least 2 characters.')
      return
    }
    if (form.official_phone.trim() && !/^[6-9]\d{9}$/.test(form.official_phone.trim())) {
      toast.error('Official phone must be a valid 10-digit Indian mobile number.')
      return
    }
    if (form.office_pin_code.trim() && !/^\d{6}$/.test(form.office_pin_code.trim())) {
      toast.error('Office PIN code must be a 6-digit number.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        public_name: form.public_name.trim(),
        official_email: form.official_email.trim(),
        official_phone: form.official_phone.trim(),
        office_working_hours: form.office_working_hours.trim(),
        office_name: form.office_name.trim(),
        office_address: form.office_address.trim(),
        office_village: form.office_village.trim(),
        office_mandal: form.office_mandal.trim(),
        office_district: form.office_district.trim(),
        office_state: form.office_state.trim(),
        office_pin_code: form.office_pin_code.trim(),
        office_latitude: form.office_latitude.trim() ? Number(form.office_latitude.trim()) : null,
        office_longitude: form.office_longitude.trim() ? Number(form.office_longitude.trim()) : null,
      }
      const res = await allocationService.updateMyAreaAdminPublicProfile(payload)
      if (res?.success && res.data) {
        setProfile(res.data)
        syncForm(res.data)
        toast.success('Public profile & office address saved!')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to update public profile')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="py-20 text-center">
        <LoadingSpinner size="lg" label="Loading My Public Profile..." />
      </div>
    )
  }

  const previewDirectionUrl =
    form.office_latitude && form.office_longitude
      ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
          `${form.office_latitude},${form.office_longitude}`
        )}`
      : form.office_address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(form.office_address)}`
      : null

  return (
    <div className="space-y-6 text-left max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f0fdf4] text-[#166534] border border-green-200 text-xs font-extrabold">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Public Contact &amp; Office Directory</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900">My Public Profile</h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Configure only the official public details and office location visible to assigned Farmers and Owners. Personal home details remain private.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-2xl shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('EDIT')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
              mode === 'EDIT' ? 'bg-[#166534] text-white shadow-xs' : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('PREVIEW')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
              mode === 'PREVIEW' ? 'bg-[#166534] text-white shadow-xs' : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview Profile</span>
          </button>
        </div>
      </div>

      {mode === 'PREVIEW' ? (
        <div className="bg-white rounded-3xl border-2 border-emerald-200 p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#166534] uppercase">
            <ShieldCheck className="w-4 h-4" />
            <span>Live Farmer &amp; Owner View Preview</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 rounded-2xl bg-[#f8fafc] border border-slate-200">
            <div className="lg:col-span-5 flex items-start gap-4">
              {profile?.profileImageUrl ? (
                <img
                  src={profile.profileImageUrl}
                  alt={form.public_name}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-[#166534] shrink-0"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-[#166534] text-white flex items-center justify-center font-black text-3xl shrink-0">
                  {(form.public_name || 'A').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="space-y-1">
                <p className="text-xl font-black text-slate-900">{form.public_name}</p>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#166534] text-xs font-bold">
                  Designation: Area Admin
                </span>
                <p className="text-xs text-slate-600 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#166534]" />
                  <span>{profile?.assignedArea || 'Assigned Area'}</span>
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-2 text-sm">
              <p className="font-bold text-slate-800 flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#166534]" />
                <span>{form.official_phone}</span>
              </p>
              <p className="text-slate-700 flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#166534]" />
                <span>{form.official_email}</span>
              </p>
              <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1">
                <p className="font-extrabold text-[#166534] flex items-center gap-1.5 text-xs">
                  <Building2 className="w-4 h-4" />
                  <span>{form.office_name || 'Regional Office'}</span>
                </p>
                <p className="text-xs text-slate-700">
                  {form.office_address}
                  {form.office_pin_code ? ` • PIN ${form.office_pin_code}` : ''}
                </p>
                <p className="text-xs text-slate-500 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Working Hours: {form.office_working_hours}</span>
                </p>
              </div>
            </div>
          </div>

          {previewDirectionUrl && (
            <a
              href={previewDirectionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#166534] text-white text-xs font-bold"
            >
              <Navigation className="w-4 h-4" />
              <span>Test Office Google Maps Directions</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      ) : (
        <form onSubmit={handleSaveChanges} className="space-y-6">
          {/* Optional Profile Picture Box */}
          <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {profile?.profileImageUrl ? (
                <img
                  src={profile.profileImageUrl}
                  alt={form.public_name}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-[#166534]"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-[#166534] text-white flex items-center justify-center font-black text-3xl">
                  {(form.public_name || 'A').charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <h2 className="text-base font-black text-slate-900">Profile Picture (Optional)</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Shown publicly to Farmers &amp; Owners assigned to you. Stored cleanly in Cloudinary.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold cursor-pointer">
                {uploadingPhoto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                <span>{profile?.profileImageUrl ? 'Change Photo' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  onChange={handleAvatarUpload}
                  disabled={uploadingPhoto}
                  className="hidden"
                />
              </label>

              {profile?.profileImageUrl && (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>

          {/* Public Contact Fields */}
          <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-2xs space-y-4">
            <h2 className="text-base font-black text-slate-900">Official Public Contact Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Public Display Name *</label>
                <input
                  type="text"
                  name="public_name"
                  required
                  value={form.public_name}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Official Mobile Number *</label>
                <input
                  type="text"
                  name="official_phone"
                  maxLength={10}
                  value={form.official_phone}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Official Email Address *</label>
                <input
                  type="email"
                  name="official_email"
                  value={form.official_email}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Office Working Hours</label>
                <input
                  type="text"
                  name="office_working_hours"
                  placeholder="e.g. Mon–Sat, 9:00 AM – 6:00 PM"
                  value={form.office_working_hours}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>
            </div>
          </div>

          {/* Separate Office Address & Coordinates */}
          <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-black text-slate-900">Office Address (Separate from Personal Address)</h2>
                <p className="text-xs text-slate-600">
                  Displayed to Farmers &amp; Owners for in-person assistance, maps, and Google Maps directions.
                </p>
              </div>
              <button
                type="button"
                disabled={detectingGps}
                onClick={handleUseCurrentGps}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#f0fdf4] hover:bg-green-100 text-[#166534] border border-green-300 text-xs font-bold cursor-pointer shrink-0"
              >
                <Navigation className="w-4 h-4" />
                <span>{detectingGps ? 'Detecting GPS...' : 'Use Current Office GPS'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Office / Hub Name</label>
                <input
                  type="text"
                  name="office_name"
                  value={form.office_name}
                  onChange={handleFieldChange}
                  placeholder="e.g. Tirupati AgriRent Assistance Center"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">PIN Code</label>
                <input
                  type="text"
                  name="office_pin_code"
                  maxLength={6}
                  value={form.office_pin_code}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Complete Office Street / Building Address</label>
                <input
                  type="text"
                  name="office_address"
                  value={form.office_address}
                  onChange={handleFieldChange}
                  placeholder="Building, street, landmark..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Village / Town</label>
                <input
                  type="text"
                  name="office_village"
                  value={form.office_village}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mandal</label>
                <input
                  type="text"
                  name="office_mandal"
                  value={form.office_mandal}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">District</label>
                <input
                  type="text"
                  name="office_district"
                  value={form.office_district}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">State</label>
                <input
                  type="text"
                  name="office_state"
                  value={form.office_state}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Office Latitude</label>
                <input
                  type="text"
                  name="office_latitude"
                  value={form.office_latitude}
                  onChange={handleFieldChange}
                  placeholder="e.g. 13.6288"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Office Longitude</label>
                <input
                  type="text"
                  name="office_longitude"
                  value={form.office_longitude}
                  onChange={handleFieldChange}
                  placeholder="e.g. 79.4192"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-[#166534] hover:bg-[#14532d] disabled:opacity-60 text-white text-sm font-black shadow-sm cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? 'Saving Public Profile...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
