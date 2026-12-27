import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Tractor,
  PlusCircle,
  Inbox,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Layers,
  AlertTriangle,
  RotateCcw,
  ChevronRight,
  User,
  Wallet,
  ClipboardCheck,
  History,
  HelpCircle,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import useLanguage from '../../hooks/useLanguage'
import equipmentService from '../../services/equipmentService'
import bookingService from '../../services/bookingService'
import BookingActionModal from '../../components/owner/BookingActionModal'
import OwnerBookingDetailsModal from '../../components/owner/OwnerBookingDetailsModal'
import SpeakButton from '../../components/common/SpeakButton'
import LocalAreaAdminCard from '../../components/common/LocalAreaAdminCard'
import DashboardImportantUpdates from '../../components/notifications/DashboardImportantUpdates'
import { getFriendlyBookingStatus } from '../../i18n/statusLabels'

export default function OwnerDashboard() {
  const { user } = useAuth()
  const { language, t } = useLanguage()

  const ownerId = user?.owner_id || user?.ownerId
  const ownerName = user?.full_name || user?.fullName || (language === 'te' ? 'యంత్ర యజమాని' : 'Equipment Owner')
  const isVerifiedOwner = (user?.verification_status || user?.verificationStatus) === 'VERIFIED'

  const [equipmentList, setEquipmentList] = useState([])
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(Boolean(ownerId))
  const [error, setError] = useState(null)

  // Modals
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [actionModal, setActionModal] = useState({ isOpen: false, booking: null, type: 'ACCEPT' })

  useEffect(() => {
    let isMounted = true
    if (!ownerId) {
      return
    }

    Promise.all([
      equipmentService.getEquipmentByOwner(ownerId),
      bookingService.getOwnerBookings(ownerId),
    ])
      .then(([eqRes, bkRes]) => {
        if (isMounted) {
          if (eqRes?.success && Array.isArray(eqRes.data)) {
            setEquipmentList(eqRes.data)
          } else {
            setEquipmentList([])
          }

          if (bkRes?.success && Array.isArray(bkRes.data)) {
            setBookings(bkRes.data)
          } else {
            setBookings([])
          }
          setLoading(false)
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Failed to load owner dashboard data:', err)
          setError(err.message || 'Unable to load dashboard data')
          setLoading(false)
        }
      })

  return () => {
      isMounted = false
    }
  }, [ownerId])

  const handleRetry = async () => {
    if (!ownerId) return
    setLoading(true)
    setError(null)
    try {
      const [eqRes, bkRes] = await Promise.all([
        equipmentService.getEquipmentByOwner(ownerId),
        bookingService.getOwnerBookings(ownerId),
      ])
      if (eqRes?.success && Array.isArray(eqRes.data)) setEquipmentList(eqRes.data)
      if (bkRes?.success && Array.isArray(bkRes.data)) setBookings(bkRes.data)
    } catch (err) {
      console.error('Retry error:', err)
      setError(err.message || 'Unable to load dashboard data')
    } finally {
      setLoading(false)
    }
  }

  // Derived metrics from actual backend data
  const metrics = useMemo(() => {
    const totalEquipment = equipmentList.length
    const availableEquipment = equipmentList.filter((e) => e.status === 'AVAILABLE').length
    const bookedOrInUse = equipmentList.filter((e) => ['BOOKED', 'IN_USE'].includes(e.status)).length
    const pendingVerification = equipmentList.filter((e) => e.verification_status === 'PENDING').length
    const pendingRequests = bookings.filter((b) => b.status === 'PENDING').length

    return {
      totalEquipment,
      availableEquipment,
      bookedOrInUse,
      pendingVerification,
      pendingRequests,
    }
  }, [equipmentList, bookings])

  // Recent 5 booking requests/activity
  const recentBookings = useMemo(() => {
    return [...bookings].slice(0, 5)
  }, [bookings])

  const handleBookingActionComplete = (bookingId, newStatus) => {
    setBookings((prev) =>
      prev.map((b) =>
        (b.booking_id || b.id) === Number(bookingId) ? { ...b, status: newStatus } : b
      )
    )
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A'
    return new Date(dateStr).toLocaleDateString(language === 'te' ? 'te-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const quickActions = [
    {
      title: t('owner.card.addEquipment'),
      desc: t('owner.card.addEquipmentDesc'),
      to: '/owner/equipment/new',
      icon: PlusCircle,
      tone: 'bg-emerald-50 text-[#166534] border-emerald-200 hover:border-[#166534]',
    },
    {
      title: t('owner.card.myEquipment'),
      desc: t('owner.card.myEquipmentDesc'),
      to: '/owner/equipment',
      icon: Tractor,
      tone: 'bg-white text-slate-900 border-slate-200 hover:border-emerald-400',
    },
    {
      title: t('owner.card.requests'),
      desc: t('owner.card.requestsDesc'),
      to: '/owner/bookings?tab=requests',
      icon: Inbox,
      badge: metrics.pendingRequests > 0 ? metrics.pendingRequests : null,
      tone: 'bg-amber-50/70 text-amber-950 border-amber-200 hover:border-amber-400',
    },
    {
      title: t('owner.card.payments'),
      desc: t('owner.card.paymentsDesc'),
      to: '/owner/payments',
      icon: Wallet,
      tone: 'bg-white text-slate-900 border-slate-200 hover:border-emerald-400',
    },
    {
      title: t('owner.card.inspections'),
      desc: t('owner.card.inspectionsDesc'),
      to: '/owner/inspections',
      icon: ClipboardCheck,
      tone: 'bg-white text-slate-900 border-slate-200 hover:border-emerald-400',
    },
    {
      title: t('owner.card.history'),
      desc: t('owner.card.historyDesc'),
      to: '/owner/bookings?tab=completed',
      icon: History,
      tone: 'bg-white text-slate-900 border-slate-200 hover:border-emerald-400',
    },
    {
      title: t('owner.card.help'),
      desc: t('owner.card.helpDesc'),
      to: '/help',
      icon: HelpCircle,
      tone: 'bg-white text-slate-900 border-slate-200 hover:border-emerald-400',
    },
  ]

  const speechSummary = `${t('common.welcome', { name: ownerName })}. ${t('owner.dash.subtitle')} ${
    metrics.pendingRequests > 0 ? t('owner.dash.pendingAlert', { count: metrics.pendingRequests }) : ''
  }`

  const ownerActionAlerts = useMemo(() => {
    const alerts = []
    if (metrics.pendingRequests > 0) {
      alerts.push({
        id: 'owner-req',
        priority: 'ACTION',
        title:
          language === 'te'
            ? `${metrics.pendingRequests} కొత్త బుకింగ్ అభ్యర్థన(లు) ఉన్నాయి`
            : `${metrics.pendingRequests} Farmer Booking Request(s) Waiting`,
        message:
          language === 'te'
            ? 'రైతు మీ యంత్రాన్ని బుక్ చేయడానికి అభ్యర్థించారు. దయచేసి ఆమోదించండి లేదా తిరస్కరించండి.'
            : 'A farmer requested your machinery. Accept or decline quickly so they can proceed with advance payment.',
        to: '/owner/bookings?tab=requests',
        ctaLabel: language === 'te' ? 'అభ్యర్థనలు చూడండి' : 'Review Requests',
      })
    }
    const awaitingHandover = bookings.filter((b) => b.status === 'CONFIRMED')
    if (awaitingHandover.length > 0) {
      alerts.push({
        id: 'owner-handover',
        priority: 'SUCCESS',
        title:
          language === 'te'
            ? `${awaitingHandover.length} అప్పగింత తనిఖీ సిద్ధంగా ఉంది`
            : `Prepare Equipment Condition Check & Handover (${awaitingHandover.length})`,
        message:
          language === 'te'
            ? 'చెల్లింపు ఖరారైంది! రైతుకు యంత్రం ఇచ్చే ముందు పరిస్థితి తనిఖీని పూర్తి చేయండి.'
            : 'Advance payment confirmed! Complete Check Before Giving Equipment to start the rental.',
        to: '/owner/inspections',
        ctaLabel: language === 'te' ? 'తనిఖీ ప్రారంభించండి' : 'Start Check',
      })
    }
    return alerts
  }, [metrics.pendingRequests, bookings, language])

  return (
    <div className="space-y-6 text-left animate-slide-up">
      {/* 1. Simple Welcome Banner */}
      <div className="bg-gradient-to-br from-[#166534] to-[#14532d] rounded-3xl p-5 sm:p-7 text-white shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/15 text-xs font-bold text-green-50">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-green-300" />
                {isVerifiedOwner
                  ? language === 'te' ? 'ధృవీకరించిన యజమాని' : 'Verified Owner'
                  : language === 'te' ? 'యంత్ర యజమాని' : 'Equipment Owner'}
              </span>
              <SpeakButton text={speechSummary} size="sm" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {t('common.welcome', { name: ownerName })}
            </h1>
            <p className="text-sm text-green-50/90 max-w-2xl leading-relaxed">
              {t('owner.dash.subtitle')}
            </p>
          </div>

          <Link
            to="/owner/equipment/new"
            className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#22c55e] hover:bg-green-400 text-[#14532d] text-base font-black shadow-sm transition-colors shrink-0"
          >
            <PlusCircle className="w-5 h-5" />
            <span>{t('owner.card.addEquipment')}</span>
          </Link>
        </div>
      </div>

      {/* Pending Requests Priority Alert */}
      {!loading && metrics.pendingRequests > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-200/80 text-amber-900 flex items-center justify-center shrink-0">
              <Inbox className="w-5 h-5" />
            </div>
            <div>
              <p className="text-base font-extrabold text-amber-950">
                {t('owner.dash.pendingAlert', { count: metrics.pendingRequests })}
              </p>
              <p className="text-sm text-amber-800 mt-0.5">
                {language === 'te'
                  ? 'దయచేసి రైతుల అభ్యర్థనలను త్వరగా పరిశీలించి ఆమోదించండి లేదా తిరస్కరించండి.'
                  : 'Please accept or reject farmer booking requests quickly so farmers can plan their work.'}
              </p>
            </div>
          </div>
          <Link
            to="/owner/bookings?tab=requests"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold shrink-0 transition-colors"
          >
            <span>{t('owner.dash.reviewNow')}</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
          <p className="text-sm font-bold text-red-900">{error}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-bold"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t('common.retry')}</span>
          </button>
        </div>
      )}

      {/* 2A. Important Updates & Next Actions */}
      <DashboardImportantUpdates role="OWNER" actionAlerts={ownerActionAlerts} />

      {/* 2B. Your Local Area Admin Card */}
      <LocalAreaAdminCard userRole="OWNER" />

      {/* 3. Simple Summary Numbers (5 clear cards instead of cramped row) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>{t('owner.stat.total')}</span>
            <Layers className="w-4 h-4 text-slate-500" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
            {loading ? '—' : metrics.totalEquipment}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
            <span>{t('owner.stat.available')}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-[#166534] mt-1.5">
            {loading ? '—' : metrics.availableEquipment}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700">
            <span>{t('owner.stat.pendingApproval')}</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-700 mt-1.5">
            {loading ? '—' : metrics.pendingVerification}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-blue-700">
            <span>{t('owner.stat.inUse')}</span>
            <Tractor className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-blue-700 mt-1.5">
            {loading ? '—' : metrics.bookedOrInUse}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-xs font-semibold text-rose-700">
            <span>{t('owner.stat.requests')}</span>
            <Inbox className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-rose-700 mt-1.5">
            {loading ? '—' : metrics.pendingRequests}
          </p>
        </div>
      </div>

      {/* 3. Large Owner Action Cards (Section 6) */}
      <div>
        <h2 className="text-lg font-extrabold text-slate-900 mb-3">
          {t('owner.dash.actionsHeading')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {quickActions.map((card) => {
            const Icon = card.icon
            return (
              <Link
                key={card.title}
                to={card.to}
                className={`p-4 sm:p-5 rounded-2xl border transition-all flex items-start gap-3.5 shadow-2xs hover:shadow-sm ${card.tone}`}
              >
                <div className="w-11 h-11 rounded-2xl bg-white/80 border border-slate-200 flex items-center justify-center shrink-0 text-[#166534]">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 truncate">{card.title}</h3>
                    {card.badge && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-xs font-black">
                        {card.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 mt-0.5 leading-snug">{card.desc}</p>
                </div>
              </Link>
            )
          })}
        </div>
      </div>

      {/* 4. Recent Booking Activity */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-[#166534]" />
            <span>{t('owner.card.requests')}</span>
          </h2>
          <Link
            to="/owner/bookings"
            className="text-sm font-bold text-[#166534] hover:underline flex items-center gap-1"
          >
            <span>{t('common.viewAll')}</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-20 bg-slate-100 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : recentBookings.length === 0 ? (
          <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
            <CalendarCheck className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-base font-bold text-slate-800">
              {language === 'te' ? 'ఇంకా బుకింగ్ అభ్యర్థనలు లేవు' : 'No booking requests yet'}
            </p>
            <p className="text-sm text-slate-500">
              {language === 'te'
                ? 'రైతులు మీ యంత్రాన్ని బుక్ చేసినప్పుడు వివరాలు ఇక్కడ కనిపిస్తాయి.'
                : 'When farmers request your equipment, you can accept or review them right here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentBookings.map((b) => {
              const id = b.booking_id || b.id
              const isPending = b.status === 'PENDING'
              return (
                <div
                  key={id}
                  className="p-4 rounded-2xl border border-slate-200 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                        #BK-{String(id).padStart(5, '0')}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-[#166534] border border-emerald-200">
                        {getFriendlyBookingStatus(b.status, language).label}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 truncate">
                      {b.equipment_name || 'Agricultural Equipment'}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-4 h-4 text-slate-400" />
                        {b.farmer_name || 'Farmer'}
                      </span>
                      <span>
                        {formatDate(b.start_date)} → {formatDate(b.end_date)}
                      </span>
                      <span className="font-bold text-slate-900">
                        ₹{Number(b.total_amount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBooking(b)
                        setIsDetailsOpen(true)
                      }}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition-colors"
                    >
                      {language === 'te' ? 'వివరాలు' : 'Details'}
                    </button>

                    {isPending && (
                      <>
                        <button
                          type="button"
                          onClick={() => setActionModal({ isOpen: true, booking: b, type: 'REJECT' })}
                          className="px-3.5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-sm font-bold transition-colors"
                        >
                          {language === 'te' ? 'తిరస్కరించండి' : 'Reject Booking'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActionModal({ isOpen: true, booking: b, type: 'ACCEPT' })}
                          className="px-3.5 py-2.5 rounded-xl bg-[#166534] hover:bg-emerald-900 text-white text-sm font-bold transition-colors"
                        >
                          {language === 'te' ? 'ఆమోదించండి' : 'Accept Booking'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Modals preserved */}
      {selectedBooking && (
        <OwnerBookingDetailsModal
          booking={selectedBooking}
          isOpen={isDetailsOpen}
          onClose={() => {
            setIsDetailsOpen(false)
            setSelectedBooking(null)
          }}
          onAcceptClick={(b) => setActionModal({ isOpen: true, booking: b, type: 'ACCEPT' })}
          onRejectClick={(b) => setActionModal({ isOpen: true, booking: b, type: 'REJECT' })}
        />
      )}

      {actionModal.isOpen && (
        <BookingActionModal
          booking={actionModal.booking}
          actionType={actionModal.type}
          isOpen={actionModal.isOpen}
          onClose={() => setActionModal({ isOpen: false, booking: null, type: 'ACCEPT' })}
          onSuccess={handleBookingActionComplete}
        />
      )}
    </div>
  )
}
