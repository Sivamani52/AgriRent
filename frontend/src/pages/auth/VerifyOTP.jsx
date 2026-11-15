import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Mail, CheckCircle2, AlertCircle, RefreshCw, ArrowRight } from 'lucide-react'
import { toast } from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import authService from '../../services/authService'
import Button from '../../components/common/Button'

function VerifyOTP() {
  const [searchParams] = useSearchParams()
  const initialEmail = searchParams.get('email') || ''

  const [email, setEmail] = useState(initialEmail)
  const [isEditingEmail, setIsEditingEmail] = useState(!initialEmail)
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [resendCooldown, setResendCooldown] = useState(60)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [backendError, setBackendError] = useState('')

  const inputRefs = useRef([])
  const { verifyOTP, getRoleDashboardPath } = useAuth()
  const navigate = useNavigate()

  // 60-second countdown for Resend OTP (reflecting backend's 60-second rate limiter)
  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setInterval(() => {
      setResendCooldown((prev) => prev - 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [resendCooldown])

  // Focus first input box on load
  useEffect(() => {
    if (inputRefs.current[0] && !isEditingEmail) {
      inputRefs.current[0].focus()
    }
  }, [isEditingEmail])

  // Handle single digit input
  const handleDigitChange = (index, value) => {
    // Keep only the last character if multiple typed, and allow only digits
    const cleanDigit = value.replace(/\D/g, '').slice(-1)
    const newOtp = [...otp]
    newOtp[index] = cleanDigit
    setOtp(newOtp)
    setBackendError('')

    // Move to next input box automatically if digit entered
    if (cleanDigit && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  // Handle backspace navigation
  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  // Handle full 6-digit paste
  const handlePaste = (e) => {
    e.preventDefault()
    const pastedData = e.clipboardData.getData('text').trim()
    const digitsOnly = pastedData.replace(/\D/g, '').slice(0, 6)

    if (digitsOnly.length > 0) {
      const newOtp = [...otp]
      for (let i = 0; i < 6; i++) {
        newOtp[i] = digitsOnly[i] || ''
      }
      setOtp(newOtp)
      setBackendError('')

      // Focus appropriate box after paste
      const nextIndex = Math.min(digitsOnly.length, 5)
      inputRefs.current[nextIndex]?.focus()
    }
  }

  const handleVerify = async (e) => {
    e.preventDefault()
    setBackendError('')

    const fullOtp = otp.join('')
    if (fullOtp.length !== 6) {
      setBackendError('Please enter all 6 digits of the verification code.')
      return
    }

    if (!email.trim()) {
      setBackendError('Please provide your registered email address.')
      setIsEditingEmail(true)
      return
    }

    setIsSubmitting(true)
    try {
      const res = await verifyOTP({
        email: email.trim().toLowerCase(),
        otp: fullOtp,
      })

      toast.success('Account successfully verified and activated!')

      // If token and user were returned, redirect directly to user's role dashboard
      if (res.data?.user?.role) {
        const dest = getRoleDashboardPath(res.data.user.role)
        navigate(dest, { replace: true })
      } else {
        navigate('/login', { replace: true })
      }
    } catch (err) {
      setBackendError(err.message || 'Verification failed. Please check the code.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResendOTP = async () => {
    if (resendCooldown > 0 || isResending) return
    if (!email.trim()) {
      setBackendError('Please enter your email to resend OTP.')
      setIsEditingEmail(true)
      return
    }

    setIsResending(true)
    setBackendError('')
    try {
      await authService.sendOTP({ email: email.trim().toLowerCase() })
      toast.success(`New 6-digit code sent to ${email.trim()}`)
      setResendCooldown(60)
      setOtp(['', '', '', '', '', ''])
      inputRefs.current[0]?.focus()
    } catch (err) {
      setBackendError(err.message || 'Failed to resend code. Please try again.')
    } finally {
      setIsResending(false)
    }
  }

  const isOtpComplete = otp.every((d) => d.length === 1)

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="space-y-1.5 text-left">
        <h1 className="text-2xl sm:text-3xl font-black text-[#1e293b] tracking-tight">
          Verify Your Email
        </h1>
        <p className="text-xs sm:text-sm text-[#64748b]">
          We have sent a 6-digit confirmation code via Brevo to:
        </p>

        {/* Email display / edit */}
        <div className="pt-1 flex items-center justify-between p-3 rounded-2xl bg-white border border-[#e2e8f0]">
          <div className="flex items-center gap-2 min-w-0">
            <Mail className="w-4 h-4 text-[#166534] shrink-0" />
            {isEditingEmail ? (
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your registered email"
                className="text-xs sm:text-sm font-semibold text-[#1e293b] bg-transparent focus:outline-none w-full"
              />
            ) : (
              <span className="text-xs sm:text-sm font-bold text-[#1e293b] truncate">
                {email || 'No email specified'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsEditingEmail(!isEditingEmail)}
            className="text-xs font-bold text-[#166534] hover:underline shrink-0 ml-2 cursor-pointer"
          >
            {isEditingEmail ? 'Done' : 'Change'}
          </button>
        </div>
      </div>

      {/* Backend Error Banner */}
      {backendError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="font-medium leading-relaxed">{backendError}</p>
        </div>
      )}

      {/* 6-Digit OTP Boxes */}
      <form onSubmit={handleVerify} className="space-y-6">
        <div className="flex items-center justify-between gap-2 sm:gap-3 max-w-sm mx-auto">
          {otp.map((digit, index) => (
            <input
              key={index}
              ref={(el) => (inputRefs.current[index] = el)}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={1}
              value={digit}
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={index === 0 ? handlePaste : undefined}
              className="w-11 h-13 sm:w-13 sm:h-15 text-center text-xl sm:text-2xl font-black rounded-2xl border bg-white text-[#1e293b] focus:outline-none focus:ring-2 focus:ring-[#166534] focus:border-[#166534] transition-all border-[#e2e8f0] shadow-2xs"
              autoComplete="one-time-code"
              aria-label={`Digit ${index + 1} of 6`}
            />
          ))}
        </div>

        {/* Submit Verification Button */}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          disabled={!isOtpComplete || isSubmitting}
          className="w-full text-sm sm:text-base font-bold shadow-xs min-h-[48px]"
          icon={ArrowRight}
          iconPosition="right"
        >
          Verify & Activate Account
        </Button>
      </form>

      {/* Resend Cooldown Section */}
      <div className="text-center pt-2 border-t border-slate-100 space-y-2">
        <p className="text-xs text-[#64748b]">
          Didn’t receive the email code? Check your spam folder or resend.
        </p>

        <button
          type="button"
          onClick={handleResendOTP}
          disabled={resendCooldown > 0 || isResending}
          className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            resendCooldown > 0
              ? 'text-slate-400 cursor-not-allowed'
              : 'text-[#166534] hover:underline'
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
          <span>
            {resendCooldown > 0
              ? `Resend code in ${resendCooldown}s`
              : 'Resend 6-Digit Code'}
          </span>
        </button>
      </div>

      {/* Back to Login Link */}
      <div className="text-center text-xs text-[#64748b]">
        <span>Already verified? </span>
        <Link to="/login" className="font-bold text-[#166534] hover:underline">
          Return to Sign In
        </Link>
      </div>

      {/* Trust Notice */}
      <div className="p-3 bg-[#f0fdf4] rounded-2xl border border-green-200/60 flex items-center justify-center gap-2 text-xs text-[#166534]">
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#22c55e]" />
        <span>Brevo transactional email verification protects your account security</span>
      </div>
    </div>
  )
}

export default VerifyOTP
