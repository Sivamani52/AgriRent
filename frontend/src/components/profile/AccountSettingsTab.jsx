import { useState } from 'react'
import {
  KeyRound,
  Eye,
  EyeOff,
  Shield,
  LogOut,
  Check,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import toast from 'react-hot-toast'
import authService from '../../services/authService'
import useAuth from '../../hooks/useAuth'

export default function AccountSettingsTab({ user }) {
  const { logout } = useAuth()

  // Change password form state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const [isChangingPass, setIsChangingPass] = useState(false)
  const [passError, setPassError] = useState(null)
  const [passSuccess, setPassSuccess] = useState(false)

  // Live password validation checks
  const checks = {
    length: newPassword.length >= 8,
    lowercase: /[a-z]/.test(newPassword),
    uppercase: /[A-Z]/.test(newPassword),
    number: /\d/.test(newPassword),
    special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword),
  }

  const isPasswordValid = Object.values(checks).every(Boolean)
  const passwordsMatch = newPassword && newPassword === confirmPassword

  const handlePasswordSubmit = async (e) => {
    e.preventDefault()
    setPassError(null)
    setPassSuccess(false)

    if (!currentPassword) {
      setPassError('Please enter your current password')
      return
    }

    if (!isPasswordValid) {
      setPassError(
        'New password must be at least 8 characters and include uppercase, lowercase, number, and special character.'
      )
      return
    }

    if (!passwordsMatch) {
      setPassError('New password and confirmation password do not match')
      return
    }

    try {
      setIsChangingPass(true)
      const res = await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })

      if (res.success) {
        toast.success('Password changed successfully!')
        setPassSuccess(true)
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
      } else {
        setPassError(res.message || 'Failed to update password')
        toast.error(res.message || 'Failed to update password')
      }
    } catch (err) {
      const msg = err.message || 'Incorrect current password or invalid new password'
      setPassError(msg)
      toast.error(msg)
    } finally {
      setIsChangingPass(false)
    }
  }

  const handleLogout = async () => {
    try {
      await logout()
      toast.success('Logged out successfully')
    } catch {
      toast.success('Logged out')
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Change Password Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-2 pb-4 mb-4 border-b border-slate-100">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Change Account Password</h2>
            <p className="text-xs text-slate-500">
              Ensure your account stays protected by using a strong password.
            </p>
          </div>
        </div>

        {passError && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <span>{passError}</span>
          </div>
        )}

        {passSuccess && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center space-x-2">
            <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>Your password has been changed successfully. You can now use your new password.</span>
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-xl">
          {/* Current Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Current Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                disabled={isChangingPass}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new strong password"
                disabled={isChangingPass}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Password Requirement Checklist */}
            {newPassword.length > 0 && (
              <div className="grid grid-cols-2 gap-1.5 mt-2.5 p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px]">
                <span className={`flex items-center space-x-1 ${checks.length ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
                  {checks.length ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <X className="w-3.5 h-3.5" />}
                  <span>At least 8 characters</span>
                </span>
                <span className={`flex items-center space-x-1 ${checks.uppercase ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
                  {checks.uppercase ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <X className="w-3.5 h-3.5" />}
                  <span>1 uppercase letter</span>
                </span>
                <span className={`flex items-center space-x-1 ${checks.lowercase ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
                  {checks.lowercase ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <X className="w-3.5 h-3.5" />}
                  <span>1 lowercase letter</span>
                </span>
                <span className={`flex items-center space-x-1 ${checks.number ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
                  {checks.number ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <X className="w-3.5 h-3.5" />}
                  <span>1 number</span>
                </span>
                <span className={`flex items-center space-x-1 ${checks.special ? 'text-emerald-700 font-semibold' : 'text-slate-400'} col-span-2`}>
                  {checks.special ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <X className="w-3.5 h-3.5" />}
                  <span>1 special character (!@#$%^&*...)</span>
                </span>
              </div>
            )}
          </div>

          {/* Confirm New Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm New Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-type new password"
                disabled={isChangingPass}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {confirmPassword.length > 0 && !passwordsMatch && (
              <p className="text-xs text-red-600 mt-1">Passwords do not match</p>
            )}
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isChangingPass || !currentPassword || !isPasswordValid || !passwordsMatch}
              className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-bold shadow-sm transition-all flex items-center space-x-2 disabled:bg-slate-300 disabled:cursor-not-allowed"
            >
              {isChangingPass ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <span>Update Password</span>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* 2. Security Overview & Session Info */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-2 pb-4 mb-4 border-b border-slate-100">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Security & Session Status</h2>
            <p className="text-xs text-slate-500">
              Overview of your authentication credentials and account integrity.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-slate-500 block font-medium">Session Authorization</span>
            <span className="text-sm font-bold text-slate-900 mt-0.5 block">JWT Bearer Token</span>
            <span className="text-emerald-700 mt-1 block">Active & Verified</span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-slate-500 block font-medium">Policy Violations / Warnings</span>
            <span className="text-sm font-bold text-slate-900 mt-0.5 block">
              {user?.warning_count || 0} Warnings
            </span>
            <span className="text-emerald-700 mt-1 block">Good Standing</span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-slate-500 block font-medium">Account Access</span>
            <span className="text-sm font-bold text-slate-900 mt-0.5 block">
              Role: {user?.role}
            </span>
            <span className="text-slate-600 mt-1 block">Status: {user?.status}</span>
          </div>
        </div>
      </div>

      {/* 3. Sign Out Action Card */}
      <div className="bg-white rounded-2xl p-6 border border-red-200 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Sign Out of AgriRent</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            End your current session safely on this browser.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center px-5 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-300 rounded-xl text-sm font-semibold transition-colors shadow-sm"
        >
          <LogOut className="w-4 h-4 mr-2" />
          <span>Sign Out Now</span>
        </button>
      </div>
    </div>
  )
}

