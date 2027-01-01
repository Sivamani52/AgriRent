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
  Navigation,
  Star,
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
import { BookingRatingWidget } from '../../components/common/StarRating'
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
      completedRentals: bookings.filter((b) => b.status === 'COMPLETED').length,
      pendingPayments: bookings.filter((b) => b.status === 'ACCEPTED').length,
      driverBookings: bookings.filter((b) => b.booking_type === 'EQUIPMENT_WITH_DRIVER').length,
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
    { label: language === 'te' ? 'డ్రైవర్ బుకింగ్‌లు' : 'Driver Bookings', count: summary.driverBookings, to: '/farmer/bookings', tone: 'bg-sky-50 border-sky-200 text-sky-900' },
    { label: language === 'te' ? 'పూర్తయిన అద్దెలు' : 'Completed Rentals', count: summary.completedRentals, to: '/farmer/bookings?status=completed', tone: 'bg-slate-50 border-slate-200 text-slate-800' },
    { label: language === 'te' ? 'పెండింగ్ చెల్లింపులు' : 'Pending Payments', count: summary.pendingPayments, to: '/farmer/payments', tone: 'bg-rose-50 border-rose-200 text-rose-900' },
  ]

  const acceptedBookings = useMemo(
    () => bookings.filter((b) => b.status === 'ACCEPTED'),
    [bookings]
  )

  const pendingBookings = useMemo(
    () => bookings.filter((b) => b.status === 'PENDING'),
    [bookings]
  )

  const unratedCompletedBookings = useMemo(
    () => bookings.filter((b) => b.status === 'COMPLETED' && !b.rating_id),
    [bookings]
  )

  const getRentalDurationDays = (startDate, endDate) => {
    if (!startDate || !endDate) return 1
    const diff = Math.ceil((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24))
    return diff > 0 ? diff : 1
  }

  const handleBookingRated = (bookingId, ratingVal, reviewText) => {
    setBookings((prev) =>
      prev.map((b) =>
        Number(b.booking_id || b.id) === Number(bookingId)
          ? { ...b, rating_id: Date.now(), farmer_rating: ratingVal, farmer_review_text: reviewText }
          : b
      )
    )
  }

  const farmerActionAlerts = useMemo(() => {
    const alerts = []
    const driverUnavailableBks = bookings.filter(
      (b) => b.driver_assignment_status === 'UNAVAILABLE_AFTER_BOOKING'
    )
    if (driverUnavailableBks.length > 0) {
      alerts.push({
        id: 'driver-unavail-action',
        priority: 'HIGH',
        title: `Driver Unavailable Action Required (#BK-${driverUnavailableBks[0].booking_id || driverUnavailableBks[0].id})`,
        message:
          'Owner reported the assigned driver became unavailable. Choose Equipment Only (without driver fee) or Cancel Booking.',
        to: '/farmer/bookings',
        ctaLabel: 'Choose Option',
      })
    }
    const payDue = bookings.filter((b) => b.status === 'ACCEPTED' && b.latest_payment_status !== 'PAYMENT_PENDING')
    if (payDue.length > 0) {
      alerts.push({
        id: 'pay-required',
        priority: 'HIGH',
        title:
          language === 'te'
            ? `${payDue.length} బుకింగ్‌కు 20% అడ్వాన్స్ చెల్లింపు అవసరం`
            : `20% Advance Payment Pending (${payDue.length})`,
        message:
          language === 'te'
            ? 'యజమాని మీ బుకింగ్‌ను ఆమోదించారు. యంత్రం తీసుకునే స్థలం చూసి 20% అడ్వాన్స్ చెల్లించండి.'
            : 'The owner accepted your booking request. Check pickup location details and submit your 20% advance payment.',
        to: `/farmer/payments?booking_id=${payDue[0].booking_id || payDue[0].id}`,
        ctaLabel: language === 'te' ? 'ఇప్పుడే చెల్లించండి' : 'Pay Advance Now',
      })
    }
    const pickupChanged = bookings.filter((b) => Boolean(b.pickup_change_pending))
    if (pickupChanged.length > 0) {
      alerts.push({
        id: 'pickup-confirm',
        priority: 'HIGH',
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
        priority: 'ACTION',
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
    if (unratedCompletedBookings.length > 0) {
      alerts.push({
        id: 'rating-pending',
        priority: 'ACTION',
        title:
          language === 'te'
            ? `${unratedCompletedBookings.length} పూర్తయిన బుకింగ్‌కు రేటింగ్ పెండింగ్‌లో ఉంది`
            : `Rating Pending for Completed Rental (${unratedCompletedBookings.length})`,
        message:
          language === 'te'
            ? 'మీ అద్దె అనుభవాన్ని 5 నక్షత్రాలలో రేట్ చేయండి.'
            : 'Rate your recently completed rental out of 5 stars below or under My Bookings.',
        to: '/farmer/bookings?status=completed',
        ctaLabel: language === 'te' ? 'రేటింగ్ ఇవ్వండి' : 'Rate Equipment',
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
  }, [bookings, unratedCompletedBookings.length, language])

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

      {/* B. Critical Farmer Accepted Booking Highlight (Part 7 Fix) */}
      {!loading && acceptedBookings.length > 0 && (
        <section className="space-y-3">
          {acceptedBookings.map((bk) => {
            const bkId = bk.booking_id || bk.id
            const totalAmt = Number(bk.total_amount || 0)
            const advAmt = Number(
              bk.advance_amount !== undefined && bk.advance_amount !== null
                ? bk.advance_amount
                : (totalAmt * 0.2).toFixed(2)
            )
            const remAmt = Math.max(0, Number((totalAmt - advAmt).toFixed(2)))
            const durationDays = getRentalDurationDays(bk.start_date, bk.end_date)
            const isPayPending = bk.latest_payment_status === 'PAYMENT_PENDING'
            const pickupSummary = [
              bk.pickup_address,
              bk.pickup_village,
              bk.pickup_mandal,
              bk.pickup_district,
            ]
              .filter(Boolean)
              .join(', ')

            return (
              <div
                key={`accepted-${bkId}`}
                className="rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-green-50 border-2 border-[#166534] p-5 sm:p-6 shadow-sm space-y-4 animate-scale-in"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-200">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-[#166534] text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </span>
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded-full bg-[#166534] text-white text-[10px] font-black uppercase tracking-wider">
                        {isPayPending
                          ? language === 'te' ? 'యజమాని నిర్ధారణ పెండింగ్' : 'PAYMENT SUBMITTED'
                          : language === 'te' ? 'చర్య అవసరం' : 'ACTION REQUIRED'}
                      </span>
                      <h2 className="text-base sm:text-lg font-black text-[#14532d] mt-0.5">
                        {language === 'te'
                          ? 'మీ బుకింగ్ ఆమోదించబడింది!'
                          : 'YOUR BOOKING HAS BEEN ACCEPTED!'}
                      </h2>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-slate-800">
                    #BK-{String(bkId).padStart(5, '0')}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  {/* Equipment image & identity */}
                  <div className="md:col-span-5 flex items-center gap-3.5">
                    <div className="w-20 h-20 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                      {bk.equipment_image ? (
                        <img
                          src={bk.equipment_image}
                          alt={bk.equipment_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Tractor className="w-9 h-9 text-[#166534]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-black text-slate-900 truncate">
                        {bk.equipment_name}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {language === 'te' ? 'యజమాని' : 'Owner'}: <strong>{bk.owner_name || 'Owner'}</strong>
                      </p>
                      <p className="text-xs text-slate-700 mt-0.5 font-semibold">
                        {formatDate(bk.start_date)} &rarr; {formatDate(bk.end_date)} ({durationDays}{' '}
                        {durationDays === 1 ? 'day' : 'days'})
                      </p>
                    </div>
                  </div>

                  {/* Financial summary */}
                  <div className="md:col-span-4 grid grid-cols-3 gap-2 text-center bg-white rounded-2xl border border-emerald-200 p-3">
                    <div>
                      <span className="text-[10px] text-slate-500 block font-semibold">Total</span>
                      <span className="text-sm font-black text-slate-900">
                        ₹{totalAmt.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="border-x border-slate-200 px-1">
                      <span className="text-[10px] text-[#166534] block font-bold">20% Advance</span>
                      <span className="text-sm font-black text-[#166534]">
                        ₹{advAmt.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block font-semibold">Remaining</span>
                      <span className="text-sm font-bold text-slate-800">
                        ₹{remAmt.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="md:col-span-3 flex flex-col gap-2">
                    {isPayPending ? (
                      <span className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold text-center">
                        <Clock className="w-4 h-4 shrink-0" />
                        <span>
                          {language === 'te'
                            ? 'చెల్లింపు పంపబడింది • నిర్ధారణ కోసం వేచి ఉంది'
                            : 'Payment Verification Pending'}
                        </span>
                      </span>
                    ) : (
                      <Link
                        to={`/farmer/payments?booking_id=${bkId}`}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs sm:text-sm font-black shadow-xs transition-colors"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>{language === 'te' ? '20% అడ్వాన్స్ చెల్లించండి' : 'Pay 20% Advance'}</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBooking(bk)
                        setIsDetailsOpen(true)
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5 text-[#166534]" />
                      <span>{language === 'te' ? 'పికప్ & వివరాలు చూడండి' : 'Pickup Location & Details'}</span>
                    </button>
                  </div>
                </div>

                {pickupSummary && (
                  <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-white/90 border border-emerald-200 text-xs text-slate-700">
                    <MapPin className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                    <span>
                      <strong>{language === 'te' ? 'పికప్ చిరునామా' : 'Pickup Location'}:</strong>{' '}
                      {pickupSummary}
                      {bk.pickup_pin_code ? ` (${bk.pickup_pin_code})` : ''}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </section>
      )}

      {/* B-PENDING: Submitted Booking Request Summary (including Assisted Booking Admin Info) */}
      {!loading && pendingBookings.length > 0 && (
        <section className="space-y-3">
          {pendingBookings.slice(0, 2).map((bk) => {
            const bkId = bk.booking_id || bk.id
            const isAssisted = bk.booking_source === 'AREA_ADMIN_ASSISTED' || Boolean(bk.assisted_by_user_id)
            return (
              <div
                key={`pending-${bkId}`}
                className="rounded-3xl bg-amber-50/70 border border-amber-300 p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-black uppercase">
                      {language === 'te' ? 'యజమాని ఆమోదం పెండింగ్' : 'PENDING OWNER APPROVAL'}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-amber-200">
                      #BK-{String(bkId).padStart(5, '0')}
                    </span>
                    {isAssisted && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#166534] text-[11px] font-bold border border-emerald-200">
                        {language === 'te' ? 'ఏరియా అడ్మిన్ సహాయ బుకింగ్' : 'Created with Area Admin Assistance'}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-black text-slate-900">
                    {language === 'te' ? 'మీ బుకింగ్ అభ్యర్థన పంపబడింది' : 'Your Booking Request Has Been Submitted'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-700">
                    <strong>{bk.equipment_name}</strong> &bull; Owner: <strong>{bk.owner_name || 'Owner'}</strong> &bull;{' '}
                    {formatDate(bk.start_date)} &rarr; {formatDate(bk.end_date)} &bull; Total:{' '}
                    <strong>₹{Number(bk.total_amount || 0).toLocaleString('en-IN')}</strong>
                  </p>
                  {isAssisted && bk.assisted_by_name && (
                    <p className="text-xs font-semibold text-[#166534]">
                      Assisting Area Admin: {bk.assisted_by_name}
                      {bk.assisted_by_phone ? ` (${bk.assisted_by_phone})` : ''}
                    </p>
                  )}
                </div>
                <Link
                  to={`/farmer/bookings?booking_id=${bkId}`}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-amber-300 text-amber-950 text-xs sm:text-sm font-bold shrink-0"
                >
                  <span>{language === 'te' ? 'బుకింగ్ చూడండి' : 'Track Booking'}</span>
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
            )
          })}
        </section>
      )}

      {/* B0. Unrated Completed Rental Experience Prompt (Part 9) */}
      {!loading && unratedCompletedBookings.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-slate-900">
            <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
            <h2 className="text-base sm:text-lg font-black">
              {language === 'te' ? 'పూర్తయిన అద్దె అనుభవాన్ని రేట్ చేయండి' : 'Rate Your Completed Rental'}
            </h2>
          </div>
          <BookingRatingWidget
            bookingId={unratedCompletedBookings[0].booking_id || unratedCompletedBookings[0].id}
            equipmentName={unratedCompletedBookings[0].equipment_name}
            isTe={language === 'te'}
            onRated={handleBookingRated}
          />
        </section>
      )}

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
