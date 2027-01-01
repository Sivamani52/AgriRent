import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Lock,
  UserCheck,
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_REGEX = /^[6-9]\d{9}$/

function normalizeResetIdentifier(raw) {
  const trimmed = String(raw || '').trim()
  if (EMAIL_REGEX.test(trimmed)) {
    return { valid: true, isEmail: true, value: trimmed.toLowerCase() }
  }
  const digits = trimmed.replace(/\D/g, '')
  const tenDigit = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
  if (PHONE_REGEX.test(tenDigit)) {
    return { valid: true, isEmail: false, value: tenDigit }
  }
  return { valid: false, isEmail: false, value: trimmed }
}

function ResetPassword() {
  const [searchParams] = useSearchParams()
  const initialIdentifier = searchParams.get('identifier') || searchParams.get('email') || ''

  // Step 1: Verify OTP (Stage 3) -> produces resetToken
  // Step 2: Set new password with resetToken (Stage 4)
  // Step 3: Password Reset Successful (Stage 5)
  const [step, setStep] = useState(1) // 1: Verify OTP, 2: New Password, 3: Success
  const [identifier, setIdentifier] = useState(initialIdentifier)
  const [otp, setOtp] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [errors, setErrors] = useState({})
  const [backendError, setBackendError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [isResending, setIsResending] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (resendCooldown <= 0) return undefined
    const timer = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  const handleResendResetOTP = async () => {
    const parsed = normalizeResetIdentifier(identifier)
    if (!parsed.valid || resendCooldown > 0 || isResending) {
      if (!parsed.valid) {
        toast.error('Please enter your registered email address or 10-digit mobile number first.')
      }
      return
    }
    try {
      setIsResending(true)
      const res = await authService.requestPasswordReset({
        identifier: parsed.value,
        ...(parsed.isEmail ? { email: parsed.value } : { phone: parsed.value }),
      })
      toast.success(res.message || 'Reset code re-sent to your account email.')
      setResendCooldown(60)
    } catch (err) {
      toast.error(err.message || 'Please wait before requesting another code.')
    } finally {
      setIsResending(false)
    }
  }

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

    const parsed = normalizeResetIdentifier(identifier)
    if (!identifier.trim()) {
      newErrors.identifier = 'Please enter your registered email address or 10-digit mobile number.'
    } else if (!parsed.valid) {
      newErrors.identifier = 'Enter a valid email address or 10-digit mobile number.'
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
        identifier: parsed.value,
        ...(parsed.isEmail ? { email: parsed.value } : { phone: parsed.value }),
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

      const okMsg =
        res.message ||
        'Your password has been reset successfully. You can now log in with your new password.'
      setSuccessMessage(okMsg)
      setStep(3)
      toast.success(okMsg)
    } catch (err) {
      setBackendError(err.message || 'Failed to reset password. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const pwdStrength = getPasswordStrength()
  const activeVisualStep = step === 1 ? 3 : step === 2 ? 4 : 5
  const progressSteps = [
    { num: 1, label: 'Account' },
    { num: 2, label: 'Get OTP' },
    { num: 3, label: 'Verify' },
    { num: 4, label: 'Password' },
    { num: 5, label: 'Done' },
  ]

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="space-y-1.5 text-left">
        <h1 className="text-2xl sm:text-3xl font-black text-[#1e293b] tracking-tight">
          {step === 3 ? 'Password Reset Successful' : 'Reset Password'}
        </h1>
        <p className="text-xs sm:text-sm text-[#64748b]">
          {step === 1
            ? 'Enter your registered email or mobile number and the 6-digit reset code sent to your account.'
            : step === 2
              ? 'Create a new strong password for your AgriRent account.'
              : 'Your account password has been updated securely.'}
        </p>
      </div>

      {/* 5-Step Progress Indicator */}
      <div className="grid grid-cols-5 gap-1.5 text-[11px] font-bold text-center" aria-label="Password reset progress">
        {progressSteps.map((s) => (
          <div
            key={s.num}
            className={`py-2 px-1 rounded-xl border transition-colors ${
              s.num === activeVisualStep
                ? 'bg-[#f0fdf4] border-green-400 text-[#166534]'
                : s.num < activeVisualStep
                  ? 'bg-[#166534] border-[#166534] text-white'
                  : 'bg-white border-slate-200 text-[#64748b]'
            }`}
          >
            <div className="leading-none mb-0.5">{s.num < activeVisualStep ? '✓' : s.num}</div>
            <div className="truncate">{s.label}</div>
          </div>
        ))}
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
            label="Registered Email or Mobile Number"
            type="text"
            name="identifier"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value)
              if (errors.identifier) setErrors((prev) => ({ ...prev, identifier: null }))
            }}
            placeholder="farmer@example.com or 9876543210"
            required
            autoComplete="username"
            icon={UserCheck}
            error={errors.identifier}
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
            helperText="Check your registered Gmail inbox for the 6-digit reset code."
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

          <div className="flex items-center justify-between pt-2 text-xs">
            <button
              type="button"
              disabled={resendCooldown > 0 || isResending}
              onClick={handleResendResetOTP}
              className="font-bold text-[#166534] hover:underline disabled:text-slate-400 cursor-pointer"
            >
              {resendCooldown > 0
                ? `Resend Code in ${resendCooldown}s`
                : isResending
                  ? 'Sending...'
                  : 'Resend 6-Digit Code'}
            </button>
            <Link
              to="/forgot-password"
              className="font-bold text-[#64748b] hover:text-[#166534]"
            >
              Change Email / Mobile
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

            {/* Strength Meter & Checklist */}
            {newPassword && (
              <div className="mt-2 space-y-1.5">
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
                <div className="grid grid-cols-2 gap-1 pt-0.5 text-[11px] text-[#64748b]">
                  <span className={newPassword.length >= 8 ? 'text-[#166534] font-semibold' : ''}>
                    • 8+ characters
                  </span>
                  <span className={/[A-Z]/.test(newPassword) ? 'text-[#166534] font-semibold' : ''}>
                    • Uppercase (A-Z)
                  </span>
                  <span className={/[a-z]/.test(newPassword) ? 'text-[#166534] font-semibold' : ''}>
                    • Lowercase (a-z)
                  </span>
                  <span className={/\d/.test(newPassword) && /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword) ? 'text-[#166534] font-semibold' : ''}>
                    • Number & symbol
                  </span>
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

      {/* Step 3 (Stage 5): Password Reset Successful */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-[#f0fdf4] border border-green-300 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-full bg-[#166534] text-white flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-sm sm:text-base font-bold text-[#166534]">
              {successMessage ||
                'Your password has been reset successfully. You can now log in with your new password.'}
            </p>
            <p className="text-xs text-green-800">
              Previous active sessions have been signed out automatically for account security.
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={() => navigate('/login', { replace: true })}
            className="w-full text-sm sm:text-base font-bold shadow-xs min-h-[48px]"
            icon={ArrowRight}
            iconPosition="right"
          >
            Continue to Sign In
          </Button>
        </div>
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
