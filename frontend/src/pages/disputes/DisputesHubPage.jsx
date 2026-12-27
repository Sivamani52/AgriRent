import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Scale, RotateCcw, AlertCircle, ClipboardCheck, ShieldAlert, ArrowRight } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import paymentService from '../../services/paymentService'
import bookingService from '../../services/bookingService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import DisputeStatusBadge from '../../components/disputes/DisputeStatusBadge'
import RaiseComplaintForm from '../../components/disputes/RaiseComplaintForm'
import OwnerResponseForm from '../../components/disputes/OwnerResponseForm'
import disputeService from '../../services/disputeService'
import useLanguage from '../../hooks/useLanguage'

export default function DisputesHubPage() {
  const { user } = useAuth()
  const { language } = useLanguage()
  const isTe = language === 'te'
  const role = user?.role || 'FARMER'
  const isFarmer = role === 'FARMER'

  const [refunds, setRefunds] = useState([])
  const [bookings, setBookings] = useState([])
  const [myProblems, setMyProblems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [manualDisputeId, setManualDisputeId] = useState('')

  const fetchData = useCallback(async () => {
    const [refRes, bkRes, probRes] = await Promise.all([
      paymentService.getRefunds({ limit: 100 }).catch(() => ({ data: [] })),
      isFarmer
        ? bookingService.getFarmerBookings(user?.farmer_id || user?.farmerId).catch(() => ({ data: [] }))
        : bookingService.getOwnerBookings(user?.owner_id || user?.ownerId).catch(() => ({ data: [] })),
      disputeService.getMyProblemReports().catch(() => ({ data: [] })),
    ])

    setRefunds(Array.isArray(refRes?.data) ? refRes.data : [])
    setBookings(Array.isArray(bkRes?.data) ? bkRes.data : [])
    setMyProblems(Array.isArray(probRes?.data) ? probRes.data : [])
  }, [isFarmer, user])

  const handleRefresh = async () => {
    try {
      setLoading(true)
      setError('')
      await fetchData()
    } catch (err) {
      setError(err?.message || 'Unable to load dispute records')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.resolve()
      .then(() => {
        if (!active) return
        setLoading(true)
        setError('')
        return fetchData()
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load dispute records')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [fetchData])

  const eligibleRefundsForDispute = useMemo(
    () =>
      refunds.filter((r) =>
        ['REFUND_SUBMITTED', 'REFUND_OUTSTANDING'].includes(r.refund_status)
      ),
    [refunds]
  )

  const disputedRefunds = useMemo(
    () => refunds.filter((r) => ['REFUND_DISPUTED', 'REFUNDED'].includes(r.refund_status)),
    [refunds]
  )

  const activeReturnBookings = useMemo(
    () => bookings.filter((b) => b.status === 'IN_PROGRESS'),
    [bookings]
  )

  const disputedBookings = useMemo(
    () => bookings.filter((b) => b.status === 'DISPUTED'),
    [bookings]
  )

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-[#f0fdf4] border border-green-200 text-[#166534] rounded-xl">
              <Scale className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              {isTe ? 'సమస్య నివేదికలు & సహాయం' : isFarmer ? 'Report a Problem' : 'Reported Problems & Responses'}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            {isFarmer
              ? isTe
                ? 'యంత్రం, చెల్లింపు లేదా రీఫండ్ సమస్యలను సులభంగా నివేదించి అడ్మిన్ సమాధానాన్ని చూడండి.'
                : 'Report any equipment, payment, pickup, or refund problem, attach photos, and track Area Admin review.'
              : isTe
              ? 'మీ బుకింగ్‌లపై నమోదైన సమస్యలను చూసి సమాధానం లేదా ఆధారాలు పంపండి.'
              : 'View reported problems linked to your equipment rentals and submit supporting details or responses.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Friendly Overview Strip */}
      <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 text-xs text-[#14532d] flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          {isTe
            ? 'సమస్య నివేదిక పంపిన తర్వాత మీ స్థానిక ఏరియా అడ్మిన్ పరిశీలిస్తారు. అవసరమైతే సీనియర్ అడ్మిన్‌కు పంపబడుతుంది.'
            : 'After submitting a problem report, your Local Area Admin reviews booking and condition details and can escalate serious issues to Super Admin.'}
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading reported problems..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
          <p className="text-sm font-bold">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          {/* Farmer & Owner: Simple Report a Problem Interface */}
          <RaiseComplaintForm
            eligibleBookings={bookings}
            eligibleRefunds={eligibleRefundsForDispute}
            activeReturnBookings={activeReturnBookings}
            onSubmitted={handleRefresh}
          />

          {/* Reported Problems Tracker */}
          <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-[#1e293b]">
              {isTe ? `నమోదైన సమస్యలు (${myProblems.length})` : `My Reported Problems (${myProblems.length})`}
            </h2>

            {myProblems.length === 0 ? (
              <p className="text-xs text-[#64748b] p-4 rounded-2xl bg-slate-50 border border-dashed border-[#cbd5e1] text-center">
                {isTe ? 'ప్రస్తుతం ఎలాంటి సమస్యలు నమోదు కాలేదు.' : 'No problem reports submitted yet.'}
              </p>
            ) : (
              <div className="space-y-3">
                {myProblems.map((prob) => (
                  <div
                    key={prob.id}
                    className="p-4 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#1e293b]">
                          Case #{prob.id} &bull; Booking #{prob.booking_id}
                        </span>
                        <DisputeStatusBadge status={prob.status} size="sm" />
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-700">
                          {String(prob.dispute_category || '').replace(/_/g, ' ')}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#64748b]">
                        {new Date(prob.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="font-bold text-[#1e293b]">
                      {prob.equipment_name} &bull; Reported by {prob.raised_by_name}
                    </p>
                    <p className="text-[#475569]">{prob.dispute_reason}</p>
                    {prob.resolution_explanation && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                        <strong>Final Decision: </strong>
                        {prob.resolution_explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Disputed Bookings (Damage / Inspection Disputes) */}
          <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1e293b]">
                Rental Damage & Condition Disputes ({disputedBookings.length})
              </h2>
              <Link
                to={isFarmer ? '/farmer/inspections' : '/owner/inspections'}
                className="text-xs font-bold text-[#166534] hover:underline inline-flex items-center gap-1"
              >
                <span>All Inspections</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {disputedBookings.length === 0 ? (
              <p className="text-xs text-[#64748b] p-4 rounded-2xl bg-slate-50 border border-dashed border-[#cbd5e1] text-center">
                No rentals are currently in DISPUTED status.
              </p>
            ) : (
              <div className="space-y-3">
                {disputedBookings.map((b) => {
                  const bId = b.booking_id || b.id
                  return (
                    <div
                      key={bId}
                      className="p-4 rounded-2xl border border-red-200 bg-red-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#1e293b]">Booking #{bId}</span>
                          <DisputeStatusBadge status="DISPUTED" size="sm" />
                          <span className="text-[10px] font-bold uppercase bg-white border border-red-200 text-red-800 px-2 py-0.5 rounded">
                            EQUIPMENT_DAMAGE_DISPUTE
                          </span>
                        </div>
                        <p className="font-bold text-[#1e293b]">{b.equipment_name}</p>
                        {b.cancellation_reason && (
                          <p className="text-red-900">{b.cancellation_reason}</p>
                        )}
                      </div>

                      <Link
                        to={`${isFarmer ? '/farmer' : '/owner'}/inspections/${bId}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] shrink-0"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>View Inspection Evidence</span>
                      </Link>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Refund Disputes History */}
          <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1e293b]">
                Refund Disputes & Settlement History ({disputedRefunds.length})
              </h2>
              <Link
                to={isFarmer ? '/farmer/refunds' : '/owner/refunds'}
                className="text-xs font-bold text-[#166534] hover:underline inline-flex items-center gap-1"
              >
                <span>Open Refund Tracker</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {disputedRefunds.length === 0 ? (
              <p className="text-xs text-[#64748b] p-4 rounded-2xl bg-slate-50 border border-dashed border-[#cbd5e1] text-center">
                No refund disputes or completed refund settlements found.
              </p>
            ) : (
              <div className="space-y-3">
                {disputedRefunds.map((r) => (
                  <div
                    key={r.payment_id}
                    className="p-4 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#1e293b]">
                          Payment #{r.payment_id} &bull; Booking #{r.booking_id}
                        </span>
                        <DisputeStatusBadge status={r.refund_status} size="sm" />
                      </div>
                      <p className="font-bold text-[#1e293b]">
                        {r.equipment_name} &bull; ₹{Number(r.amount || 0).toLocaleString('en-IN')}
                      </p>
                      {r.refund_transaction_id && (
                        <p className="text-[11px] text-[#64748b]">
                          Refund Reference: <span className="font-mono font-semibold">{r.refund_transaction_id}</span>
                        </p>
                      )}
                    </div>

                    <Link
                      to={isFarmer ? '/farmer/refunds' : '/owner/refunds'}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#e2e8f0] bg-white hover:bg-slate-50 text-xs font-bold text-[#1e293b] shrink-0"
                    >
                      <span>Manage in Refunds</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#166534]" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Direct Dispute Evidence Upload (via Case ID from Email Notification) */}
          <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-6 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#1e293b]">
                Attach Supporting Evidence to an Active Dispute Case
              </h2>
              <p className="text-xs text-[#64748b] mt-0.5">
                If you received a Dispute ID from your Brevo email notification, enter it below to attach images, videos, or PDF receipts directly to the investigation dossier.
              </p>
            </div>

            <div className="max-w-xs space-y-1">
              <label htmlFor="manual-dispute-id" className="block text-xs font-bold text-[#1e293b]">
                Dispute Case ID
              </label>
              <input
                id="manual-dispute-id"
                type="number"
                min="1"
                value={manualDisputeId}
                onChange={(e) => setManualDisputeId(e.target.value)}
                placeholder="e.g. 12"
                className="w-full p-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]"
              />
            </div>

            {Number(manualDisputeId) > 0 && (
              <OwnerResponseForm
                disputeId={Number(manualDisputeId)}
                canRecordOwnerExplanation={false}
                canUploadEvidence={true}
                onUpdated={handleRefresh}
              />
            )}
          </div>
        </>
      )}
    </div>
  )
}
