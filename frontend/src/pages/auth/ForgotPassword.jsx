import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail, ArrowLeft, AlertCircle, CheckCircle2, KeyRound } from 'lucide-react'
import { toast } from 'react-hot-toast'
import authService from '../../services/authService'
import Button from '../../components/common/Button'
import Input from '../../components/common/Input'

function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [backendMessage, setBackendMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const navigate = useNavigate()

  const validate = () => {
    const trimmed = email.trim()
    if (!trimmed) {
      setError('Please enter your registered email address.')
      return false
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address.')
      return false
    }
    return true
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBackendMessage('')

    if (!validate() || isSubmitting) return

    setIsSubmitting(true)
    try {
      const res = await authService.requestPasswordReset({
        email: email.trim().toLowerCase(),
      })

      // Generic response from backend prevents user enumeration
      const msg = res.message || 'If this account is registered, a password reset OTP has been sent.'
      setBackendMessage(msg)
      toast.success(msg)

      // Short delay before guiding user to reset password page with email param
      setTimeout(() => {
        navigate(`/reset-password?email=${encodeURIComponent(email.trim().toLowerCase())}`)
      }, 1800)
    } catch (err) {
      setError(err.message || 'Failed to submit password reset request. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="space-y-1.5 text-left">
        <h1 className="text-2xl sm:text-3xl font-black text-[#1e293b] tracking-tight">
          Forgot Password?
        </h1>
        <p className="text-xs sm:text-sm text-[#64748b]">
          Enter your registered email address and we will send you a 6-digit password reset code.
        </p>
      </div>

      {/* Backend Confirmation Alert */}
      {backendMessage && (
        <div className="p-4 rounded-2xl bg-green-50 border border-green-200 text-xs sm:text-sm text-green-900 space-y-2">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
            <p className="font-semibold leading-relaxed">{backendMessage}</p>
          </div>
          <p className="text-xs text-green-800 pl-7">
            Redirecting to reset verification screen...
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
          label="Registered Email Address"
          type="email"
          name="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (error) setError('')
          }}
          placeholder="e.g. farmer@example.com"
          required
          autoComplete="email"
          icon={Mail}
          error={error}
          helperText="We will send a 6-digit reset code to this email."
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
            to={`/reset-password${email ? `?email=${encodeURIComponent(email)}` : ''}`}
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
