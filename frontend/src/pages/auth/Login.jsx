import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { LogIn, Mail, Lock, Eye, EyeOff, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react'
import { toast } from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import Button from '../../components/common/Button'
import Input from '../../components/common/Input'

function Login() {
  const [formData, setFormData] = useState({
    identifier: '',
    password: '',
    rememberMe: true,
  })
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [backendError, setBackendError] = useState('')
  const [isPendingVerification, setIsPendingVerification] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { login, getRoleDashboardPath } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Determine redirection target (fallback to role-specific dashboard)
  const from = location.state?.from?.pathname

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }))
    }
    if (backendError) {
      setBackendError('')
      setIsPendingVerification(false)
    }
  }

  const validate = () => {
    const newErrors = {}
    const identifier = formData.identifier.trim()

    if (!identifier) {
      newErrors.identifier = 'Please enter your registered email address or mobile number.'
    }

    if (!formData.password) {
      newErrors.password = 'Please enter your password.'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBackendError('')
    setIsPendingVerification(false)

    if (!validate() || isSubmitting) return

    setIsSubmitting(true)
    try {
      const res = await login({
        email: formData.identifier.trim(),
        identifier: formData.identifier.trim(),
        password: formData.password,
        rememberMe: formData.rememberMe,
      })

      const user = res.data?.user
      if (user?.role === 'AREA_ADMIN' && user?.status === 'PENDING_APPROVAL') {
        toast('Your Area Admin application is awaiting Super Admin approval.')
      } else if (user?.role === 'AREA_ADMIN' && user?.status === 'REJECTED') {
        toast.error('Your Area Admin application was not approved. View details below.')
      } else {
        toast.success(`Welcome back, ${user?.fullName || 'Farmer'}!`)
      }

      // Redirect to target or role-based dashboard (or application status page for applicants)
      const isApplicant =
        user?.role === 'AREA_ADMIN' &&
        ['PENDING_APPROVAL', 'REJECTED'].includes(user?.status)
      const targetDashboard = isApplicant
        ? '/area-admin/application-status'
        : from || getRoleDashboardPath(user?.role, user?.status)
      navigate(targetDashboard, { replace: true })
    } catch (err) {
      const msg = err.message || 'Login failed. Please check your credentials.'
      setBackendError(msg)

      // Check if account is unverified PENDING
      if (
        msg.toLowerCase().includes('pending email otp') ||
        msg.toLowerCase().includes('pending')
      ) {
        setIsPendingVerification(true)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="space-y-1.5 text-left">
        <h1 className="text-2xl sm:text-3xl font-black text-[#1e293b] tracking-tight">
          Welcome Back
        </h1>
        <p className="text-xs sm:text-sm text-[#64748b]">
          Sign in to your AgriRent account to manage bookings and equipment.
        </p>
      </div>

      {/* Backend Error Banner */}
      {backendError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 space-y-2">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <p className="font-medium leading-relaxed">{backendError}</p>
          </div>

          {/* Quick link if pending OTP verification */}
          {isPendingVerification && (
            <div className="pt-2 pl-7">
              <Link
                to={`/verify-otp?email=${encodeURIComponent(formData.identifier.trim())}`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#166534] hover:underline"
              >
                <span>Verify Your OTP Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Email or Phone Input */}
        <Input
          label="Email Address or Mobile Number"
          name="identifier"
          type="text"
          value={formData.identifier}
          onChange={handleChange}
          placeholder="e.g. farmer@example.com or 9876543210"
          required
          autoComplete="username"
          icon={Mail}
          error={errors.identifier}
        />

        {/* Password Input with Visibility Toggle */}
        <div className="text-left w-full">
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="password"
              className="block text-xs sm:text-sm font-semibold text-[#1e293b]"
            >
              Password <span className="text-red-500">*</span>
            </label>
          </div>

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
              placeholder="Enter your password"
              required
              autoComplete="current-password"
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
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          {errors.password && (
            <p className="mt-1.5 text-xs text-red-600 font-medium">
              {errors.password}
            </p>
          )}
        </div>

        {/* Remember Me & Forgot Password below Password Field */}
        <div className="flex items-center justify-between gap-2 text-left">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              name="rememberMe"
              checked={formData.rememberMe}
              onChange={handleChange}
              className="w-4 h-4 rounded-md border-slate-300 text-[#166534] focus:ring-[#166534] cursor-pointer"
            />
            <span className="text-xs sm:text-sm text-[#64748b]">
              Remember this device
            </span>
          </label>
          <Link
            to="/forgot-password"
            className="text-xs sm:text-sm font-bold text-[#166534] hover:underline"
          >
            Forgot Password?
          </Link>
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          disabled={isSubmitting}
          className="w-full text-sm sm:text-base font-bold shadow-xs min-h-[48px]"
          icon={LogIn}
        >
          Sign In
        </Button>
      </form>

      {/* Switch to Registration */}
      <div className="text-center pt-2 border-t border-slate-100 text-xs sm:text-sm text-[#64748b]">
        <span>New to AgriRent? </span>
        <Link
          to="/register"
          className="font-bold text-[#166534] hover:underline"
        >
          Create a free account
        </Link>
      </div>

      {/* Trust Notice */}
      <div className="p-3 bg-[#f0fdf4] rounded-2xl border border-green-200/60 flex items-center justify-center gap-2 text-xs text-[#166534]">
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#22c55e]" />
        <span>Secure authentication protected by encrypted tokens</span>
      </div>
    </div>
  )
}

export default Login
