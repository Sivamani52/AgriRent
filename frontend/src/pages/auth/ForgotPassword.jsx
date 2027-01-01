import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserCheck, ArrowLeft, AlertCircle, CheckCircle2, KeyRound } from 'lucide-react'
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

function ForgotPassword() {
  const [identifier, setIdentifier] = useState('')
  const [error, setError] = useState('')
  const [backendMessage, setBackendMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const navigate = useNavigate()

  const validate = () => {
    const trimmed = identifier.trim()
    if (!trimmed) {
      setError('Please enter your registered email address or 10-digit mobile number.')
      return null
    }
    const parsed = normalizeResetIdentifier(trimmed)
    if (!parsed.valid) {
      setError('Enter a valid email address (e.g. farmer@example.com) or 10-digit mobile number.')
      return null
    }
    return parsed
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBackendMessage('')

    if (isSubmitting) return
    const parsed = validate()
    if (!parsed) return

    setIsSubmitting(true)
    try {
      const payload = {
        identifier: parsed.value,
        ...(parsed.isEmail ? { email: parsed.value } : { phone: parsed.value }),
      }
      const res = await authService.requestPasswordReset(payload)

      // Generic response from backend prevents user enumeration
      const msg =
        res.message ||
        'If your account is registered, a 6-digit password reset code has been sent.'
      setBackendMessage(msg)
      toast.success(msg)

      // Short delay before guiding user to reset password page with identifier param
      setTimeout(() => {
        navigate(`/reset-password?identifier=${encodeURIComponent(parsed.value)}`)
      }, 1500)
    } catch (err) {
      setError(err.message || 'Failed to submit password reset request. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const parsedPreview = normalizeResetIdentifier(identifier)

  const activeStep = backendMessage ? 2 : 1
  const steps = [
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
          Forgot Password?
        </h1>
        <p className="text-xs sm:text-sm text-[#64748b]">
          Enter your registered email address or 10-digit mobile number to receive a 6-digit reset code.
        </p>
      </div>

      {/* 5-Step Progress Indicator */}
      <div className="grid grid-cols-5 gap-1.5 text-[11px] font-bold text-center" aria-label="Password reset progress">
        {steps.map((s) => (
          <div
            key={s.num}
            className={`py-2 px-1 rounded-xl border transition-colors ${
              s.num === activeStep
                ? 'bg-[#f0fdf4] border-green-400 text-[#166534]'
                : s.num < activeStep
                  ? 'bg-[#166534] border-[#166534] text-white'
                  : 'bg-white border-slate-200 text-[#64748b]'
            }`}
          >
            <div className="leading-none mb-0.5">{s.num < activeStep ? '✓' : s.num}</div>
            <div className="truncate">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Backend Confirmation Alert */}
      {backendMessage && (
        <div className="p-4 rounded-2xl bg-green-50 border border-green-200 text-xs sm:text-sm text-green-900 space-y-2">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
            <p className="font-semibold leading-relaxed">{backendMessage}</p>
          </div>
          <p className="text-xs text-green-800 pl-7">
            Check your registered Gmail inbox (or Spam folder) and continue to enter your 6-digit code.
          </p>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="font-medium leading-relaxed">{error}</p>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Registered Email or Mobile Number"
          type="text"
          name="identifier"
          value={identifier}
          onChange={(e) => {
            setIdentifier(e.target.value)
            if (error) setError('')
          }}
          placeholder="farmer@example.com or 9876543210"
          required
          autoComplete="username"
          icon={UserCheck}
          error={error}
          helperText="We will send a 6-digit reset code to your account email."
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          disabled={isSubmitting}
          className="w-full text-sm sm:text-base font-bold shadow-xs min-h-[48px]"
          icon={KeyRound}
        >
          Send Reset Code
        </Button>
      </form>

      {/* Manual Navigate to Reset */}
      <div className="text-center pt-2 border-t border-slate-100 flex flex-col gap-2 text-xs sm:text-sm text-[#64748b]">
        <div>
          <span>Already have your 6-digit code? </span>
          <Link
            to={`/reset-password${parsedPreview.valid ? `?identifier=${encodeURIComponent(parsedPreview.value)}` : ''}`}
            className="font-bold text-[#166534] hover:underline"
          >
            Enter Code & Reset &rarr;
          </Link>
        </div>

        <div className="pt-2">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 font-bold text-[#1e293b] hover:text-[#166534]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </div>
    </div>
  )
}

export default ForgotPassword
