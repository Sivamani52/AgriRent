import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Tractor,
  UserCheck,
  ShieldCheck,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  MapPin,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Navigation,
  Building2,
  FileText,
  Camera,
  X,
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import authService from '../../services/authService'
import locationService from '../../services/locationService'
import Button from '../../components/common/Button'
import Input from '../../components/common/Input'
import Select from '../../components/common/Select'

function Register() {
  const [searchParams] = useSearchParams()
  const rawRoleParam = searchParams.get('role')?.toUpperCase()
  const initialRole =
    rawRoleParam === 'OWNER'
      ? 'OWNER'
      : rawRoleParam === 'AREA_ADMIN'
        ? 'AREA_ADMIN'
        : 'FARMER'

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    role: initialRole,
    password: '',
    confirm_password: '',
    location_id: '',
    address: '',
    state: '',
    district: '',
    mandal: '',
    village: '',
    pin_code: '',
    latitude: '',
    longitude: '',
    location_source: 'MANUAL',
    proposed_office_address: '',
    application_reason: '',
    termsAccepted: false,
  })
  const [profilePhotoFile, setProfilePhotoFile] = useState(null)
  const [profilePhotoPreview, setProfilePhotoPreview] = useState('')
  const [submittedApplication, setSubmittedApplication] = useState(null)
  const [isDetectingGps, setIsDetectingGps] = useState(false)

  const [locations, setLocations] = useState([])
  const [isLoadingLocations, setIsLoadingLocations] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [backendError, setBackendError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { register } = useAuth()
  const navigate = useNavigate()

  // Fetch available locations for owner & farmer location selection
  useEffect(() => {
    let isMounted = true
    const loadLocations = async () => {
      setIsLoadingLocations(true)
      try {
        const res = await authService.getLocations({ limit: 150 })
        if (isMounted && res.success && Array.isArray(res.data)) {
          setLocations(res.data)
        }
      } catch {
        // Silently fallback if location fetch fails
      } finally {
        if (isMounted) setIsLoadingLocations(false)
      }
    }
    loadLocations()
    return () => {
      isMounted = false
    }
  }, [])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => {
      const next = {
        ...prev,
        [name]: type === 'checkbox' ? checked : value,
      }
      // If user picks a known service area from the dropdown, auto-fill structured fields
      if (name === 'location_id' && value) {
        const picked = locations.find((l) => String(l.id) === String(value))
        if (picked) {
          if (picked.state) next.state = picked.state
          if (picked.district) next.district = picked.district
          if (picked.mandal) next.mandal = picked.mandal
          if (picked.village) next.village = picked.village
          if (picked.pin_code) next.pin_code = String(picked.pin_code)
          if (picked.latitude != null && picked.longitude != null) {
            next.latitude = String(picked.latitude)
            next.longitude = String(picked.longitude)
          }
        }
      }
      return next
    })

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }))
    }
    if (backendError) {
      setBackendError('')
    }
  }

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type?.startsWith('image/')) {
      toast.error('Please upload an image file (JPG, PNG, or WEBP).')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Profile picture must be under 5 MB.')
      return
    }
    if (profilePhotoPreview) {
      URL.revokeObjectURL(profilePhotoPreview)
    }
    setProfilePhotoFile(file)
    setProfilePhotoPreview(URL.createObjectURL(file))
  }

  const clearProfilePhoto = () => {
    if (profilePhotoPreview) {
      URL.revokeObjectURL(profilePhotoPreview)
    }
    setProfilePhotoFile(null)
    setProfilePhotoPreview('')
  }

  // Password strength helper
  const getPasswordStrength = () => {
    const pwd = formData.password
    if (!pwd) return { score: 0, text: 'Not entered', color: 'bg-slate-200' }
    let score = 0
    if (pwd.length >= 8) score++
    if (/[A-Z]/.test(pwd)) score++
    if (/[a-z]/.test(pwd)) score++
    if (/\d/.test(pwd)) score++
    if (/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd)) score++

    if (score <= 2) return { score, text: 'Weak', color: 'bg-red-500' }
    if (score <= 4) return { score, text: 'Good', color: 'bg-amber-500' }
    return { score, text: 'Strong', color: 'bg-[#166534]' }
  }

  const validate = () => {
    const newErrors = {}
    const name = formData.full_name.trim()
    const email = formData.email.trim().toLowerCase()
    const phone = formData.phone.trim()

    if (!name) {
      newErrors.full_name = 'Please enter your full name.'
    } else if (name.length < 2 || name.length > 100) {
      newErrors.full_name = 'Full name must be between 2 and 100 characters.'
    }

    if (!email) {
      newErrors.email = 'Please enter your email address.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = 'Please enter a valid email address.'
    }

    if (!phone) {
      newErrors.phone = 'Please enter your 10-digit mobile number.'
    } else if (!/^[6-9]\d{9}$/.test(phone)) {
      newErrors.phone = 'Mobile number must be 10 digits starting with 6, 7, 8, or 9.'
    }

    const hasDropdownLocation = Boolean(formData.location_id)
    const cleanState = formData.state.trim()
    const cleanDistrict = formData.district.trim()
    const cleanMandal = formData.mandal.trim()
    const cleanVillage = formData.village.trim()
    const cleanPin = formData.pin_code.trim()
    const hasCompleteManualLocation = Boolean(
      cleanState && cleanDistrict && cleanMandal && cleanVillage && /^\d{6}$/.test(cleanPin)
    )

    if (formData.role === 'AREA_ADMIN') {
      if (!hasCompleteManualLocation) {
        newErrors.location_id =
          'Area Admin registration requires State, District, Mandal, Village/Town, and a valid 6-digit PIN code.'
      }
      const cleanOffice = formData.proposed_office_address.trim()
      if (!cleanOffice || cleanOffice.length < 5 || cleanOffice.length > 300) {
        newErrors.proposed_office_address =
          'Please enter a proposed office address (between 5 and 300 characters).'
      }
      const cleanReason = formData.application_reason.trim()
      if (!cleanReason || cleanReason.length < 10 || cleanReason.length > 2000) {
        newErrors.application_reason =
          'Please explain your reason for becoming an Area Admin (at least 10 characters).'
      }
    } else if (cleanPin && !/^\d{6}$/.test(cleanPin)) {
      newErrors.location_id = 'PIN code must be a valid 6-digit number.'
    } else if (!hasDropdownLocation && !hasCompleteManualLocation) {
      newErrors.location_id =
        'Location is mandatory for registration. Select a service area OR use Current Location / fill State, District, Mandal, Village, and 6-digit PIN code.'
    }

    if (!formData.password) {
      newErrors.password = 'Please create a password.'
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters long.'
    } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formData.password)) {
      newErrors.password =
        'Password must contain at least one uppercase letter, one lowercase letter, and one number.'
    }

    if (!formData.confirm_password) {
      newErrors.confirm_password = 'Please confirm your password.'
    } else if (formData.password !== formData.confirm_password) {
      newErrors.confirm_password = 'Passwords do not match.'
    }

    if (!formData.termsAccepted) {
      newErrors.termsAccepted = 'You must accept the platform terms and privacy guidelines.'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBackendError('')

    if (!validate() || isSubmitting) return

    setIsSubmitting(true)
    try {
      if (formData.role === 'AREA_ADMIN') {
        const res = await authService.applyAreaAdmin({
          full_name: formData.full_name,
          email: formData.email,
          phone: formData.phone,
          password: formData.password,
          role: 'AREA_ADMIN',
          location_id: formData.location_id ? Number(formData.location_id) : undefined,
          state: formData.state,
          district: formData.district,
          mandal: formData.mandal,
          village: formData.village,
          pin_code: formData.pin_code,
          latitude: formData.latitude || undefined,
          longitude: formData.longitude || undefined,
          location_source: formData.location_source || 'MANUAL',
          proposed_office_address: formData.proposed_office_address,
          application_reason: formData.application_reason,
          profile_image: profilePhotoFile || undefined,
        })
        toast.success('Area Admin application submitted successfully!')
        setSubmittedApplication(
          res?.data || {
            applicationId: null,
            status: 'PENDING_APPROVAL',
            proposedArea: `${formData.village}, ${formData.mandal}, ${formData.district} - ${formData.pin_code}`,
          }
        )
        return
      }

      await register({
        full_name: formData.full_name,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        role: formData.role,
        location_id: formData.location_id ? Number(formData.location_id) : undefined,
        address: formData.address,
        state: formData.state || undefined,
        district: formData.district || undefined,
        mandal: formData.mandal || undefined,
        village: formData.village || undefined,
        pin_code: formData.pin_code || undefined,
        latitude: formData.latitude || undefined,
        longitude: formData.longitude || undefined,
        location_source: formData.location_source || 'MANUAL',
      })

      toast.success('Registration successful! Please check your email for the 6-digit OTP.')

      // Redirect to OTP verification page with registered email
      navigate(`/verify-otp?email=${encodeURIComponent(formData.email.trim().toLowerCase())}&role=${formData.role}`)
    } catch (err) {
      setBackendError(err.message || 'Registration failed. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const pwdStrength = getPasswordStrength()

  if (submittedApplication) {
    return (
      <div className="space-y-6 text-left">
        <div className="p-6 rounded-2xl bg-[#f0fdf4] border border-green-200 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#166534] text-white flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b]">
              Application Submitted
            </h1>
            <p className="text-sm font-medium text-[#166534] leading-relaxed">
              Your Area Admin application has been submitted successfully. Your account will become active after Super Admin verification.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white border border-green-100 space-y-2 text-xs text-[#475569]">
            {submittedApplication.applicationId && (
              <p>
                <span className="font-bold text-[#1e293b]">Application ID:</span> #
                {submittedApplication.applicationId}
              </p>
            )}
            <p>
              <span className="font-bold text-[#1e293b]">Account Status:</span>{' '}
              <span className="inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                PENDING_APPROVAL
              </span>
            </p>
            <p>
              <span className="font-bold text-[#1e293b]">Proposed Jurisdiction:</span>{' '}
              {submittedApplication.proposedArea ||
                `${formData.village}, ${formData.mandal}, ${formData.district}`}
            </p>
            <p>
              <span className="font-bold text-[#1e293b]">Proposed Office:</span>{' '}
              {formData.proposed_office_address}
            </p>
          </div>
          <p className="text-xs text-[#64748b] leading-relaxed">
            You can log in with your email and password at any time to check your verification status. You will also receive an email notification once reviewed by the Super Admin.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              to="/login"
              className="flex-1 inline-flex items-center justify-center px-4 py-3 rounded-xl bg-[#166534] text-white text-sm font-bold hover:bg-[#14532d] min-h-[44px]"
            >
              Sign In to Check Status
            </Link>
            <Link
              to="/"
              className="flex-1 inline-flex items-center justify-center px-4 py-3 rounded-xl bg-white border border-slate-300 text-[#1e293b] text-sm font-bold hover:bg-slate-50 min-h-[44px]"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="space-y-1.5 text-left">
        <h1 className="text-2xl sm:text-3xl font-black text-[#1e293b] tracking-tight">
          Create Your Account
        </h1>
        <p className="text-xs sm:text-sm text-[#64748b]">
          Join AgriRent to rent farm equipment or earn from your machinery.
        </p>
      </div>

      {/* Account Type Role Selector */}
      <div className="space-y-1.5 text-left">
        <label className="block text-xs font-bold text-[#1e293b] uppercase tracking-wider">
          Account Type
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 bg-slate-100 rounded-2xl">
          <button
            type="button"
            onClick={() => setFormData((prev) => ({ ...prev, role: 'FARMER' }))}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all min-h-[44px] cursor-pointer ${
              formData.role === 'FARMER'
                ? 'bg-white text-[#166534] shadow-xs'
                : 'text-[#64748b] hover:text-[#1e293b]'
            }`}
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>Farmer Registration</span>
          </button>

          <button
            type="button"
            onClick={() => setFormData((prev) => ({ ...prev, role: 'OWNER' }))}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all min-h-[44px] cursor-pointer ${
              formData.role === 'OWNER'
                ? 'bg-[#166534] text-white shadow-xs'
                : 'text-[#64748b] hover:text-[#1e293b]'
            }`}
          >
            <Tractor className="w-4 h-4 shrink-0" />
            <span>Owner Registration</span>
          </button>

          <button
            type="button"
            onClick={() => setFormData((prev) => ({ ...prev, role: 'AREA_ADMIN' }))}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all min-h-[44px] cursor-pointer ${
              formData.role === 'AREA_ADMIN'
                ? 'bg-[#0f172a] text-white shadow-xs'
                : 'text-[#64748b] hover:text-[#1e293b]'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Area Admin Registration</span>
          </button>
        </div>
        <p className="text-[11px] text-[#64748b]">
          {formData.role === 'FARMER'
            ? 'Rent tractors and implements from verified local owners.'
            : formData.role === 'OWNER'
              ? 'List your agricultural machinery and earn seasonal income.'
              : 'Apply to serve local farmers & owners as a verified Area Admin (requires Super Admin approval).'}
        </p>
      </div>

      {/* Backend Error Banner */}
      {backendError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="font-medium leading-relaxed">{backendError}</p>
        </div>
      )}

      {/* Registration Form */}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Full Name */}
        <Input
          label="Full Name"
          name="full_name"
          value={formData.full_name}
          onChange={handleChange}
          placeholder="e.g. Ramesh Kumar"
          required
          autoComplete="name"
          error={errors.full_name}
        />

        {/* Email Address */}
        <Input
          label="Email Address"
          name="email"
          type="email"
          value={formData.email}
          onChange={handleChange}
          placeholder="e.g. ramesh@example.com"
          required
          autoComplete="email"
          icon={Mail}
          error={errors.email}
          helperText={
            formData.role === 'AREA_ADMIN'
              ? 'Application approval updates will be sent to this email address.'
              : 'Your 6-digit verification code will be sent to this email.'
          }
        />

        {/* Mobile Number */}
        <Input
          label="10-Digit Mobile Number"
          name="phone"
          type="tel"
          value={formData.phone}
          onChange={handleChange}
          placeholder="e.g. 9876543210"
          required
          autoComplete="tel"
          icon={Phone}
          error={errors.phone}
          helperText="Starting with 6, 7, 8, or 9 (Indian numbers)."
        />

        {/* Location Dropdown + Mandatory Location Methods */}
        <Select
          label="Service Area / Village Directory (or enter GPS / Manual details below) *"
          name="location_id"
          value={formData.location_id}
          onChange={handleChange}
          options={[
            { value: '', label: isLoadingLocations ? 'Loading locations...' : 'Select an existing area (or use GPS / Manual below)...' },
            ...locations.map((loc) => ({
              value: String(loc.id),
              label: `${loc.village || loc.mandal} - ${loc.mandal}, ${loc.district}${loc.panchayat ? ` (${loc.panchayat})` : ''}`,
            })),
          ]}
          error={errors.location_id}
          icon={MapPin}
        />

        {/* Address (for Farmers) */}
        {formData.role === 'FARMER' && (
          <Input
            label="Farm or Village Address (Optional)"
            name="address"
            value={formData.address}
            onChange={handleChange}
            placeholder="e.g. Near Panchayat Office, Basinikonda"
          />
        )}

        {/* Area Admin Additional Application Details */}
        {formData.role === 'AREA_ADMIN' && (
          <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-200 space-y-4 text-left">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-[#166534] uppercase tracking-wider">
                  Area Admin Application Details
                </p>
                <p className="text-[11px] text-[#475569] mt-0.5">
                  Your account stays in PENDING_APPROVAL until a Super Admin verifies your jurisdiction and activates it.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="proposed_office_address"
                className="block text-xs font-semibold text-[#1e293b] mb-1.5"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#166534]" />
                  Proposed Office Address <span className="text-red-500">*</span>
                </span>
              </label>
              <input
                id="proposed_office_address"
                name="proposed_office_address"
                type="text"
                value={formData.proposed_office_address}
                onChange={handleChange}
                placeholder="e.g. AgriRent Help Desk, Near Rythu Bharosa Kendra, Main Road"
                className={`block w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2 text-sm text-[#1e293b] placeholder:text-[#94a3b8] ${
                  errors.proposed_office_address ? 'border-red-500' : 'border-slate-300'
                }`}
              />
              {errors.proposed_office_address && (
                <p className="mt-1 text-xs text-red-600 font-medium">
                  {errors.proposed_office_address}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="application_reason"
                className="block text-xs font-semibold text-[#1e293b] mb-1.5"
              >
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#166534]" />
                  Reason for Becoming an Area Admin <span className="text-red-500">*</span>
                </span>
              </label>
              <textarea
                id="application_reason"
                name="application_reason"
                rows={3}
                value={formData.application_reason}
                onChange={handleChange}
                placeholder="Describe your local agricultural support experience and how you plan to assist farmers and equipment owners..."
                className={`block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#1e293b] placeholder:text-[#94a3b8] ${
                  errors.application_reason ? 'border-red-500' : 'border-slate-300'
                }`}
              />
              {errors.application_reason && (
                <p className="mt-1 text-xs text-red-600 font-medium">
                  {errors.application_reason}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1e293b] mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#166534]" />
                  Profile Picture (Optional)
                </span>
              </label>
              <div className="flex flex-wrap items-center gap-3">
                {profilePhotoPreview ? (
                  <div className="relative w-14 h-14 rounded-2xl overflow-hidden border border-slate-300 bg-white">
                    <img
                      src={profilePhotoPreview}
                      alt="Applicant Preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={clearProfilePhoto}
                      aria-label="Remove profile photo"
                      className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-red-600 text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : null}
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:border-[#166534] text-xs font-bold text-[#1e293b] cursor-pointer min-h-[40px]">
                  <Camera className="w-4 h-4 text-[#166534]" />
                  <span>{profilePhotoFile ? 'Change Photo' : 'Upload Profile Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
                {profilePhotoFile && (
                  <span className="text-[11px] text-[#475569] truncate max-w-[200px]">
                    {profilePhotoFile.name}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Mandatory GPS Capture OR Manual Address Entry */}
        <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-slate-200 space-y-3 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#1e293b]">
                GPS or Manual Location Details <span className="text-red-500">*</span>
              </p>
              <p className="text-[11px] text-[#64748b]">
                Use GPS or fill State, District, Mandal, Village and 6-digit PIN code if your village is not listed above.
              </p>
            </div>
            <button
              type="button"
              disabled={isDetectingGps}
              onClick={() => {
                if (!navigator.geolocation) {
                  toast.error('Geolocation is not supported by your browser. Enter details manually.')
                  return
                }
                setIsDetectingGps(true)
                navigator.geolocation.getCurrentPosition(
                  async (pos) => {
                    const lat = pos.coords.latitude.toFixed(6)
                    const lng = pos.coords.longitude.toFixed(6)
                    let detected = {
                      latitude: lat,
                      longitude: lng,
                      location_source: 'GPS',
                    }
                    try {
                      const rev = await locationService.reverseGeocode(lat, lng)
                      const d = rev?.data || {}
                      if (d.state) detected.state = d.state
                      if (d.district) detected.district = d.district
                      if (d.mandal) detected.mandal = d.mandal
                      if (d.village) detected.village = d.village
                      if (d.pin_code) detected.pin_code = d.pin_code
                    } catch {
                      // Coordinates preserved even if reverse geocoding unavailable
                    }
                    setFormData((prev) => ({
                      ...prev,
                      ...detected,
                    }))
                    setIsDetectingGps(false)
                    toast.success('GPS location detected! Please confirm details below.')
                  },
                  () => {
                    setIsDetectingGps(false)
                    setFormData((prev) => ({ ...prev, location_source: 'MANUAL' }))
                    toast.error('Could not access GPS. You can enter your location manually below.')
                  },
                  { enableHighAccuracy: true, timeout: 8000 }
                )
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#f0fdf4] border border-slate-300 hover:border-[#166534] text-xs font-bold text-[#166534] min-h-[38px] cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{isDetectingGps ? 'Detecting...' : 'Use My Current Location'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <input
              type="text"
              name="state"
              value={formData.state}
              onChange={handleChange}
              placeholder="State (e.g. Andhra Pradesh)"
              className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
            />
            <input
              type="text"
              name="district"
              value={formData.district}
              onChange={handleChange}
              placeholder="District (e.g. Tirupati)"
              className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
            />
            <input
              type="text"
              name="mandal"
              value={formData.mandal}
              onChange={handleChange}
              placeholder="Mandal"
              className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
            />
            <input
              type="text"
              name="village"
              value={formData.village}
              onChange={handleChange}
              placeholder="Village / Town"
              className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
            />
            <input
              type="text"
              name="pin_code"
              maxLength={6}
              value={formData.pin_code}
              onChange={handleChange}
              placeholder="6-digit PIN Code"
              className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
            />
            <div className="text-[11px] flex items-center justify-center rounded-xl bg-white border border-slate-200 px-2 font-bold text-[#166534]">
              Mode: {formData.location_source}
            </div>
          </div>

          {formData.latitude && formData.longitude && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-900">
              <span>
                GPS Saved: {formData.latitude}, {formData.longitude}
              </span>
              <button
                type="button"
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    latitude: '',
                    longitude: '',
                    location_source: 'MANUAL',
                  }))
                }
                className="text-red-700 hover:underline font-bold cursor-pointer"
              >
                Clear GPS
              </button>
            </div>
          )}
        </div>

        {/* Password */}
        <div className="text-left w-full">
          <label
            htmlFor="password"
            className="block text-xs sm:text-sm font-semibold text-[#1e293b] mb-1.5"
          >
            Create Password <span className="text-red-500">*</span>
          </label>
          <div className="relative rounded-xl w-full">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b]">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            </div>

            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={handleChange}
              placeholder="At least 8 chars (Uppercase, lowercase, number)"
              required
              autoComplete="new-password"
              className={`block w-full min-h-[44px] rounded-xl border bg-white pl-10 pr-11 py-2.5 text-base sm:text-sm text-[#1e293b] placeholder:text-[#94a3b8] transition-all focus:outline-none focus:ring-2 focus:ring-offset-1 ${
                errors.password
                  ? 'border-red-500 focus:border-red-500 focus:ring-red-200'
                  : 'border-[#e2e8f0] hover:border-slate-300 focus:border-[#166534] focus:ring-green-100'
              }`}
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#64748b] hover:text-[#1e293b] cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Password Strength Meter */}
          {formData.password && (
            <div className="mt-2 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#64748b]">
                <span>Password strength:</span>
                <span className="font-bold">{pwdStrength.text}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${pwdStrength.color}`}
                  style={{ width: `${(pwdStrength.score / 5) * 100}%` }}
                />
              </div>
            </div>
          )}

          {errors.password && (
            <p className="mt-1.5 text-xs text-red-600 font-medium">{errors.password}</p>
          )}
        </div>

        {/* Confirm Password */}
        <div className="text-left w-full">
          <label
            htmlFor="confirm_password"
            className="block text-xs sm:text-sm font-semibold text-[#1e293b] mb-1.5"
          >
            Confirm Password <span className="text-red-500">*</span>
          </label>
          <div className="relative rounded-xl w-full">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b]">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            </div>

            <input
              id="confirm_password"
              name="confirm_password"
              type={showConfirmPassword ? 'text' : 'password'}
              value={formData.confirm_password}
              onChange={handleChange}
              placeholder="Re-enter your password"
              required
              autoComplete="new-password"
              className={`block w-full min-h-[44px] rounded-xl border bg-white pl-10 pr-11 py-2.5 text-base sm:text-sm text-[#1e293b] placeholder:text-[#94a3b8] transition-all focus:outline-none focus:ring-2 focus:ring-offset-1 ${
                errors.confirm_password
                  ? 'border-red-500 focus:border-red-500 focus:ring-red-200'
                  : 'border-[#e2e8f0] hover:border-slate-300 focus:border-[#166534] focus:ring-green-100'
              }`}
            />

            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#64748b] hover:text-[#1e293b] cursor-pointer"
              aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
            >
              {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {errors.confirm_password && (
            <p className="mt-1.5 text-xs text-red-600 font-medium">
              {errors.confirm_password}
            </p>
          )}
        </div>

        {/* Terms and Conditions Checkbox */}
        <div className="text-left pt-1">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              name="termsAccepted"
              checked={formData.termsAccepted}
              onChange={handleChange}
              className="mt-0.5 w-4 h-4 rounded-md border-slate-300 text-[#166534] focus:ring-[#166534] cursor-pointer"
            />
            <span className="text-xs text-[#64748b] leading-relaxed">
              I agree to the AgriRent platform terms, 20% advance booking guidelines, and two-stage inspection policy.
            </span>
          </label>
          {errors.termsAccepted && (
            <p className="mt-1.5 text-xs text-red-600 font-medium">
              {errors.termsAccepted}
            </p>
          )}
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          disabled={isSubmitting}
          className="w-full text-sm sm:text-base font-bold shadow-xs min-h-[48px]"
          icon={formData.role === 'AREA_ADMIN' ? ShieldCheck : Sparkles}
        >
          {formData.role === 'AREA_ADMIN'
            ? 'Submit Area Admin Application'
            : `Create ${formData.role === 'OWNER' ? 'Owner' : 'Farmer'} Account`}
        </Button>
      </form>

      {/* Switch to Login */}
      <div className="text-center pt-2 border-t border-slate-100 text-xs sm:text-sm text-[#64748b]">
        <span>Already have an account? </span>
        <Link to="/login" className="font-bold text-[#166534] hover:underline">
          Sign In here
        </Link>
      </div>

      {/* Trust Notice */}
      <div className="p-3 bg-[#f0fdf4] rounded-2xl border border-green-200/60 flex items-center justify-center gap-2 text-xs text-[#166534]">
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#22c55e]" />
        <span>Free account registration with zero hidden platform charges</span>
      </div>
    </div>
  )
}

export default Register
