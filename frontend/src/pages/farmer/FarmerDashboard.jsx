import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Tractor,
  Search,
  CalendarCheck,
  CreditCard,
  HelpCircle,
  MapPin,
  Calendar,
  Bell,
  Clock,
  CheckCircle2,
  RotateCcw,
  ChevronRight,
  AlertCircle,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import useLanguage from '../../hooks/useLanguage'
import useNotifications from '../../hooks/useNotifications'
import bookingService from '../../services/bookingService'
import locationService from '../../services/locationService'
import LanguageToggle from '../../components/common/LanguageToggle'
import SpeakButton from '../../components/common/SpeakButton'
import BookingProgressSteps from '../../components/farmer/BookingProgressSteps'
import BookingDetailsModal from '../../components/farmer/BookingDetailsModal'
import LocalAreaAdminCard from '../../components/common/LocalAreaAdminCard'
import DashboardImportantUpdates from '../../components/notifications/DashboardImportantUpdates'
import { getFriendlyBookingStatus } from '../../i18n/statusLabels'

export default function FarmerDashboard() {
  const { user } = useAuth()
  const { language, t } = useLanguage()
  const { unreadCount } = useNotifications()

  const farmerId = user?.farmerId || user?.farmer_id
  const farmerName = user?.full_name || user?.fullName || (language === 'te' ? 'రైతు' : 'Farmer')

  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(Boolean(farmerId))
  const [error, setError] = useState(null)
  const [locationData, setLocationData] = useState(null)
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)

  useEffect(() => {
    let isMounted = true
    if (!farmerId) return

    bookingService
      .getFarmerBookings(farmerId)
      .then((res) => {
        if (!isMounted) return
        if (res?.success && Array.isArray(res.data)) {
          setBookings(res.data)
        } else {
          setBookings([])
        }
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

  useEffect(() => {
    let isMounted = true
    if (user?.location_id) {
      locationService
        .getLocationById(user.location_id)
        .then((res) => {
          if (isMounted && res?.success && res.data) {
            setLocationData(res.data)
          }
        })
        .catch(() => {
          if (isMounted) setLocationData(null)
        })
    }
    return () => {
      isMounted = false
    }
  }, [user?.location_id])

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

  // Section 5C: Simple Booking Summary
  const summary = useMemo(() => {
    return {
      newRequests: bookings.filter((b) => b.status === 'PENDING').length,
      accepted: bookings.filter((b) => b.status === 'ACCEPTED').length,
      collections: bookings.filter((b) => b.status === 'CONFIRMED').length,
      inUse: bookings.filter((b) => b.status === 'IN_PROGRESS').length,
      returnPending: bookings.filter((b) => b.status === 'IN_PROGRESS').length,
    }
  }, [bookings])

  const recentBookings = useMemo(() => bookings.slice(0, 5), [bookings])

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString(language === 'te' ? 'te-IN' : 'en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  }, [language])

  const locationLabel = locationData
    ? [locationData.village, locationData.mandal, locationData.district].filter(Boolean).join(', ')
    : language === 'te'
    ? 'మీ గ్రామం / మండలం'
    : 'Your Registered Area'

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString(language === 'te' ? 'te-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const spokenSummary =
    language === 'te'
      ? `స్వాగతం ${farmerName}. మీ ప్రాంతం ${locationLabel}. మీకు ${unreadCount} కొత్త సూచనలు మరియు ${bookings.length} బుకింగ్‌లు ఉన్నాయి. ట్రాక్టర్ వెతకడానికి యంత్రాలు వెతకండి బటన్ నొక్కండి.`
      : `Welcome ${farmerName}. Your area is ${locationLabel}. You have ${unreadCount} unread alerts and ${bookings.length} total bookings. Press Find Equipment to search for nearby farm machinery.`

  const mainActions = [
    {
      to: '/farmer/equipment',
      title: t('farmer.card.findTitle'),
      desc: t('farmer.card.findDesc'),
      icon: Search,
      bg: 'bg-[#166534] text-white border-[#166534] hover:bg-[#14532d]',
      iconBg: 'bg-white/20 text-white',
      descColor: 'text-emerald-100',
    },
    {
      to: '/farmer/bookings',
      title: t('farmer.card.bookingsTitle'),
      desc: t('farmer.card.bookingsDesc'),
      icon: CalendarCheck,
      bg: 'bg-white text-slate-900 border-slate-200 hover:border-[#166534] hover:bg-[#f0fdf4]/40',
      iconBg: 'bg-[#f0fdf4] text-[#166534]',
      descColor: 'text-slate-600',
    },
    {
      to: '/farmer/payments',
      title: t('farmer.card.paymentsTitle'),
      desc: t('farmer.card.paymentsDesc'),
      icon: CreditCard,
      bg: 'bg-white text-slate-900 border-slate-200 hover:border-[#166534] hover:bg-[#f0fdf4]/40',
      iconBg: 'bg-blue-50 text-blue-700',
      descColor: 'text-slate-600',
    },
    {
      to: '/farmer/disputes',
      title: t('nav.farmer.disputes'),
      desc:
        language === 'te'
          ? 'యంత్రం లేదా చెల్లింపు సమస్యను సులభంగా తెలియజేయండి.'
          : 'Report equipment, payment, or return problems quickly.',
      icon: AlertCircle,
      bg: 'bg-white text-slate-900 border-slate-200 hover:border-[#166534] hover:bg-[#f0fdf4]/40',
      iconBg: 'bg-rose-50 text-rose-700',
      descColor: 'text-slate-600',
    },
    {
      to: '/help',
      title: t('farmer.card.helpTitle'),
      desc: t('farmer.card.helpDesc'),
      icon: HelpCircle,
      bg: 'bg-white text-slate-900 border-slate-200 hover:border-[#166534] hover:bg-[#f0fdf4]/40',
      iconBg: 'bg-amber-50 text-amber-700',
      descColor: 'text-slate-600',
    },
  ]

  const summaryItems = [
    { label: t('farmer.summary.newRequests'), count: summary.newRequests, to: '/farmer/bookings?status=pending', tone: 'bg-amber-50 border-amber-200 text-amber-900' },
    { label: t('farmer.summary.accepted'), count: summary.accepted, to: '/farmer/bookings?status=accepted', tone: 'bg-blue-50 border-blue-200 text-blue-900' },
    { label: t('farmer.summary.collections'), count: summary.collections, to: '/farmer/inspections', tone: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
    { label: t('farmer.summary.inUse'), count: summary.inUse, to: '/farmer/bookings?status=active', tone: 'bg-green-50 border-green-300 text-[#14532d]' },
    { label: t('farmer.summary.returnPending'), count: summary.returnPending, to: '/farmer/inspections', tone: 'bg-purple-50 border-purple-200 text-purple-900' },
  ]

  const farmerActionAlerts = useMemo(() => {
    const alerts = []
    const payDue = bookings.filter((b) => b.status === 'ACCEPTED')
    if (payDue.length > 0) {
      alerts.push({
        id: 'pay-required',
        priority: 'ACTION',
        title:
          language === 'te'
            ? `${payDue.length} బుకింగ్‌కు 20% అడ్వాన్స్ చెల్లింపు అవసరం`
            : `20% Advance Payment Pending (${payDue.length})`,
        message:
          language === 'te'
            ? 'యజమాని మీ బుకింగ్‌ను ఆమోదించారు. యంత్రం తీసుకునే స్థలం చూసి 20% అడ్వాన్స్ చెల్లించండి.'
            : 'The owner accepted your booking request. Check pickup location details and submit your 20% advance payment.',
        to: '/farmer/payments',
        ctaLabel: language === 'te' ? 'ఇప్పుడే చెల్లించండి' : 'Pay Advance Now',
      })
    }
    const pickupChanged = bookings.filter((b) => Boolean(b.pickup_change_pending))
    if (pickupChanged.length > 0) {
      alerts.push({
        id: 'pickup-confirm',
        priority: 'ACTION',
        title:
          language === 'te'
            ? 'పికప్ చిరునామా మార్పు నిర్ధారణ అవసరం'
            : 'Updated Pickup Location Needs Confirmation',
        message:
          language === 'te'
            ? 'యజమాని యంత్రం తీసుకునే చిరునామాను మార్చారు. దయచేసి కొత్త చిరునామాను నిర్ధారించండి.'
            : 'An owner updated the pickup address for your booking. Review and confirm the new location.',
        to: '/farmer/bookings',
        ctaLabel: language === 'te' ? 'బుకింగ్ చూడండి' : 'Review Booking',
      })
    }
    const handoverReady = bookings.filter((b) => b.status === 'CONFIRMED')
    if (handoverReady.length > 0) {
      alerts.push({
        id: 'handover-ready',
        priority: 'SUCCESS',
        title:
          language === 'te'
            ? `${handoverReady.length} యంత్రం తీసుకోవడానికి సిద్ధంగా ఉంది`
            : `Equipment Ready for Condition Check & Pickup (${handoverReady.length})`,
        message:
          language === 'te'
            ? 'యంత్రం తీసుకునే ముందు దాని పరిస్థితిని తనిఖీ చేసి నిర్ధారించండి.'
            : 'Before receiving your equipment, check its condition with the owner and confirm handover.',
        to: '/farmer/inspections',
        ctaLabel: language === 'te' ? 'పరిస్థితి తనిఖీ చూడండి' : 'Condition Check',
      })
    }
    const activeRentals = bookings.filter((b) => b.status === 'IN_PROGRESS')
    if (activeRentals.length > 0) {
      alerts.push({
        id: 'return-pending',
        priority: 'INFO',
        title:
          language === 'te'
            ? `${activeRentals.length} యంత్రం ప్రస్తుతం వాడుకలో ఉంది`
            : `Equipment Currently in Use (${activeRentals.length})`,
        message:
          language === 'te'
            ? 'పని పూర్తయిన తర్వాత యంత్రం వాపసు పరిస్థితి తనిఖీని పూర్తి చేయండి.'
            : 'Complete the return condition check once your farming work finishes.',
        to: '/farmer/inspections',
        ctaLabel: language === 'te' ? 'వాపసు తనిఖీ' : 'Return Check',
      })
    }
    return alerts
  }, [bookings, language])

  return (
    <div className="space-y-6 sm:space-y-8 text-left animate-slide-up">
      {/* A. Welcome Section */}
      <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-7 shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {t('common.welcome', { name: farmerName })}
            </h1>
            <p className="text-sm sm:text-base text-slate-600">{t('farmer.dash.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <LanguageToggle />
            <SpeakButton text={spokenSummary} />
          </div>
        </div>

        {/* Location + Current Date + Notification Indicator */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <Link
            to="/profile"
            className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 hover:border-[#166534] transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-[#166534] text-white flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-[#166534] block">{t('farmer.dash.locationLabel')}</span>
              <span className="text-sm font-extrabold text-slate-900 truncate block">{locationLabel}</span>
            </div>
          </Link>

          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="w-10 h-10 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-500 block">{t('common.today')}</span>
              <span className="text-sm font-bold text-slate-900 truncate block">{todayFormatted}</span>
            </div>
          </div>

          <Link
            to="/farmer/notifications"
            className={`flex items-center gap-3 p-3.5 rounded-2xl border transition-colors ${
              unreadCount > 0
                ? 'bg-amber-50 border-amber-300 hover:bg-amber-100'
                : 'bg-slate-50 border-slate-200 hover:border-slate-300'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                unreadCount > 0 ? 'bg-red-600 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-600 block">{t('common.notifications')}</span>
              <span className="text-sm font-extrabold text-slate-900 block">
                {unreadCount > 0
                  ? t('common.unreadAlerts', { count: unreadCount })
                  : t('common.noUnreadAlerts')}
              </span>
            </div>
          </Link>
        </div>
      </div>

      {/* B. Important Updates & Next Actions */}
      <DashboardImportantUpdates role="FARMER" actionAlerts={farmerActionAlerts} />

      {/* B1. Your Local Area Admin Card */}
      <LocalAreaAdminCard userRole="FARMER" />

      {/* B2. Four Large Main Action Cards */}
      <section className="space-y-3">
        <h2 className="text-lg sm:text-xl font-black text-slate-900">{t('farmer.dash.actionsHeading')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {mainActions.map((card) => {
            const Icon = card.icon
            return (
              <Link
                key={card.to}
                to={card.to}
                className={`p-6 rounded-3xl border-2 transition-all shadow-xs hover:shadow-md flex flex-col justify-between gap-4 min-h-[168px] ${card.bg}`}
              >
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${card.iconBg}`}>
                  <Icon className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg sm:text-xl font-black tracking-tight">{card.title}</h3>
                  <p className={`text-sm leading-snug ${card.descColor}`}>{card.desc}</p>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* C. Simple Booking Summary */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-black text-slate-900">{t('farmer.summary.heading')}</h2>
          <Link
            to="/farmer/bookings"
            className="inline-flex items-center text-sm font-bold text-[#166534] hover:underline"
          >
            <span>{t('common.viewAll')}</span>
            <ChevronRight className="w-4 h-4 ml-0.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {summaryItems.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={`p-4 rounded-2xl border hover:shadow-xs transition-all flex flex-col justify-between min-h-[104px] ${item.tone}`}
            >
              <span className="text-2xl sm:text-3xl font-black">{loading ? '-' : item.count}</span>
              <span className="text-xs sm:text-sm font-bold leading-snug mt-1">{item.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* D. Recent Bookings with Human-Readable Status & 8-Step Progress */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between gap-3">
          <h2 className="text-lg font-black text-slate-900">{t('farmer.summary.recentHeading')}</h2>
          <Link to="/farmer/bookings" className="text-sm font-bold text-[#166534] hover:underline">
            {t('common.viewAll')} ({bookings.length})
          </Link>
        </div>

        {loading && (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-20 bg-slate-100 rounded-2xl animate-pulse" />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="p-8 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
            <p className="text-sm font-semibold text-red-700">{error}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#166534] text-white rounded-xl text-sm font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t('common.retry')}</span>
            </button>
          </div>
        )}

        {!loading && !error && recentBookings.length === 0 && (
          <div className="p-8 sm:p-12 text-center space-y-3">
            <div className="w-16 h-16 rounded-3xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center mx-auto">
              <Tractor className="w-9 h-9" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">{t('farmer.summary.emptyTitle')}</h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">{t('farmer.summary.emptyDesc')}</p>
            <Link
              to="/farmer/equipment"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#166534] hover:bg-[#14532d] text-white rounded-2xl text-sm font-bold shadow-xs"
            >
              <Search className="w-4 h-4" />
              <span>{t('farmer.card.findTitle')}</span>
            </Link>
          </div>
        )}

        {!loading && !error && recentBookings.length > 0 && (
          <div className="divide-y divide-slate-100">
            {recentBookings.map((b) => {
              const info = getFriendlyBookingStatus(b.status, language)
              return (
                <div key={b.booking_id} className="p-5 sm:p-6 space-y-3 hover:bg-slate-50/70 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                        {b.equipment_name || 'Equipment'}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[#166534] shrink-0" />
                        <span>
                          {formatDate(b.start_date)} → {formatDate(b.end_date)}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold border ${info.tone}`}
                      >
                        <span className={`w-2 h-2 rounded-full ${info.dot}`} />
                        <span>{info.label}</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBooking(b)
                          setIsDetailsOpen(true)
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-[#166534] text-slate-800 hover:text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer min-h-[40px]"
                      >
                        {t('common.open')}
                      </button>
                    </div>
                  </div>

                  {info.next && (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#f0fdf4] border border-green-200 text-xs sm:text-sm text-[#14532d]">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#166534]" />
                        <span>
                          <strong>{t('farmer.summary.nextStep')}:</strong> {info.next}
                        </span>
                      </div>
                      {b.status === 'ACCEPTED' && (
                        <Link
                          to={`/farmer/payments?booking_id=${b.booking_id}`}
                          className="px-3.5 py-1.5 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d]"
                        >
                          {t('farmer.card.paymentsTitle')}
                        </Link>
                      )}
                      {['CONFIRMED', 'IN_PROGRESS'].includes(b.status) && (
                        <Link
                          to={`/farmer/inspections/${b.booking_id}`}
                          className="px-3.5 py-1.5 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d]"
                        >
                          {t('nav.farmer.inspections')}
                        </Link>
                      )}
                    </div>
                  )}

                  <BookingProgressSteps bookingStatus={b.status} compact />
                </div>
              )
            })}
          </div>
        )}
      </section>

      <BookingDetailsModal
        booking={selectedBooking}
        isOpen={isDetailsOpen}
        onClose={() => {
          setIsDetailsOpen(false)
          setSelectedBooking(null)
        }}
      />
    </div>
  )
}
