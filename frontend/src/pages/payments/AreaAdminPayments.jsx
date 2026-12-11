import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  CreditCard,
  Search,
  RotateCcw,
  ShieldAlert,
  AlertCircle,
  Scale,
  ArrowUpRight,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import paymentService from '../../services/paymentService'
import areaAdminService from '../../services/areaAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Modal from '../../components/common/Modal'
import Badge from '../../components/common/Badge'
import PaymentStatsCards from '../../components/payments/PaymentStatsCards'
import { PaymentStatusBadge, RefundStatusBadge } from '../../components/payments/PaymentStatusBadge'
import RefundWorkflowTracker from '../../components/payments/RefundWorkflowTracker'

export default function AreaAdminPayments() {
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  const [payments, setPayments] = useState([])
  const [refunds, setRefunds] = useState([])
  const [disputes, setDisputes] = useState([])

  const [activeTab, setActiveTab] = useState('PAYMENTS') // PAYMENTS | REFUNDS | DISPUTES
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchTerm, setSearchTerm] = useState('')

  // Investigate / Escalate modal for payment complaints
  const [selectedDispute, setSelectedDispute] = useState(null)
  const [adminNotes, setAdminNotes] = useState('')
  const [escalateReason, setEscalateReason] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    let isMounted = true
    paymentService
      .getAdminPaymentsSnapshot('AREA_ADMIN')
      .then((res) => {
        if (!isMounted) return
        setPayments(res.payments || [])
        setRefunds(res.refunds || [])
        setDisputes(res.disputes || [])
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load Area Admin payments snapshot:', err)
        setError(err?.message || 'Unable to fetch regional payment & refund monitoring data.')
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
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase()
        const match =
          p.transaction_id?.toLowerCase().includes(term) ||
          p.equipment_name?.toLowerCase().includes(term) ||
          p.farmer_name?.toLowerCase().includes(term) ||
          p.owner_name?.toLowerCase().includes(term) ||
          String(p.booking_id).includes(term) ||
          String(p.payment_id).includes(term)
        if (!match) return false
      }
      return true
    })
  }, [payments, statusFilter, searchTerm])

  const handleSaveNotes = async () => {
    if (!selectedDispute || !adminNotes.trim()) {
      toast.error('Please enter investigation notes.')
      return
    }
    try {
      setIsSaving(true)
      const res = await areaAdminService.updateDisputeInvestigation(selectedDispute.dispute_id, {
        adminNotes: adminNotes.trim(),
      })
      if (res?.success) {
        toast.success('Regional investigation notes saved!')
        setSelectedDispute(null)
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Update failed.')
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to save notes.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleEscalate = async () => {
    if (!selectedDispute || !escalateReason.trim()) {
      toast.error('Please enter an escalation reason.')
      return
    }
    try {
      setIsSaving(true)
      const res = await areaAdminService.escalateDispute(
        selectedDispute.dispute_id,
        escalateReason.trim()
      )
      if (res?.success) {
        toast.success('Case escalated to Super Admin!')
        setSelectedDispute(null)
        handleRefresh()
      } else {
        throw new Error(res?.message || 'Escalation failed.')
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to escalate case.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Regional Payment & Refund Monitoring
            </h1>
            <Badge variant="success" size="sm">
              Area Jurisdiction
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Monitor 20% advance payment statuses, overdue refunds, and payment complaints within your assigned area.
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

      {/* Role Permissions Boundary Notice */}
      <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Financial Authority Boundary:</strong> Area Administrators can monitor regional payments, log overdue refund references when authorized, record dispute investigation notes, and escalate unresolved cases. Area Admins cannot verify owner advance payments, alter payment amounts, or issue final binding refund rulings.
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading regional payment records..." />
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
              Area Payments ({payments.length})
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
              Pending & Completed Refunds ({refunds.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('DISPUTES')}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                activeTab === 'DISPUTES'
                  ? 'bg-[#166534] text-white'
                  : 'bg-white text-[#64748b] border border-[#e2e8f0]'
              }`}
            >
              Payment Complaints ({disputes.length})
            </button>
          </div>

          {activeTab === 'PAYMENTS' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search Txn ID, equipment, farmer, owner..."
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
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8fafc] font-semibold focus:ring-2 focus:ring-[#166534] focus:outline-none"
                >
                  <option value="ALL">All Payment Statuses</option>
                  <option value="PAYMENT_PENDING">Pending Verification</option>
                  <option value="PAYMENT_VERIFIED">Verified</option>
                  <option value="PAYMENT_REJECTED">Rejected</option>
                  <option value="REFUNDED">Refunded</option>
                </select>
              </div>

              {filteredPayments.length === 0 ? (
                <div className="p-10 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b]">
                  <CreditCard className="w-9 h-9 text-[#94a3b8] mx-auto mb-2" />
                  <p className="text-sm font-bold text-[#1e293b]">No regional payments found</p>
                </div>
              ) : (
                <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[#64748b] font-bold">
                          <th className="py-3.5 px-4">Payment & Booking</th>
                          <th className="py-3.5 px-4">Equipment & Parties</th>
                          <th className="py-3.5 px-4">Method & Txn ID</th>
                          <th className="py-3.5 px-4">Amount</th>
                          <th className="py-3.5 px-4">Payment Status</th>
                          <th className="py-3.5 px-4">Refund Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e2e8f0]">
                        {filteredPayments.map((p) => (
                          <tr key={p.payment_id} className="hover:bg-slate-50/60">
                            <td className="py-3.5 px-4">
                              <p className="font-bold text-[#1e293b]">#{p.payment_id}</p>
                              <p className="text-[11px] text-[#64748b]">Booking #BK-{p.booking_id}</p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-[#1e293b]">{p.equipment_name}</p>
                              <p className="text-[11px] text-[#64748b]">
                                {p.farmer_name} &rarr; {p.owner_name}
                              </p>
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
              userRole="AREA_ADMIN"
              onUpdated={handleRefresh}
            />
          )}

          {activeTab === 'DISPUTES' && (
            <div className="space-y-3.5">
              {disputes.length === 0 ? (
                <div className="p-10 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b]">
                  <p className="text-sm font-bold text-[#1e293b]">No payment disputes in your area</p>
                </div>
              ) : (
                disputes.map((d) => (
                  <div
                    key={d.dispute_id}
                    className="bg-white p-5 rounded-3xl border border-[#e2e8f0] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#1e293b]">
                          Dispute #{d.dispute_id} &bull; Booking #{d.booking_id}
                        </span>
                        <Badge
                          variant={
                            d.case_status === 'RESOLVED'
                              ? 'success'
                              : d.case_status === 'ESCALATED_TO_SUPER_ADMIN'
                              ? 'danger'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {d.case_status}
                        </Badge>
                      </div>
                      <p className="text-sm font-bold text-[#1e293b]">
                        {d.dispute_category} &mdash; ₹{Number(d.payment_amount || 0).toLocaleString('en-IN')}
                      </p>
                      <p className="text-xs text-[#64748b]">{d.dispute_reason}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDispute(d)
                          setAdminNotes('')
                          setEscalateReason('')
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs font-bold hover:bg-green-100 cursor-pointer"
                      >
                        <Scale className="w-3.5 h-3.5" />
                        <span>Investigate / Escalate</span>
                      </button>
                      <Link
                        to={`/area-admin/disputes?dispute_id=${d.dispute_id}`}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#e2e8f0] text-xs font-semibold text-[#1e293b] hover:bg-slate-50"
                      >
                        <span>Full Desk</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Quick Investigate & Escalate Modal */}
      <Modal
        isOpen={Boolean(selectedDispute)}
        onClose={() => !isSaving && setSelectedDispute(null)}
        title={selectedDispute ? `Payment Complaint #${selectedDispute.dispute_id}` : ''}
        size="md"
      >
        {selectedDispute && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1">
              <p className="font-bold text-[#1e293b]">{selectedDispute.equipment_name}</p>
              <p className="text-[#64748b]">
                Farmer: {selectedDispute.farmer_name} &bull; Owner: {selectedDispute.owner_name}
              </p>
              <p className="text-[#64748b]">{selectedDispute.dispute_reason}</p>
            </div>

            {selectedDispute.case_status !== 'RESOLVED' &&
              selectedDispute.case_status !== 'CLOSED' &&
              selectedDispute.case_status !== 'ESCALATED_TO_SUPER_ADMIN' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block font-bold text-[#1e293b]">
                      Add Investigation Note
                    </label>
                    <textarea
                      rows={2}
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Document payment proof check or party verification..."
                      className="w-full p-2.5 rounded-xl border border-[#e2e8f0]"
                    />
                    <button
                      type="button"
                      disabled={isSaving || !adminNotes.trim()}
                      onClick={handleSaveNotes}
                      className="px-4 py-2 rounded-xl bg-[#166534] text-white font-bold hover:bg-[#14532d] disabled:opacity-50 cursor-pointer"
                    >
                      Save Investigation Note
                    </button>
                  </div>

                  <div className="space-y-1.5 pt-3 border-t border-[#e2e8f0]">
                    <label className="block font-bold text-red-800">
                      Escalate Unresolved Case to Super Admin
                    </label>
                    <textarea
                      rows={2}
                      value={escalateReason}
                      onChange={(e) => setEscalateReason(e.target.value)}
                      placeholder="Explain why Super Admin financial arbitration is required..."
                      className="w-full p-2.5 rounded-xl border border-red-200"
                    />
                    <button
                      type="button"
                      disabled={isSaving || !escalateReason.trim()}
                      onClick={handleEscalate}
                      className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                    >
                      Escalate to Super Admin
                    </button>
                  </div>
                </>
              )}
          </div>
        )}
      </Modal>
    </div>
  )
}
