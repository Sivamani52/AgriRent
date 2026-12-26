import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  CreditCard,
  Check,
  X,
  Search,
  RotateCcw,
  AlertCircle,
  Clock,
  CheckCircle2,
} from 'lucide-react'
import toast from 'react-hot-toast'
import paymentService from '../../services/paymentService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Modal from '../../components/common/Modal'
import PaymentStatsCards from '../../components/payments/PaymentStatsCards'
import { PaymentStatusBadge, RefundStatusBadge } from '../../components/payments/PaymentStatusBadge'

const STATUS_TABS = [
  { key: 'ALL', label: 'All Submissions' },
  { key: 'PAYMENT_PENDING', label: 'Awaiting Verification' },
  { key: 'PAYMENT_VERIFIED', label: 'Verified' },
  { key: 'PAYMENT_REJECTED', label: 'Rejected' },
]

export default function OwnerPayments() {
  const [payments, setPayments] = useState([])
  const [refunds, setRefunds] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // Verify / Reject Confirmation Modal
  const [actionTarget, setActionTarget] = useState(null)
  const [actionMode, setActionMode] = useState('VERIFY') // 'VERIFY' | 'REJECT'
  const [rejectReason, setRejectReason] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)

  useEffect(() => {
    let isMounted = true

    Promise.all([
      paymentService.getOwnerPayments({ limit: 100 }).catch(() => ({ data: [] })),
      paymentService.getRefunds({ limit: 100 }).catch(() => ({ data: [] })),
    ])
      .then(([payRes, refRes]) => {
        if (!isMounted) return
        setPayments(Array.isArray(payRes?.data) ? payRes.data : [])
        setRefunds(Array.isArray(refRes?.data) ? refRes.data : [])
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load owner payments:', err)
        setError(err?.message || 'Unable to fetch owner payment submissions.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (statusFilter !== 'ALL' && p.payment_status !== statusFilter) return false
      if (startDate) {
        const sub = p.submitted_at ? new Date(p.submitted_at).toISOString().split('T')[0] : ''
        if (sub && sub < startDate) return false
      }
      if (endDate) {
        const sub = p.submitted_at ? new Date(p.submitted_at).toISOString().split('T')[0] : ''
        if (sub && sub > endDate) return false
      }
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase()
        const match =
          p.transaction_id?.toLowerCase().includes(term) ||
          p.farmer_name?.toLowerCase().includes(term) ||
          p.equipment_name?.toLowerCase().includes(term) ||
          String(p.booking_id).includes(term) ||
          String(p.payment_id).includes(term)
        if (!match) return false
      }
      return true
    })
  }, [payments, statusFilter, startDate, endDate, searchTerm])

  const handleConfirmAction = async (e) => {
    e.preventDefault()
    if (!actionTarget) return

    if (actionMode === 'REJECT' && !rejectReason.trim()) {
      toast.error('Please enter a reason for rejecting this payment.')
      return
    }

    try {
      setIsProcessing(true)
      const res =
        actionMode === 'VERIFY'
          ? await paymentService.verifyPayment(actionTarget.payment_id)
          : await paymentService.rejectPayment(actionTarget.payment_id, rejectReason.trim())

      if (res?.success) {
        toast.success(
          actionMode === 'VERIFY'
            ? `Payment #${actionTarget.payment_id} verified! Booking #BK-${actionTarget.booking_id} is now CONFIRMED.`
            : `Payment #${actionTarget.payment_id} rejected. A 24-hour refund window has been initiated.`
        )
        setActionTarget(null)
        setRejectReason('')
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Payment verification update failed.')
      }
    } catch (err) {
      console.error('Owner payment verification error:', err)
      toast.error(err?.message || 'Unable to process payment decision.')
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
            Advance Payment Verification
          </h1>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Verify 20% advance payment references submitted by farmers before releasing machinery reservations.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/owner/refunds"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs font-bold hover:bg-green-100"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Manage Refunds ({refunds.length})</span>
          </Link>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Dashboard Metrics */}
      <PaymentStatsCards payments={payments} refunds={refunds} />

      {/* SLA Notice */}
      <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
        <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Verification Window Policy:</strong> Owners have a standard <strong>2-hour</strong> window (plus a <strong>12-hour</strong> warning grace period) to verify or reject submitted advance payments after checking their bank/UPI statement. Unverified payments past the grace period are auto-rejected with a mandatory refund.
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#e2e8f0] scrollbar-none">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setStatusFilter(t.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
              statusFilter === t.key
                ? 'bg-[#166534] text-white'
                : 'bg-white text-[#64748b] border border-[#e2e8f0] hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Search & Date Range */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Txn ID, farmer, equipment, booking..."
            className="w-full pl-9 pr-8 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none"
        />
      </div>

      {/* Table */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading farmer advance payment submissions..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : filteredPayments.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
          <CreditCard className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1e293b]">No payment submissions found</p>
          <p className="text-xs text-[#64748b]">
            When farmers submit their 20% advance payment references for your accepted bookings, they will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs overflow-hidden">
          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-[#e2e8f0]">
            {filteredPayments.map((p) => (
              <div key={`om-${p.payment_id}`} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#1e293b]">
                    Payment #{p.payment_id} &bull; #BK-{p.booking_id}
                  </span>
                  <PaymentStatusBadge status={p.payment_status} />
                </div>
                <p className="font-bold text-[#1e293b]">{p.equipment_name}</p>
                <p className="text-[#64748b]">{p.farmer_name} ({p.farmer_phone})</p>
                <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <span className="font-mono text-[11px] text-[#166534] font-bold truncate max-w-[170px]">
                    {p.payment_method}: {p.transaction_id}
                  </span>
                  <span className="font-black text-sm text-[#166534]">
                    ₹{Number(p.amount || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                {p.payment_status === 'PAYMENT_PENDING' && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActionTarget(p)
                        setActionMode('VERIFY')
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d]"
                    >
                      <Check className="w-4 h-4" />
                      <span>Verify</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionTarget(p)
                        setActionMode('REJECT')
                        setRejectReason('')
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold hover:bg-red-100"
                    >
                      <X className="w-4 h-4" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                  <th className="py-3.5 px-4 sm:px-5">Payment & Booking</th>
                  <th className="py-3.5 px-4">Farmer & Equipment</th>
                  <th className="py-3.5 px-4">Method & Txn ID</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Submitted / Deadline</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 sm:px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {filteredPayments.map((p) => (
                  <tr key={p.payment_id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4 sm:px-5">
                      <p className="font-bold text-[#1e293b]">Payment #{p.payment_id}</p>
                      <p className="text-[11px] text-[#64748b]">Booking #BK-{p.booking_id}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1e293b]">{p.equipment_name}</p>
                      <p className="text-[11px] text-[#64748b]">
                        {p.farmer_name} ({p.farmer_phone})
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-[#1e293b] block">{p.payment_method}</span>
                      <span className="font-mono text-[11px] text-[#166534] font-semibold">
                        {p.transaction_id}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#166534] whitespace-nowrap">
                      ₹{Number(p.amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-[#64748b] whitespace-nowrap">
                      <p>{p.submitted_at ? new Date(p.submitted_at).toLocaleString() : 'N/A'}</p>
                      {p.payment_status === 'PAYMENT_PENDING' && p.verification_deadline && (
                        <p className="text-[10px] text-amber-800 font-semibold">
                          Due: {new Date(p.verification_deadline).toLocaleTimeString()}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 space-y-1">
                      <PaymentStatusBadge status={p.payment_status} />
                      {p.refund_status && p.refund_status !== 'NOT_REQUIRED' && (
                        <div>
                          <RefundStatusBadge status={p.refund_status} />
                        </div>
                      )}
                      {p.rejection_reason && (
                        <p className="text-[10px] text-red-700 max-w-[180px]">
                          {p.rejection_reason}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 sm:px-5 text-right">
                      {p.payment_status === 'PAYMENT_PENDING' ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setActionTarget(p)
                              setActionMode('VERIFY')
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#166534] text-white font-bold hover:bg-[#14532d] cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Verify</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActionTarget(p)
                              setActionMode('REJECT')
                              setRejectReason('')
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 font-bold hover:bg-red-100 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : p.refund_status === 'REFUND_REQUIRED' ? (
                        <Link
                          to="/owner/refunds"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-bold hover:bg-amber-100"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Process Refund</span>
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#64748b]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#22c55e]" />
                          <span>Reviewed</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confirm Verify / Reject Modal */}
      <Modal
        isOpen={Boolean(actionTarget)}
        onClose={() => !isProcessing && setActionTarget(null)}
        title={
          actionTarget
            ? `${actionMode === 'VERIFY' ? 'Verify' : 'Reject'} Advance Payment #${actionTarget.payment_id}`
            : ''
        }
        size="sm"
      >
        {actionTarget && (
          <form onSubmit={handleConfirmAction} className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1">
              <p className="font-bold text-[#1e293b]">
                Booking #BK-{actionTarget.booking_id} &bull; {actionTarget.equipment_name}
              </p>
              <p className="text-[#64748b]">
                Farmer: {actionTarget.farmer_name} &bull; Method: {actionTarget.payment_method}
              </p>
              <p className="font-bold text-[#166534]">
                Amount: ₹{Number(actionTarget.amount || 0).toLocaleString('en-IN')} &bull; Txn:{' '}
                <span className="font-mono">{actionTarget.transaction_id}</span>
              </p>
            </div>

            {actionMode === 'VERIFY' ? (
              <p className="text-[#64748b] leading-relaxed">
                Confirm that you have verified receipt of{' '}
                <strong>₹{Number(actionTarget.amount || 0).toLocaleString('en-IN')}</strong> in your bank/UPI account. Verifying will confirm the booking and mark your equipment as BOOKED.
              </p>
            ) : (
              <div className="space-y-1.5">
                <p className="text-red-800 leading-relaxed">
                  Rejecting this payment cancels the booking and opens a mandatory <strong>24-hour refund window</strong> if a transfer was partially received.
                </p>
                <label className="block font-bold text-[#1e293b]">Rejection Reason *</label>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Explain why the payment could not be verified (e.g., Transaction ID not found, incorrect amount)..."
                  className="w-full p-2.5 rounded-xl border border-[#e2e8f0] focus:ring-2 focus:ring-red-500 focus:outline-none"
                  required
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setActionTarget(null)}
                className="px-4 py-2 rounded-xl font-semibold text-[#64748b] hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isProcessing || (actionMode === 'REJECT' && !rejectReason.trim())}
                className={`px-4 py-2 rounded-xl text-white font-bold cursor-pointer disabled:opacity-50 ${
                  actionMode === 'VERIFY'
                    ? 'bg-[#166534] hover:bg-[#14532d]'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {isProcessing
                  ? 'Processing...'
                  : actionMode === 'VERIFY'
                  ? 'Confirm & Verify Payment'
                  : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
