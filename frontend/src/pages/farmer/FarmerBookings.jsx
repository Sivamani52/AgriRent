import { useState, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  CalendarCheck,
  Search,
  Calendar,
  Tractor,
  Phone,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Loader2,
  Trash2,
  ClipboardCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import useLanguage from '../../hooks/useLanguage'
import bookingService from '../../services/bookingService'
import BookingDetailsModal from '../../components/farmer/BookingDetailsModal'
import BookingProgressSteps from '../../components/farmer/BookingProgressSteps'
import SpeakButton from '../../components/common/SpeakButton'
import { BookingRatingWidget } from '../../components/common/StarRating'
import { getFriendlyBookingStatus } from '../../i18n/statusLabels'

export default function FarmerBookings() {
  const { user } = useAuth()
  const { language, t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const currentTabParam = searchParams.get('status') || 'all'

  const farmerId = user?.farmerId || user?.farmer_id

  const statusTabs = useMemo(
    () => [
      { key: 'all', label: language === 'te' ? 'అన్నీ' : 'All Bookings' },
      { key: 'pending', label: language === 'te' ? 'ఆమోదం కోసం వేచి ఉంది' : 'Waiting for Owner', statuses: ['PENDING'] },
      { key: 'accepted', label: language === 'te' ? '20% అడ్వాన్స్ చెల్లించాలి' : 'Advance Due', statuses: ['ACCEPTED'] },
      { key: 'active', label: language === 'te' ? 'సిద్ధం / వాడుతున్నవి' : 'Ready & In Use', statuses: ['CONFIRMED', 'IN_PROGRESS'] },
      { key: 'completed', label: language === 'te' ? 'పూర్తయినవి' : 'Completed', statuses: ['COMPLETED'] },
      { key: 'cancelled', label: language === 'te' ? 'రద్దైనవి / తిరస్కరించినవి' : 'Cancelled / Declined', statuses: ['CANCELLED', 'REJECTED'] },
    ],
    [language]
  )

  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(Boolean(farmerId))
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [cancellingId, setCancellingId] = useState(null)

  useEffect(() => {
    let isMounted = true
    if (!farmerId) return

    bookingService
      .getFarmerBookings(farmerId)
      .then((res) => {
        if (!isMounted) return
        setBookings(res?.success && Array.isArray(res.data) ? res.data : [])
        setLoading(false)
      })
      .catch((err) => {
        if (!isMounted) return
        setError(err.message || t('common.retry'))
        setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [farmerId, t])

  const handleRetry = async () => {
    if (!farmerId) return
    setLoading(true)
    setError(null)
    try {
      const res = await bookingService.getFarmerBookings(farmerId)
      setBookings(res?.success && Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      setError(err.message || t('common.retry'))
    } finally {
      setLoading(false)
    }
  }

  const activeTab = useMemo(() => {
    if (currentTabParam === 'history') return 'completed'
    const found = statusTabs.find((tab) => tab.key === currentTabParam)
    return found ? found.key : 'all'
  }, [currentTabParam, statusTabs])

  const bookingIdParam = searchParams.get('booking_id')
  const deepLinkedBooking = useMemo(() => {
    if (!bookingIdParam || bookings.length === 0) return null
    return bookings.find((b) => Number(b.booking_id || b.id) === Number(bookingIdParam)) || null
  }, [bookingIdParam, bookings])

  const handleTabChange = (key) => {
    if (key === 'all') {
      searchParams.delete('status')
      setSearchParams(searchParams)
    } else {
      setSearchParams({ status: key })
    }
  }

  const filteredBookings = useMemo(() => {
    let result = bookings
    if (activeTab !== 'all') {
      const tabConfig = statusTabs.find((tab) => tab.key === activeTab)
      if (tabConfig?.statuses) {
        result = result.filter((b) => tabConfig.statuses.includes(b.status))
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      result = result.filter(
        (b) =>
          b.equipment_name?.toLowerCase().includes(q) ||
          b.owner_name?.toLowerCase().includes(q) ||
          String(b.booking_id || b.id).includes(q)
      )
    }
    return result
  }, [bookings, activeTab, searchQuery, statusTabs])

  const handleBookingUpdated = (bookingId, newStatus, extraPatch = null) => {
    setBookings((prev) =>
      prev.map((b) =>
        (b.booking_id || b.id) === Number(bookingId)
          ? { ...b, status: newStatus, ...(extraPatch || {}) }
          : b
      )
    )
    setSelectedBooking((prev) =>
      prev && (prev.booking_id || prev.id) === Number(bookingId)
        ? { ...prev, status: newStatus, ...(extraPatch || {}) }
        : prev
    )
  }

  const handleQuickCancel = async (booking) => {
    const id = booking.booking_id || booking.id
    const confirmMsg =
      language === 'te'
        ? `బుకింగ్ #${id} ని రద్దు చేయాలనుకుంటున్నారా?`
        : `Are you sure you want to cancel booking #${id}?`
    if (!window.confirm(confirmMsg)) return

    try {
      setCancellingId(id)
      const res = await bookingService.cancelBooking(id, 'Cancelled by farmer from bookings list')
      if (res.success) {
        toast.success(language === 'te' ? 'బుకింగ్ రద్దు చేయబడింది' : 'Booking cancelled')
        handleBookingUpdated(id, 'CANCELLED')
      } else {
        toast.error(res.message || t('common.retry'))
      }
    } catch (err) {
      toast.error(err.message || t('common.retry'))
    } finally {
      setCancellingId(null)
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString(language === 'te' ? 'te-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <span className="p-2.5 bg-[#f0fdf4] text-[#166534] rounded-xl border border-green-200">
              <CalendarCheck className="w-6 h-6" />
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {t('nav.farmer.myBookings')}
            </h1>
          </div>
          <p className="text-sm text-slate-600 mt-1">{t('farmer.card.bookingsDesc')}</p>
        </div>

        <Link
          to="/farmer/equipment"
          className="inline-flex items-center justify-center px-5 py-3 bg-[#166534] hover:bg-[#14532d] text-white rounded-2xl text-sm font-extrabold shadow-xs transition-colors shrink-0 min-h-[46px]"
        >
          <Search className="w-4 h-4 mr-2" />
          <span>{t('farmer.card.findTitle')}</span>
        </Link>
      </div>

      {/* Filter Tabs & Search */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-wrap gap-2">
          {statusTabs.map((tab) => {
            const isActive = activeTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer min-h-[40px] ${
                  isActive
                    ? 'bg-[#166534] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            placeholder={language === 'te' ? 'యంత్రం పేరుతో వెతకండి...' : 'Search by equipment name or owner...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#166534]/20 focus:border-[#166534] min-h-[44px]"
          />
        </div>
      </div>

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-32 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <p className="text-sm font-semibold text-red-800">{error}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center px-5 py-2.5 bg-red-600 text-white rounded-xl text-sm font-bold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 mr-1.5" />
            <span>{t('common.retry')}</span>
          </button>
        </div>
      )}

      {!loading && !error && filteredBookings.length === 0 && (
        <div className="p-10 bg-white border border-slate-200 rounded-3xl text-center space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center mx-auto">
            <CalendarCheck className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">{t('farmer.summary.emptyTitle')}</h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">{t('farmer.summary.emptyDesc')}</p>
          <Link
            to="/farmer/equipment"
            className="inline-flex items-center px-5 py-3 bg-[#166534] text-white rounded-2xl text-sm font-bold"
          >
            <Tractor className="w-4 h-4 mr-2" />
            <span>{t('farmer.card.findTitle')}</span>
          </Link>
        </div>
      )}

      {!loading && !error && filteredBookings.length > 0 && (
        <div className="space-y-4">
          {filteredBookings.map((b) => {
            const id = b.booking_id || b.id
            const statusInfo = getFriendlyBookingStatus(b.status, language)
            const canCancel = b.status === 'PENDING' || b.status === 'ACCEPTED'

            return (
              <div
                key={id}
                className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-2xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">
                      #{id}
                    </span>
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs sm:text-sm font-bold border ${statusInfo.tone}`}>
                      <span className={`w-2 h-2 rounded-full mr-2 ${statusInfo.dot}`} />
                      {statusInfo.label}
                    </span>
                    {(b.booking_source === 'AREA_ADMIN_ASSISTED' || b.assisted_by_user_id) && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-[#f0fdf4] text-[#166534] border border-green-200">
                        {language === 'te'
                          ? `ఏరియా అడ్మిన్ సహాయం${b.assisted_by_name ? `: ${b.assisted_by_name}` : ''}`
                          : `Area Admin Assisted${b.assisted_by_name ? ` • ${b.assisted_by_name}` : ''}`}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center text-xs sm:text-sm text-slate-600 font-semibold">
                    <Calendar className="w-4 h-4 mr-1.5 text-[#166534]" />
                    <span>
                      {formatDate(b.start_date)} &rarr; {formatDate(b.end_date)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-6 space-y-1.5">
                    <h4 className="text-lg font-extrabold text-slate-900">
                      {b.equipment_name || 'Farm Equipment'}
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600">
                      {language === 'te' ? 'యజమాని' : 'Owner'}: <strong>{b.owner_name || 'Owner'}</strong>
                    </p>
                    {b.owner_phone && (
                      <a
                        href={`tel:${b.owner_phone}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#166534]"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{b.owner_phone}</span>
                      </a>
                    )}
                  </div>

                  <div className="sm:col-span-3 sm:text-right">
                    <div className="text-xs text-slate-500">{t('booking.modal.totalPrice')}</div>
                    <div className="text-lg font-black text-slate-900">
                      ₹{Number(b.total_amount || 0).toLocaleString('en-IN')}
                    </div>
                    <div className="text-xs font-bold text-[#166534]">
                      20%: ₹{Number(b.advance_amount || 0).toLocaleString('en-IN')}
                    </div>
                  </div>

                  <div className="sm:col-span-3 flex flex-wrap items-center justify-end gap-2">
                    <SpeakButton text={`${b.equipment_name}. ${statusInfo.label} ${statusInfo.next}`} />
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBooking(b)
                        setIsDetailsOpen(true)
                      }}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs sm:text-sm font-bold cursor-pointer min-h-[40px]"
                    >
                      {t('common.open')}
                    </button>

                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === id}
                        onClick={() => handleQuickCancel(b)}
                        className="p-2.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl cursor-pointer min-h-[40px]"
                        title={t('common.cancel')}
                      >
                        {cancellingId === id ? (
                          <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Human-readable What Happened + What Next + Progress */}
                <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#14532d]">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">{statusInfo.happened}</span>
                      <span className="text-slate-700">{t('farmer.summary.nextStep')}: {statusInfo.next}</span>
                    </div>
                  </div>

                  {b.status === 'ACCEPTED' && (
                    <Link
                      to={`/farmer/payments?booking_id=${id}`}
                      className="px-4 py-2 rounded-xl bg-[#166534] text-white text-xs sm:text-sm font-bold hover:bg-[#14532d]"
                    >
                      {language === 'te' ? '20% అడ్వాన్స్ చెల్లించండి' : 'Pay 20% Advance'}
                    </Link>
                  )}

                  {['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'DISPUTED'].includes(b.status) && (
                    <Link
                      to={`/farmer/inspections/${id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#166534] text-white text-xs sm:text-sm font-bold hover:bg-[#14532d]"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      <span>{t('nav.farmer.inspections')}</span>
                    </Link>
                  )}
                </div>

                <BookingProgressSteps bookingStatus={b.status} compact />

                {b.status === 'COMPLETED' && (
                  <BookingRatingWidget
                    bookingId={id}
                    equipmentName={b.equipment_name}
                    initialRating={b.farmer_rating || 0}
                    initialReviewText={b.farmer_review_text || ''}
                    hasRated={Boolean(b.rating_id)}
                    isTe={language === 'te'}
                    onRated={(saved) =>
                      handleBookingUpdated(id, b.status, {
                        rating_id: saved?.id || b.rating_id || true,
                        farmer_rating: saved?.rating,
                        farmer_review_text: saved?.review_text,
                      })
                    }
                  />
                )}

                {b.cancellation_reason && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
                    <strong>{language === 'te' ? 'కారణం' : 'Note'}: </strong>
                    {b.cancellation_reason}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      { (selectedBooking || deepLinkedBooking) && (
        <BookingDetailsModal
          booking={selectedBooking || deepLinkedBooking}
          isOpen={isDetailsOpen || Boolean(deepLinkedBooking)}
          onClose={() => {
            setIsDetailsOpen(false)
            setSelectedBooking(null)
            if (bookingIdParam) {
              searchParams.delete('booking_id')
              setSearchParams(searchParams)
            }
          }}
          onBookingUpdated={handleBookingUpdated}
        />
      )}
    </div>
  )
}
