import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Lock,
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import authService from '../../services/authService'
import Button from '../../components/common/Button'
import Input from '../../components/common/Input'

function ResetPassword() {
  const [searchParams] = useSearchParams()
  const initialEmail = searchParams.get('email') || ''

  // Step 1: OTP verification -> produces resetToken
  // Step 2: Set new password with resetToken
  const [step, setStep] = useState(1) // 1: Verify OTP, 2: New Password
  const [email, setEmail] = useState(initialEmail)
  const [otp, setOtp] = useState('')
  const [resetToken, setResetToken] = useState('')

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [errors, setErrors] = useState({})
  const [backendError, setBackendError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const navigate = useNavigate()

  // Strong password checker (backend requirement: uppercase, lowercase, number, special character)
  const getPasswordStrength = () => {
    if (!newPassword) return { score: 0, text: 'Not entered', color: 'bg-slate-200' }
    let score = 0
    if (newPassword.length >= 8) score++
    if (/[A-Z]/.test(newPassword)) score++
    if (/[a-z]/.test(newPassword)) score++
    if (/\d/.test(newPassword)) score++
    if (/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword)) score++

    if (score <= 3) return { score, text: 'Weak', color: 'bg-red-500' }
    if (score === 4) return { score, text: 'Good', color: 'bg-amber-500' }
    return { score, text: 'Strong', color: 'bg-[#166534]' }
  }

  // Handle Step 1: Verify OTP
  const handleVerifyOTP = async (e) => {
    e.preventDefault()
    setBackendError('')
    const newErrors = {}

    if (!email.trim()) {
      newErrors.email = 'Please enter your registered email address.'
    }
    const cleanOtp = otp.trim()
    if (!cleanOtp) {
      newErrors.otp = 'Please enter the 6-digit reset code.'
    } else if (cleanOtp.length !== 6) {
      newErrors.otp = 'The reset code must be 6 digits.'
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    setIsSubmitting(true)
    try {
      const res = await authService.verifyPasswordResetOTP({
        email: email.trim().toLowerCase(),
        otp: cleanOtp,
      })

      if (res.success && res.data?.resetToken) {
        setResetToken(res.data.resetToken)
        setStep(2)
        toast.success('Code verified! You can now create a new password.')
      } else {
        throw new Error(res.message || 'Failed to verify code')
      }
    } catch (err) {
      setBackendError(err.message || 'Invalid or expired code. Please request a new code.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Handle Step 2: Set New Password
  const handleResetPassword = async (e) => {
    e.preventDefault()
    setBackendError('')
    const newErrors = {}

    if (!newPassword) {
      newErrors.newPassword = 'Please enter a new password.'
    } else if (newPassword.length < 8) {
      newErrors.newPassword = 'Password must be at least 8 characters long.'
    } else if (
      !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?])/.test(
        newPassword
      )
    ) {
      newErrors.newPassword =
        'Password must contain uppercase, lowercase, a number, and a special character (!@#$%^&*).'
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your new password.'
    } else if (newPassword !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match.'
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    setIsSubmitting(true)
    try {
      const res = await authService.resetPassword({
        reset_token: resetToken,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })

      toast.success(res.message || 'Password reset successfully! Please sign in.')
      navigate('/login', { replace: true })
    } catch (err) {
      setBackendError(err.message || 'Failed to reset password. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const pwdStrength = getPasswordStrength()

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="space-y-1.5 text-left">
        <h1 className="text-2xl sm:text-3xl font-black text-[#1e293b] tracking-tight">
          Reset Password
        </h1>
        <p className="text-xs sm:text-sm text-[#64748b]">
          {step === 1
            ? 'Enter your registered email and the 6-digit code received in your inbox.'
            : 'Create a new strong password for your AgriRent account.'}
        </p>
      </div>

      {/* Step Progress Indicators */}
      <div className="grid grid-cols-2 gap-2 text-xs font-bold text-center">
        <div
          className={`py-2 px-3 rounded-xl border ${
            step === 1
              ? 'bg-[#f0fdf4] border-green-300 text-[#166534]'
              : 'bg-white border-slate-200 text-[#64748b]'
          }`}
        >
          1. Verify Code
        </div>
        <div
          className={`py-2 px-3 rounded-xl border ${
            step === 2
              ? 'bg-[#f0fdf4] border-green-300 text-[#166534]'
              : 'bg-white border-slate-200 text-[#64748b]'
          }`}
        >
          2. New Password
        </div>
      </div>

      {/* Backend Error Banner */}
      {backendError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="font-medium leading-relaxed">{backendError}</p>
        </div>
      )}

      {/* Step 1: Verify Reset Code */}
      {step === 1 && (
        <form onSubmit={handleVerifyOTP} className="space-y-4" noValidate>
          <Input
            label="Registered Email Address"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (errors.email) setErrors((prev) => ({ ...prev, email: null }))
            }}
            placeholder="e.g. farmer@example.com"
            required
            icon={Mail}
            error={errors.email}
          />

          <Input
            label="6-Digit Reset Code"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            value={otp}
            onChange={(e) => {
              setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
              if (errors.otp) setErrors((prev) => ({ ...prev, otp: null }))
            }}
            placeholder="Enter 6-digit code"
            required
            icon={KeyRound}
            error={errors.otp}
            helperText="Check your email for the password reset code."
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSubmitting}
            disabled={isSubmitting}
            className="w-full text-sm sm:text-base font-bold shadow-xs min-h-[48px]"
            icon={ArrowRight}
            iconPosition="right"
          >
            Verify Code & Continue
          </Button>

          <div className="text-center pt-2">
            <Link
              to="/forgot-password"
              className="text-xs font-bold text-[#166534] hover:underline"
            >
              Need a new code? Request again
            </Link>
          </div>
        </form>
      )}

      {/* Step 2: Set New Password */}
      {step === 2 && (
        <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
          {/* New Password */}
          <div className="text-left w-full">
            <label
              htmlFor="newPassword"
              className="block text-xs sm:text-sm font-semibold text-[#1e293b] mb-1.5"
            >
              New Password <span className="text-red-500">*</span>
            </label>
            <div className="relative rounded-xl w-full">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b]">
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              </div>

              <input
                id="newPassword"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value)
                  if (errors.newPassword) setErrors((prev) => ({ ...prev, newPassword: null }))
                }}
                placeholder="At least 8 chars with uppercase, lowercase, number & symbol"
                required
                className={`block w-full min-h-[44px] rounded-xl border bg-white pl-10 pr-11 py-2.5 text-base sm:text-sm text-[#1e293b] placeholder:text-[#94a3b8] transition-all focus:outline-none focus:ring-2 focus:ring-offset-1 ${
                  errors.newPassword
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

            {/* Strength Meter */}
            {newPassword && (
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

            {errors.newPassword && (
              <p className="mt-1.5 text-xs text-red-600 font-medium">
                {errors.newPassword}
              </p>
            )}
          </div>

          {/* Confirm New Password */}
          <div className="text-left w-full">
            <label
              htmlFor="confirmPassword"
              className="block text-xs sm:text-sm font-semibold text-[#1e293b] mb-1.5"
            >
              Confirm New Password <span className="text-red-500">*</span>
            </label>
            <div className="relative rounded-xl w-full">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b]">
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              </div>

              <input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value)
                  if (errors.confirmPassword) {
                    setErrors((prev) => ({ ...prev, confirmPassword: null }))
                  }
                }}
                placeholder="Re-enter your new password"
                required
                className={`block w-full min-h-[44px] rounded-xl border bg-white pl-10 pr-11 py-2.5 text-base sm:text-sm text-[#1e293b] placeholder:text-[#94a3b8] transition-all focus:outline-none focus:ring-2 focus:ring-offset-1 ${
                  errors.confirmPassword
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
                {showConfirmPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>

            {errors.confirmPassword && (
              <p className="mt-1.5 text-xs text-red-600 font-medium">
                {errors.confirmPassword}
              </p>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSubmitting}
            disabled={isSubmitting}
            className="w-full text-sm sm:text-base font-bold shadow-xs min-h-[48px]"
            icon={ShieldCheck}
          >
            Update Password
          </Button>
        </form>
      )}

      {/* Return to Sign In */}
      <div className="text-center pt-2 border-t border-slate-100">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1e293b] hover:text-[#166534]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Sign In</span>
        </Link>
      </div>

      {/* Trust Notice */}
      <div className="p-3 bg-[#f0fdf4] rounded-2xl border border-green-200/60 flex items-center justify-center gap-2 text-xs text-[#166534]">
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#22c55e]" />
        <span>Password reset invalidates existing sessions for security</span>
      </div>
    </div>
  )
}

export default ResetPassword
