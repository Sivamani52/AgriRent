import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Clock,
  AlertCircle,
  CheckCircle2,
  MapPin,
  Building2,
  FileText,
  RefreshCw,
  LogOut,
  ShieldCheck,
  Mail,
  Phone,
  ArrowRight,
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import authService from '../../services/authService'
import UserAvatar from '../../components/common/UserAvatar'
import Button from '../../components/common/Button'

function AreaAdminApplicationStatus() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [statusData, setStatusData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshTick, setRefreshTick] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    let isMounted = true
    Promise.resolve()
      .then(() => authService.getAreaAdminApplicationStatus())
      .then((res) => {
        if (!isMounted) return
        if (res.success && res.data) {
          setStatusData(res.data)
          setError('')
        } else {
          setError(res.message || 'Unable to fetch application status.')
        }
      })
      .catch((err) => {
        if (!isMounted) return
        setError(err?.message || 'Unable to verify application status.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [refreshTick])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTick((prev) => prev + 1)
  }

  const handleSignOut = async () => {
    await logout()
    toast.success('Signed out cleanly.')
    navigate('/login', { replace: true })
  }

  const handleReapply = async () => {
    await logout()
    navigate('/register?role=AREA_ADMIN', { replace: true })
  }

  const app = statusData?.application || null
  const currentStatus =
    statusData?.accountStatus || app?.status || user?.status || 'PENDING_APPROVAL'
  const rejectionReason = app?.rejection_reason || user?.rejectionReason || ''
  const canReapply =
    app?.can_reapply !== undefined ? Boolean(app.can_reapply) : Boolean(user?.canReapply)

  const displayName = statusData?.fullName || user?.fullName || 'Area Admin Applicant'
  const displayEmail = statusData?.email || user?.email || ''
  const displayPhone = statusData?.phone || user?.phone || ''
  const displayAvatar = statusData?.profileImageUrl || user?.profile_image_url || null

  return (
    <div className="min-h-screen bg-[#f8fafc] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <UserAvatar
              src={displayAvatar}
              name={displayName}
              size="lg"
              role="AREA_ADMIN"
            />
            <div className="text-left">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#166534]">
                <ShieldCheck className="w-4 h-4" />
                <span>AgriRent Area Admin Application</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] mt-0.5">
                {displayName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748b] mt-1">
                {displayEmail && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5" />
                    {displayEmail}
                  </span>
                )}
                {displayPhone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    {displayPhone}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              isLoading={loading}
              icon={RefreshCw}
            >
              Refresh Status
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              icon={LogOut}
              className="text-red-700 border-red-200 hover:bg-red-50"
            >
              Sign Out
            </Button>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {/* Status Card */}
        {currentStatus === 'ACTIVE' ? (
          <div className="bg-[#f0fdf4] border border-green-200 rounded-2xl p-6 space-y-4 text-left">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#166534] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-lg font-black text-[#166534]">
                  Application Approved!
                </h2>
                <p className="text-sm text-[#1e293b] mt-1">
                  Your Area Admin account has been verified and activated by the Super Admin. Please sign in again to load your full Area Admin dashboard permissions.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              onClick={handleSignOut}
              icon={ArrowRight}
            >
              Sign In to Area Admin Dashboard
            </Button>
          </div>
        ) : currentStatus === 'REJECTED' ? (
          <div className="bg-white border border-red-200 rounded-2xl p-6 space-y-4 shadow-xs text-left">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-black text-[#1e293b]">
                    Application Status: Not Approved
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800">
                    REJECTED
                  </span>
                </div>
                <p className="text-sm text-[#475569] mt-1">
                  Protected Area Admin dashboard and jurisdiction tools remain locked while your application is not approved.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-red-50 border border-red-100 space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-red-800">
                Reason Provided by Super Admin
              </p>
              <p className="text-sm text-red-950 font-medium leading-relaxed">
                {rejectionReason || 'No specific reason recorded.'}
              </p>
            </div>

            {canReapply ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-xs text-[#475569]">
                  <p className="font-bold text-[#1e293b]">Re-application Permitted</p>
                  <p className="mt-0.5">
                    You may submit a revised Area Admin application using this email, mobile number, and password.
                  </p>
                </div>
                <Button type="button" variant="primary" size="sm" onClick={handleReapply}>
                  Update & Re-Apply
                </Button>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 text-xs text-[#475569] font-medium">
                Re-application is currently restricted for this application. Please contact Super Admin support for clarification.
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white border border-amber-200 rounded-2xl p-6 space-y-4 shadow-xs text-left">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-black text-[#1e293b]">
                    Awaiting Super Admin Verification
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
                    PENDING_APPROVAL
                  </span>
                </div>
                <p className="text-sm text-[#475569] mt-1 leading-relaxed">
                  Your Area Admin application has been submitted successfully. Access to the Area Admin dashboard, equipment verification, and assisted booking features will unlock only after Super Admin approval.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
              <div className="p-3 rounded-xl bg-[#f0fdf4] border border-green-200">
                <p className="font-bold text-[#166534]">1. Application Saved</p>
                <p className="text-[#475569] mt-0.5">Submitted for review</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <p className="font-bold text-amber-900">2. Verification Pending</p>
                <p className="text-amber-800 mt-0.5">Super Admin checking area</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="font-bold text-slate-700">3. Dashboard Activation</p>
                <p className="text-slate-500 mt-0.5">Locked until approved</p>
              </div>
            </div>
          </div>
        )}

        {/* Submitted Application Summary */}
        {app && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4 text-left">
            <h3 className="text-base font-bold text-[#1e293b]">
              Submitted Application Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-3.5 rounded-xl bg-[#f8fafc] border border-slate-200 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748b] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#166534]" />
                  Proposed Jurisdiction
                </p>
                <p className="font-semibold text-[#1e293b]">
                  {[
                    app.proposed_village,
                    app.proposed_mandal,
                    app.proposed_district,
                    app.proposed_state,
                  ]
                    .filter(Boolean)
                    .join(', ') || 'Pending mapping'}
                </p>
                {app.proposed_pin_code && (
                  <p className="text-xs text-[#64748b]">PIN Code: {app.proposed_pin_code}</p>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-[#f8fafc] border border-slate-200 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748b] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#166534]" />
                  Proposed Office Address
                </p>
                <p className="font-semibold text-[#1e293b]">
                  {app.proposed_office_address || 'Not provided'}
                </p>
                <p className="text-xs text-[#64748b]">
                  Submitted:{' '}
                  {app.submitted_at
                    ? new Date(app.submitted_at).toLocaleString()
                    : 'N/A'}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#f8fafc] border border-slate-200 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748b] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#166534]" />
                Reason for Becoming an Area Admin
              </p>
              <p className="text-sm text-[#334155] leading-relaxed">
                {app.application_reason}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default AreaAdminApplicationStatus
