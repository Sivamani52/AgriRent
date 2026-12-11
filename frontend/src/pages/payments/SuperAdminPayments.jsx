import { useState, useEffect, useMemo } from 'react'
import {
  CreditCard,
  Search,
  RotateCcw,
  AlertCircle,
  Scale,
  X,
} from 'lucide-react'
import paymentService from '../../services/paymentService'
import superAdminService from '../../services/superAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'
import PaymentStatsCards from '../../components/payments/PaymentStatsCards'
import { PaymentStatusBadge, RefundStatusBadge } from '../../components/payments/PaymentStatusBadge'
import RefundWorkflowTracker from '../../components/payments/RefundWorkflowTracker'
import DisputeDossierModal from '../../components/super-admin/DisputeDossierModal'

export default function SuperAdminPayments() {
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  const [payments, setPayments] = useState([])
  const [refunds, setRefunds] = useState([])
  const [disputes, setDisputes] = useState([])
  const [locations, setLocations] = useState([])

  // Active Tab
  const [activeTab, setActiveTab] = useState('PAYMENTS') // PAYMENTS | REFUNDS | ESCALATIONS

  // Filters
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('ALL')
  const [refundStatusFilter, setRefundStatusFilter] = useState('ALL')
  const [methodFilter, setMethodFilter] = useState('ALL')
  const [locationFilter, setLocationFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  // Dossier modal for refund escalations
  const [activeDossierId, setActiveDossierId] = useState(null)

  useEffect(() => {
    let isMounted = true

    Promise.all([
      paymentService.getAdminPaymentsSnapshot('SUPER_ADMIN'),
      superAdminService.getLocations({ limit: 200 }).catch(() => ({ data: [] })),
    ])
      .then(([snap, locRes]) => {
        if (!isMounted) return
        setPayments(snap.payments || [])
        setRefunds(snap.refunds || [])
        setDisputes(snap.disputes || [])
        setLocations(Array.isArray(locRes?.data) ? locRes.data : [])
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load Super Admin payments:', err)
        setError(err?.message || 'Unable to fetch platform payment and refund data.')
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

  const locationMap = useMemo(() => {
    const map = new Map()
    locations.forEach((l) => map.set(Number(l.id), l))
    return map
  }, [locations])

  const formatLocation = (locId) => {
    if (!locId) return 'N/A'
    const loc = locationMap.get(Number(locId))
    if (!loc) return `Location #${locId}`
    return [loc.mandal, loc.district].filter(Boolean).join(', ')
  }

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (paymentStatusFilter !== 'ALL' && p.payment_status !== paymentStatusFilter) return false
      if (refundStatusFilter !== 'ALL' && (p.refund_status || 'NOT_REQUIRED') !== refundStatusFilter)
        return false
      if (methodFilter !== 'ALL' && p.payment_method !== methodFilter) return false
      if (locationFilter && String(p.equipment_location_id) !== String(locationFilter))
        return false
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
          p.refund_transaction_id?.toLowerCase().includes(term) ||
          p.equipment_name?.toLowerCase().includes(term) ||
          p.farmer_name?.toLowerCase().includes(term) ||
          p.owner_name?.toLowerCase().includes(term) ||
          String(p.booking_id).includes(term) ||
          String(p.payment_id).includes(term)
        if (!match) return false
      }
      return true
    })
  }, [
    payments,
    paymentStatusFilter,
    refundStatusFilter,
    methodFilter,
    locationFilter,
    startDate,
    endDate,
    searchTerm,
  ])

  const refundDisputes = useMemo(() => {
    return disputes.filter(
      (d) =>
        d.disputeCategory?.includes('REFUND') ||
        d.status === 'ESCALATED_TO_SUPER_ADMIN' ||
        d.refund?.refundStatus !== 'NOT_REQUIRED'
    )
  }, [disputes])

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Platform Payment & Refund Governance
            </h1>
            <Badge variant="success" size="sm">
              Platform-Wide
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Monitor advance payments across all regions, audit refund transactions, and adjudicate refund escalations.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 shadow-2xs shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Aggregating platform payment and refund records..." />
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
      ) : (
        <>
          <PaymentStatsCards payments={payments} refunds={refunds} />

          {/* Section Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#e2e8f0]">
            <button
              type="button"
              onClick={() => setActiveTab('PAYMENTS')}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                activeTab === 'PAYMENTS'
                  ? 'bg-[#166534] text-white'
                  : 'bg-white text-[#64748b] border border-[#e2e8f0]'
              }`}
            >
              All Payments ({payments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('REFUNDS')}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                activeTab === 'REFUNDS'
                  ? 'bg-[#166534] text-white'
                  : 'bg-white text-[#64748b] border border-[#e2e8f0]'
              }`}
            >
              Refund Tracking ({refunds.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ESCALATIONS')}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                activeTab === 'ESCALATIONS'
                  ? 'bg-[#166534] text-white'
                  : 'bg-white text-[#64748b] border border-[#e2e8f0]'
              }`}
            >
              Refund Escalations & Disputes ({refundDisputes.length})
            </button>
          </div>

          {activeTab === 'PAYMENTS' && (
            <div className="space-y-4">
              {/* Rich Multi-Filter Grid */}
              <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Txn ID, equipment, user..."
                    className="w-full pl-9 pr-7 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] focus:ring-2 focus:ring-[#166534] focus:outline-none"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <select
                  value={paymentStatusFilter}
                  onChange={(e) => setPaymentStatusFilter(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] font-semibold"
                >
                  <option value="ALL">All Payment Status</option>
                  <option value="PAYMENT_PENDING">Pending</option>
                  <option value="PAYMENT_VERIFIED">Verified</option>
                  <option value="PAYMENT_REJECTED">Rejected</option>
                  <option value="REFUNDED">Refunded</option>
                </select>

                <select
                  value={refundStatusFilter}
                  onChange={(e) => setRefundStatusFilter(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] font-semibold"
                >
                  <option value="ALL">All Refund Status</option>
                  <option value="NOT_REQUIRED">Not Required</option>
                  <option value="REFUND_REQUIRED">Refund Required</option>
                  <option value="REFUND_SUBMITTED">Refund Submitted</option>
                  <option value="REFUNDED">Refunded</option>
                  <option value="REFUND_OUTSTANDING">Overdue</option>
                  <option value="REFUND_DISPUTED">Disputed</option>
                </select>

                <select
                  value={methodFilter}
                  onChange={(e) => setMethodFilter(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] font-semibold"
                >
                  <option value="ALL">All Methods</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                </select>

                <select
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] font-semibold"
                >
                  <option value="">All Locations</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {[loc.mandal, loc.district].filter(Boolean).join(', ')}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    title="From date"
                    className="w-1/2 px-2 py-2.5 text-[11px] rounded-xl border border-[#e2e8f0] bg-[#f8fafc]"
                  />
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    title="To date"
                    className="w-1/2 px-2 py-2.5 text-[11px] rounded-xl border border-[#e2e8f0] bg-[#f8fafc]"
                  />
                </div>
              </div>

              {/* Payments Table */}
              {filteredPayments.length === 0 ? (
                <div className="p-10 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b]">
                  <CreditCard className="w-9 h-9 text-[#94a3b8] mx-auto mb-2" />
                  <p className="text-sm font-bold text-[#1e293b]">No platform payments matched</p>
                </div>
              ) : (
                <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                          <th className="py-3.5 px-4">Payment & Booking</th>
                          <th className="py-3.5 px-4">Equipment & Location</th>
                          <th className="py-3.5 px-4">Farmer & Owner</th>
                          <th className="py-3.5 px-4">Method & Txn ID</th>
                          <th className="py-3.5 px-4">Amount</th>
                          <th className="py-3.5 px-4">Payment</th>
                          <th className="py-3.5 px-4">Refund</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e2e8f0]">
                        {filteredPayments.map((p) => (
                          <tr key={p.payment_id} className="hover:bg-slate-50/60">
                            <td className="py-3.5 px-4">
                              <p className="font-bold text-[#1e293b]">#{p.payment_id}</p>
                              <p className="text-[11px] text-[#64748b]">
                                Booking #BK-{p.booking_id}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-[#1e293b]">{p.equipment_name}</p>
                              <p className="text-[11px] text-[#64748b]">
                                {formatLocation(p.equipment_location_id)}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="text-[#1e293b]">F: {p.farmer_name}</p>
                              <p className="text-[11px] text-[#64748b]">O: {p.owner_name}</p>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="font-bold block">{p.payment_method || 'N/A'}</span>
                              <span className="font-mono text-[11px] text-[#64748b]">
                                {p.transaction_id || 'N/A'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-bold text-[#166534] whitespace-nowrap">
                              ₹{Number(p.amount || 0).toLocaleString('en-IN')}
                            </td>
                            <td className="py-3.5 px-4">
                              <PaymentStatusBadge status={p.payment_status} />
                            </td>
                            <td className="py-3.5 px-4">
                              <RefundStatusBadge status={p.refund_status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'REFUNDS' && (
            <RefundWorkflowTracker
              refunds={refunds}
              userRole="SUPER_ADMIN"
              onUpdated={handleRefresh}
            />
          )}

          {activeTab === 'ESCALATIONS' && (
            <div className="space-y-3.5">
              {refundDisputes.length === 0 ? (
                <div className="p-10 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b]">
                  <p className="text-sm font-bold text-[#1e293b]">No refund escalations active</p>
                </div>
              ) : (
                refundDisputes.map((d) => (
                  <div
                    key={d.disputeId}
                    className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#1e293b]">
                          Dispute #{d.disputeId} &bull; Booking #{d.bookingId}
                        </span>
                        <Badge
                          variant={
                            d.status === 'RESOLVED' || d.status === 'CLOSED'
                              ? 'success'
                              : d.status === 'ESCALATED_TO_SUPER_ADMIN'
                              ? 'danger'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {d.status}
                        </Badge>
                        {d.refund?.refundStatus && (
                          <RefundStatusBadge status={d.refund.refundStatus} />
                        )}
                      </div>
                      <p className="text-sm font-bold text-[#1e293b]">
                        {d.disputeCategory} &mdash; ₹
                        {Number(d.disputeAmount || 0).toLocaleString('en-IN')}
                      </p>
                      <p className="text-xs text-[#64748b]">
                        {d.equipment?.name} ({d.equipment?.location}) &bull; Farmer: {d.farmer?.name}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveDossierId(d.disputeId)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] shrink-0 cursor-pointer"
                    >
                      <Scale className="w-4 h-4" />
                      <span>Review & Adjudicate</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Super Admin Composite Dispute Dossier Modal */}
      <DisputeDossierModal
        disputeId={activeDossierId}
        isOpen={Boolean(activeDossierId)}
        onClose={() => setActiveDossierId(null)}
        onUpdated={handleRefresh}
      />
    </div>
  )
}
