import { useState, useEffect, useCallback } from 'react'
import {
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  HelpCircle,
  Clock,
  CheckCircle2,
  X,
  Send,
  AlertCircle,
  MessageSquareText,
  Navigation,
  Building2,
  ExternalLink,
  Paperclip,
  UserCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useLanguage from '../../hooks/useLanguage'
import allocationService from '../../services/allocationService'

const CATEGORY_OPTIONS = [
  { value: 'REGISTRATION_HELP', label: 'Registration Help', te: 'నమోదు సహాయం' },
  { value: 'EQUIPMENT_HELP', label: 'Equipment Search Help', te: 'యంత్రం వెతకడంలో సహాయం' },
  { value: 'BOOKING_ASSISTANCE', label: 'Booking Assistance', te: 'బుకింగ్ సహాయం' },
  { value: 'PAYMENT_ASSISTANCE', label: 'Payment Assistance', te: 'చెల్లింపు సహాయం' },
  { value: 'COMPLAINT', label: 'Equipment Problem', te: 'యంత్రం సమస్య' },
  { value: 'OTHER', label: 'General Enquiry / Other', te: 'సాధారణ విచారణ / ఇతర' },
]

export default function LocalAreaAdminCard({ userRole = 'FARMER' }) {
  const { language, t } = useLanguage()
  const isTe = language === 'te'
  const [allocation, setAllocation] = useState(null)
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)

  // Modals
  const [modalOpen, setModalOpen] = useState(false)
  const [mapModalOpen, setMapModalOpen] = useState(false)
  const [imgBroken, setImgBroken] = useState(false)

  // Form
  const [category, setCategory] = useState(
    userRole === 'OWNER' ? 'EQUIPMENT_HELP' : 'BOOKING_ASSISTANCE'
  )
  const [description, setDescription] = useState('')
  const [attachment, setAttachment] = useState(null)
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
        setImgBroken(false)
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
    setAttachment(null)
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return

    const trimmed = description.trim()
    if (trimmed.length < 5) {
      toast.error('Please enter at least 5 characters describing how we can help.')
      return
    }

    setSubmitting(true)
    try {
      const res = await allocationService.createAssistanceRequest({
        category,
        description: trimmed,
        attachment,
      })
      if (res?.success) {
        toast.success(t('assist.submittedSuccess'))
        setModalOpen(false)
        setDescription('')
        setAttachment(null)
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

  const officeFullAddress = admin
    ? [
        admin.officeAddress || [admin.officeVillage, admin.officeMandal, admin.officeDistrict, admin.officeState].filter(Boolean).join(', '),
        admin.officePinCode ? `PIN: ${admin.officePinCode}` : null,
      ]
        .filter(Boolean)
        .join(' • ')
    : ''

  const hasOfficeCoords =
    admin &&
    admin.officeLatitude !== null &&
    admin.officeLatitude !== undefined &&
    admin.officeLongitude !== null &&
    admin.officeLongitude !== undefined &&
    Number.isFinite(Number(admin.officeLatitude)) &&
    Number.isFinite(Number(admin.officeLongitude))

  const directionsUrl = hasOfficeCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
        `${admin.officeLatitude},${admin.officeLongitude}`
      )}`
    : officeFullAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(officeFullAddress)}`
    : null

  const osmEmbedUrl = hasOfficeCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${
        Number(admin.officeLongitude) - 0.015
      }%2C${Number(admin.officeLatitude) - 0.015}%2C${
        Number(admin.officeLongitude) + 0.015
      }%2C${Number(admin.officeLatitude) + 0.015}&layer=mapnik&marker=${
        admin.officeLatitude
      }%2C${admin.officeLongitude}`
    : null

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 text-left">
      {/* Banner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#166534] text-white text-[10px] font-black tracking-wide uppercase">
              {isTe ? 'సహాయం కావాలా? మీ లోకల్ అడ్మిన్‌ను సంప్రదించండి' : 'NEED HELP? CONTACT YOUR LOCAL ADMIN'}
            </span>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-1">
              {isTe ? 'మీ స్థానిక ఏరియా అడ్మిన్' : 'YOUR LOCAL AREA ADMIN'}
            </h2>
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
                {isTe
                  ? 'మీ స్థానిక ఏరియా అడ్మిన్ ఇంకా కేటాయించబడలేదు.'
                  : 'Your local Area Admin has not been assigned yet.'}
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
            <span>{t('localAdmin.requestHelpBtn')}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Profile Identity + Office Address Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-5 rounded-2xl bg-[#f8fafc] border border-slate-200">
            {/* Avatar, Public Name & Designation */}
            <div className="lg:col-span-5 flex items-start gap-3.5 min-w-0">
              {admin.profileImageUrl && !imgBroken ? (
                <img
                  src={admin.profileImageUrl}
                  alt={admin.publicName || admin.fullName}
                  onError={() => setImgBroken(true)}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-[#166534] shadow-xs shrink-0 bg-white"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-[#166534] text-white flex items-center justify-center font-black text-2xl shrink-0">
                  {(admin.publicName || admin.fullName || 'A').charAt(0).toUpperCase()}
                </div>
              )}

              <div className="min-w-0 space-y-1">
                <p className="text-base sm:text-lg font-black text-slate-900 truncate">
                  {admin.publicName || admin.fullName}
                </p>
                <p className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-[#166534] text-[11px] font-bold">
                  <UserCheck className="w-3 h-3" />
                  <span>{admin.designation || 'Area Admin'}</span>
                </p>
                <p className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#166534] shrink-0" />
                  <span className="truncate">{admin.assignedArea}</span>
                </p>
                <p className="text-xs text-slate-500">
                  {allocation.assignedDistanceKm !== null && allocation.assignedDistanceKm !== undefined
                    ? t('localAdmin.distanceApprox', { km: allocation.assignedDistanceKm })
                    : t('localAdmin.jurisdictionMatch')}
                </p>
              </div>
            </div>

            {/* Official Contact & Separate Office Address */}
            <div className="lg:col-span-7 space-y-2.5 text-xs sm:text-sm border-t lg:border-t-0 lg:border-l border-slate-200 pt-3 lg:pt-0 lg:pl-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                <div className="flex items-center gap-1.5 text-slate-800 font-bold">
                  <Phone className="w-4 h-4 text-[#166534] shrink-0" />
                  <span>{admin.officialPhone || admin.phone || 'Not listed'}</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700 font-medium min-w-0">
                  <Mail className="w-4 h-4 text-[#166534] shrink-0" />
                  <span className="truncate">{admin.officialEmail || admin.email || 'Not listed'}</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#166534]">
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{admin.officeName || 'Area Facilitation Office'}</span>
                </div>
                <p className="text-xs text-slate-700 leading-snug">
                  {officeFullAddress || admin.assignedArea || 'Regional Office'}
                </p>
                {admin.workingHours && (
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>Office Hours: {admin.workingHours}</span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 5 Clean Action Buttons */}
          <div className="flex flex-wrap gap-2.5">
            {(admin.officialPhone || admin.phone) && (
              <a
                href={`tel:${admin.officialPhone || admin.phone}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs sm:text-sm font-bold transition-colors min-h-[44px]"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>{isTe ? 'అడ్మిన్‌కు కాల్ చేయండి' : 'Call Admin'}</span>
              </a>
            )}

            {(admin.officialEmail || admin.email) && (
              <a
                href={`mailto:${admin.officialEmail || admin.email}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs sm:text-sm font-bold transition-colors min-h-[44px]"
              >
                <Mail className="w-4 h-4 shrink-0 text-[#166534]" />
                <span>{isTe ? 'ఇమెయిల్ పంపండి' : 'Email Admin'}</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => setMapModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs sm:text-sm font-bold transition-colors min-h-[44px] cursor-pointer"
            >
              <MapPin className="w-4 h-4 shrink-0 text-[#166534]" />
              <span>{isTe ? 'ఆఫీసు స్థానం చూడండి' : 'View Office Location'}</span>
            </button>

            {directionsUrl && (
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#f0fdf4] hover:bg-green-100 text-[#166534] border border-green-300 text-xs sm:text-sm font-bold transition-colors min-h-[44px]"
              >
                <Navigation className="w-4 h-4 shrink-0" />
                <span>{isTe ? 'దిశలు చూడండి' : 'Get Directions'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}

            <button
              type="button"
              onClick={() =>
                openModal(userRole === 'OWNER' ? 'EQUIPMENT_HELP' : 'BOOKING_ASSISTANCE')
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs sm:text-sm font-extrabold transition-colors min-h-[44px] cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 shrink-0 text-amber-700" />
              <span>{isTe ? 'సహాయం అభ్యర్థించండి' : 'Request Assistance'}</span>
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
            {requests.slice(0, 4).map((reqItem) => {
              const matchedCat = CATEGORY_OPTIONS.find((c) => c.value === reqItem.category)
              return (
                <div
                  key={reqItem.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      #{reqItem.id} &bull;{' '}
                      {matchedCat ? (isTe ? matchedCat.te : matchedCat.label) : reqItem.category}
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
                  {reqItem.attachment_url && (
                    <a
                      href={reqItem.attachment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#166534] underline"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>View Attached File</span>
                    </a>
                  )}
                  {reqItem.admin_response && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                      <span className="font-bold">{t('assist.adminReply')}: </span>
                      {reqItem.admin_response}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* View Office Location Modal */}
      {mapModalOpen && admin && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl w-full max-w-lg p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#166534]" />
                <span>{admin.officeName || 'Area Admin Office Location'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setMapModalOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 text-xs sm:text-sm text-slate-800 space-y-1">
              <p className="font-bold text-[#166534]">{admin.publicName || admin.fullName} (Area Admin)</p>
              <p>{officeFullAddress || admin.assignedArea}</p>
              {admin.workingHours && <p className="text-xs text-slate-600">Hours: {admin.workingHours}</p>}
              {hasOfficeCoords && (
                <p className="text-[11px] font-mono text-slate-600">
                  Coordinates: {admin.officeLatitude}, {admin.officeLongitude}
                </p>
              )}
            </div>

            {osmEmbedUrl ? (
              <div className="rounded-2xl overflow-hidden border border-slate-200 h-60 bg-slate-100">
                <iframe
                  title="Area Admin Office Map"
                  src={osmEmbedUrl}
                  className="w-full h-full border-0"
                  loading="lazy"
                />
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-600">
                GPS coordinates have not been set for this office yet. Use the saved address or Google Maps link below.
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMapModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold text-slate-700 cursor-pointer"
              >
                Close
              </button>
              {directionsUrl && (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs sm:text-sm font-bold"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Open Google Maps Directions</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Simple Assistance Request Modal (with Optional Attachment) */}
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
                  Assigned Area Admin: {admin.publicName || admin.fullName} ({admin.assignedArea})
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
                  {CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {isTe ? cat.te : cat.label}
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

              <div>
                <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5">
                  Optional Attachment (JPG, PNG, WEBP, or PDF)
                </label>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  onChange={(e) => setAttachment(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:bg-[#f0fdf4] file:text-[#166534] file:font-bold hover:file:bg-green-100 cursor-pointer"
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
