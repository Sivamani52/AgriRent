import { useState } from 'react'
import {
  User,
  MapPin,
  Lock,
  Save,
  AlertCircle,
  Loader2,
  Info,
  ShieldAlert,
} from 'lucide-react'
import toast from 'react-hot-toast'
import authService from '../../services/authService'
import CascadingLocationSelector from './CascadingLocationSelector'

export default function EditProfileTab({ user, onCancel, onSaveSuccess }) {
  const [fullName, setFullName] = useState(user?.full_name || '')
  const [address, setAddress] = useState(user?.address || '')
  const [selectedLocationId, setSelectedLocationId] = useState(user?.location_id || null)
  const [upiId, setUpiId] = useState(user?.upi_id || '')
  const [accountHolderName, setAccountHolderName] = useState(user?.account_holder_name || '')
  const [bankAccountNumber, setBankAccountNumber] = useState(user?.bank_account_number || '')
  const [ifscCode, setIfscCode] = useState(user?.ifsc_code || '')
  const [bankName, setBankName] = useState(user?.bank_name || '')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [showDiscardModal, setShowDiscardModal] = useState(false)

  // Track initial state to detect dirty changes
  const initialName = user?.full_name || ''
  const initialAddress = user?.address || ''
  const initialLocationId = user?.location_id || null

  const isDirty =
    fullName.trim() !== initialName.trim() ||
    address.trim() !== initialAddress.trim() ||
    Number(selectedLocationId) !== Number(initialLocationId) ||
    (user?.role === 'OWNER' &&
      (upiId.trim() !== (user?.upi_id || '').trim() ||
        accountHolderName.trim() !== (user?.account_holder_name || '').trim() ||
        bankAccountNumber.replace(/\s+/g, '') !== (user?.bank_account_number || '').trim() ||
        ifscCode.trim().toUpperCase() !== (user?.ifsc_code || '').trim().toUpperCase() ||
        bankName.trim() !== (user?.bank_name || '').trim()))

  // Client validation
  const validateForm = () => {
    if (!fullName || fullName.trim().length < 2) {
      return 'Full name must be at least 2 characters long'
    }
    if (fullName.trim().length > 100) {
      return 'Full name must not exceed 100 characters'
    }
    if (user?.role === 'OWNER' && !selectedLocationId) {
      return 'Equipment owners must have a valid operational location selected'
    }
    if (user?.role === 'OWNER') {
      if (upiId.trim() && !/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(upiId.trim())) {
        return 'Please enter a valid UPI ID (e.g. name@upi)'
      }
      if (accountHolderName.trim() && accountHolderName.trim().length < 2) {
        return 'Account holder name must be at least 2 characters'
      }
      if (bankAccountNumber.trim() && !/^\d{9,18}$/.test(bankAccountNumber.replace(/\s+/g, ''))) {
        return 'Bank account number must contain 9 to 18 digits'
      }
      if (ifscCode.trim() && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode.trim().toUpperCase())) {
        return 'IFSC code must be 11 characters (e.g. SBIN0001234)'
      }
    }
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    const validationError = validateForm()
    if (validationError) {
      setError(validationError)
      toast.error(validationError)
      return
    }

    try {
      setIsSubmitting(true)
      const payload = {
        full_name: fullName.trim(),
      }

      if (user?.role === 'FARMER') {
        payload.address = address.trim() || null
        payload.location_id = selectedLocationId ? Number(selectedLocationId) : null
      } else if (user?.role === 'OWNER') {
        payload.location_id = selectedLocationId ? Number(selectedLocationId) : null
        payload.upi_id = upiId.trim() || null
        payload.account_holder_name = accountHolderName.trim() || null
        payload.bank_account_number = bankAccountNumber.replace(/\s+/g, '') || null
        payload.ifsc_code = ifscCode.trim().toUpperCase() || null
        payload.bank_name = bankName.trim() || null
      }

      const res = await authService.updateProfile(payload)
      if (res.success) {
        toast.success('Profile updated successfully!')
        onSaveSuccess(res.data)
      } else {
        setError(res.message || 'Failed to update profile')
        toast.error(res.message || 'Failed to update profile')
      }
    } catch (err) {
      const msg = err.message || 'Failed to save changes. Please try again.'
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancelClick = () => {
    if (isDirty) {
      setShowDiscardModal(true)
    } else {
      onCancel()
    }
  }

  const confirmDiscard = () => {
    setShowDiscardModal(false)
    onCancel()
  }

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm relative">
      <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Edit Profile Details</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Update your public profile and agricultural territory information.
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
          Role: {user?.role}
        </span>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start space-x-3 text-red-800 text-sm">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Editable Personal Details */}
        <div className="space-y-4">
          <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider">
            Personal Information
          </h3>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1">
              Full Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                maxLength={100}
                placeholder="e.g. Ramesh Kumar"
                disabled={isSubmitting}
                className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
              <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Your name as it appears to farmers and equipment owners.
            </p>
          </div>
        </div>

        {/* Section 2: Permanent / Read-Only Account Identifiers */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center space-x-1.5">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              Permanent Verified Identifiers
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={user?.email || ''}
                readOnly
                disabled
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-500 text-sm cursor-not-allowed select-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Primary login email (verified via OTP).
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Mobile Number
              </label>
              <input
                type="text"
                value={`+91 ${user?.phone || ''}`}
                readOnly
                disabled
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-500 text-sm cursor-not-allowed select-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Registered 10-digit mobile number.
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: Location & Address (Enabled for Farmer & Owner) */}
        {(user?.role === 'FARMER' || user?.role === 'OWNER') && (
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <div>
              <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center space-x-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                <span>Agricultural Area & Location</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Select your District, Mandal, and Village from our active service areas.
              </p>
            </div>

            <CascadingLocationSelector
              selectedLocationId={selectedLocationId}
              onChange={(locId) => setSelectedLocationId(locId)}
              disabled={isSubmitting}
              required={user?.role === 'OWNER'}
            />

            {user?.role === 'FARMER' && (
              <div className="pt-2">
                <label className="block text-sm font-semibold text-slate-800 mb-1">
                  Farm or Residential Street Address
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  maxLength={255}
                  placeholder="e.g. Survey No. 42, Basinikonda Road, Near Old Water Tank"
                  disabled={isSubmitting}
                  className="w-full px-4 py-2 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
                <p className="text-xs text-slate-500 mt-0.5">
                  Helps machinery delivery drivers pinpoint your farm parcel accurately.
                </p>
              </div>
            )}

            {user?.role === 'OWNER' && (
              <div className="pt-4 mt-4 border-t border-slate-100 space-y-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Advance Payment Reception Details (UPI / Bank Transfer)
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Shared only with farmers whose booking requests you accept so they can transfer the 20% advance.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      UPI ID (Optional)
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="e.g. ramesh.tractor@ybl"
                      disabled={isSubmitting}
                      className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Account Holder Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={accountHolderName}
                      onChange={(e) => setAccountHolderName(e.target.value)}
                      placeholder="e.g. Ramesh Kumar"
                      disabled={isSubmitting}
                      className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Bank Account Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value)}
                      placeholder="9 to 18 digits"
                      disabled={isSubmitting}
                      className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-slate-900 text-sm font-mono focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        IFSC Code
                      </label>
                      <input
                        type="text"
                        value={ifscCode}
                        onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                        placeholder="SBIN0001234"
                        maxLength={11}
                        disabled={isSubmitting}
                        className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-slate-900 text-sm font-mono uppercase focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Bank Name
                      </label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="e.g. SBI"
                        disabled={isSubmitting}
                        className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Note for Area Admin & Super Admin */}
        {(user?.role === 'AREA_ADMIN' || user?.role === 'SUPER_ADMIN') && (
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-start space-x-2">
            <Info className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Administrative Jurisdiction Notice:</strong> Area administrators cannot alter their
              own jurisdictional location. Area assignments are governed by the portal Super Administrator.
            </span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleCancelClick}
            disabled={isSubmitting}
            className="w-full sm:w-auto px-5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={isSubmitting || !isDirty}
            className="w-full sm:w-auto px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-bold shadow-sm transition-all flex items-center justify-center space-x-2 disabled:bg-slate-300 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Saving Changes...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4 text-white" />
                <span>Save Changes</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Discard Changes Confirmation Modal */}
      {showDiscardModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center space-x-3 text-amber-600 mb-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                <ShieldAlert className="w-5 h-5 text-amber-600" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Discard Changes?</h4>
            </div>

            <p className="text-sm text-slate-600 mb-6">
              You have unsaved changes in your profile. Discarding will revert all field modifications.
            </p>

            <div className="flex items-center justify-end space-x-2">
              <button
                type="button"
                onClick={() => setShowDiscardModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={confirmDiscard}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold"
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

