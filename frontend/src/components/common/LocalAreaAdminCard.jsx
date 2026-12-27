import { useState, useEffect, useCallback } from 'react'
import {
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  HelpCircle,
  CalendarPlus,
  Clock,
  CheckCircle2,
  X,
  Send,
  AlertCircle,
  MessageSquareText,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useLanguage from '../../hooks/useLanguage'
import allocationService from '../../services/allocationService'

const CATEGORIES = [
  'BOOKING_ASSISTANCE',
  'EQUIPMENT_HELP',
  'PAYMENT_ASSISTANCE',
  'LOCATION_HELP',
  'REGISTRATION_HELP',
  'COMPLAINT',
  'OTHER',
]

export default function LocalAreaAdminCard({ userRole = 'FARMER' }) {
  const { t } = useLanguage()
  const [allocation, setAllocation] = useState(null)
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [category, setCategory] = useState(
    userRole === 'OWNER' ? 'EQUIPMENT_HELP' : 'BOOKING_ASSISTANCE'
  )
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [allocRes, reqRes] = await Promise.all([
        allocationService.getMyAreaAdmin().catch(() => null),
        allocationService.getMyAssistanceRequests().catch(() => null),
      ])
      if (allocRes?.success) {
        setAllocation(allocRes.data || null)
      }
      if (reqRes?.success && Array.isArray(reqRes.data)) {
        setRequests(reqRes.data)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadData()
    })
    return () => {
      active = false
    }
  }, [loadData])

  const openModal = (defaultCat) => {
    setCategory(defaultCat)
    setDescription('')
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return

    const trimmed = description.trim()
    if (trimmed.length < 5) {
      toast.error('Please enter at least 5 characters describing your question.')
      return
    }

    setSubmitting(true)
    try {
      const res = await allocationService.createAssistanceRequest({
        category,
        description: trimmed,
      })
      if (res?.success) {
        toast.success(t('assist.submittedSuccess'))
        setModalOpen(false)
        setDescription('')
        await loadData()
      } else {
        toast.error(res?.message || 'Failed to send assistance request')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to send assistance request')
    } finally {
      setSubmitting(false)
    }
  }

  const admin = allocation?.areaAdmin || null
  const isAwaiting = !admin || allocation?.status === 'AWAITING_ASSIGNMENT'

  const getStatusBadgeClass = (st) => {
    switch (st) {
      case 'RESOLVED':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200'
      case 'IN_PROGRESS':
        return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'ESCALATED':
        return 'bg-purple-100 text-purple-800 border-purple-200'
      default:
        return 'bg-amber-100 text-amber-800 border-amber-200'
    }
  }

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              {t('localAdmin.title')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">{t('localAdmin.subtitle')}</p>
          </div>
        </div>
        {!loading && admin && (
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border shrink-0 self-start sm:self-auto ${
              admin.isAvailable
                ? 'bg-emerald-50 text-[#166534] border-emerald-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{admin.isAvailable ? t('localAdmin.available') : t('localAdmin.unavailable')}</span>
          </span>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-28 rounded-2xl bg-slate-100 animate-pulse" />
          <div className="h-28 rounded-2xl bg-slate-100 animate-pulse" />
        </div>
      ) : isAwaiting ? (
        <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
          <div className="flex items-start gap-3">
            <Clock className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-base font-extrabold text-amber-950">
                {t('localAdmin.awaitingTitle')}
              </p>
              <p className="text-sm text-amber-800">{t('localAdmin.awaitingDesc')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openModal(userRole === 'OWNER' ? 'EQUIPMENT_HELP' : 'BOOKING_ASSISTANCE')}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-sm font-bold transition-colors min-h-[44px] cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            <span>{t('localAdmin.askHelpBtn')}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Admin Identity & Contact Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center p-4 rounded-2xl bg-[#f8fafc] border border-slate-200">
            <div className="lg:col-span-5 flex items-center gap-3.5 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-[#166534] text-white flex items-center justify-center font-black text-xl shrink-0">
                {(admin.fullName || 'A').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-base sm:text-lg font-black text-slate-900 truncate">
                  {admin.fullName}
                </p>
                <p className="text-xs font-bold text-[#166534] flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{admin.assignedArea}</span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {allocation.assignedDistanceKm !== null && allocation.assignedDistanceKm !== undefined
                    ? t('localAdmin.distanceApprox', { km: allocation.assignedDistanceKm })
                    : t('localAdmin.jurisdictionMatch')}
                </p>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-1.5 text-sm">
              <div className="flex items-center gap-2 text-slate-700 font-semibold">
                <Phone className="w-4 h-4 text-[#166534] shrink-0" />
                <span>{admin.phone || 'Not listed'}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600 truncate">
                <Mail className="w-4 h-4 text-[#166534] shrink-0" />
                <span className="truncate">{admin.email || 'Not listed'}</span>
              </div>
            </div>

            <div className="lg:col-span-3 flex flex-col gap-2">
              {admin.phone && (
                <a
                  href={`tel:${admin.phone}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-sm font-bold transition-colors min-h-[44px]"
                >
                  <Phone className="w-4 h-4 shrink-0" />
                  <span>{t('localAdmin.callBtn')}</span>
                </a>
              )}
              {admin.email && (
                <a
                  href={`mailto:${admin.email}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-bold transition-colors min-h-[44px]"
                >
                  <Mail className="w-4 h-4 shrink-0 text-[#166534]" />
                  <span>{t('localAdmin.emailBtn')}</span>
                </a>
              )}
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap gap-2.5">
            {userRole === 'FARMER' && (
              <button
                type="button"
                onClick={() => openModal('BOOKING_ASSISTANCE')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#f0fdf4] hover:bg-green-100 text-[#166534] border border-green-300 text-sm font-bold transition-colors min-h-[44px] cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4 shrink-0" />
                <span>{t('localAdmin.bookHelpBtn')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                openModal(userRole === 'OWNER' ? 'EQUIPMENT_HELP' : 'PAYMENT_ASSISTANCE')
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-sm font-bold transition-colors min-h-[44px] cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 shrink-0 text-[#166534]" />
              <span>
                {userRole === 'OWNER'
                  ? t('localAdmin.requestHelpBtn')
                  : t('localAdmin.askHelpBtn')}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Recent Help Requests Section */}
      <div className="pt-2 border-t border-slate-100 space-y-3">
        <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
          <MessageSquareText className="w-4 h-4 text-[#166534]" />
          <span>{t('assist.myRequestsTitle')}</span>
        </h3>

        {requests.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-500">{t('assist.noRequests')}</p>
        ) : (
          <div className="space-y-2.5">
            {requests.slice(0, 4).map((reqItem) => (
              <div
                key={reqItem.id}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900">
                    #{reqItem.id} &bull; {t(`assist.cat.${reqItem.category}`)}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadgeClass(
                      reqItem.status
                    )}`}
                  >
                    {t(`assist.status.${reqItem.status}`)}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-700">{reqItem.description}</p>
                {reqItem.admin_response && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                    <span className="font-bold">{t('assist.adminReply')}: </span>
                    {reqItem.admin_response}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Simple Assistance Request Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assist-modal-heading"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl w-full max-w-lg p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 id="assist-modal-heading" className="text-lg font-black text-slate-900">
                {t('assist.modalTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {admin && (
              <div className="p-3 rounded-xl bg-[#f0fdf4] border border-green-200 text-xs text-[#166534] font-semibold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  Assigned Area Admin: {admin.fullName} ({admin.assignedArea})
                </span>
              </div>
            )}

            {isAwaiting && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Super Admin will review this request while your Area Admin assignment is pending.
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5">
                  {t('assist.categoryLabel')}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#166534]"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t(`assist.cat.${cat}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5">
                  {t('assist.descLabel')}
                </label>
                <textarea
                  rows={4}
                  required
                  minLength={5}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t('assist.descPlaceholder')}
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#166534]"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50 min-h-[44px] cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] disabled:opacity-60 text-white text-sm font-bold min-h-[44px] cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Sending...' : t('assist.submitBtn')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
