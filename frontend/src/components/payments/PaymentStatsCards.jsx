import {
  CreditCard,
  Clock,
  CheckCircle2,
  XCircle,
  IndianRupee,
  RotateCcw,
} from 'lucide-react'

/**
 * Reusable Payment Summary Stats Cards calculated strictly from real API payment/refund arrays.
 */
export default function PaymentStatsCards({ payments = [], refunds = [] }) {
  const totalPayments = payments.length
  const pendingPayments = payments.filter((p) => p.payment_status === 'PAYMENT_PENDING').length
  const verifiedPayments = payments.filter((p) => p.payment_status === 'PAYMENT_VERIFIED').length
  const rejectedPayments = payments.filter((p) => p.payment_status === 'PAYMENT_REJECTED').length

  const totalAdvanceAmount = payments
    .filter((p) => p.payment_status !== 'PAYMENT_REJECTED' && p.payment_status !== 'REFUNDED')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0)

  const pendingRefunds = refunds.filter((r) =>
    ['REFUND_REQUIRED', 'REFUND_SUBMITTED', 'REFUND_OUTSTANDING', 'REFUND_DISPUTED'].includes(
      r.refund_status
    )
  ).length

  const completedRefunds = refunds.filter((r) => r.refund_status === 'REFUNDED').length

  const cards = [
    {
      label: 'Total Payments',
      value: totalPayments,
      icon: CreditCard,
      tone: 'bg-[#f0fdf4] text-[#166534] border-green-200',
    },
    {
      label: 'Pending Verification',
      value: pendingPayments,
      icon: Clock,
      tone: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    {
      label: 'Verified Payments',
      value: verifiedPayments,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-[#166534] border-green-200',
    },
    {
      label: 'Rejected Payments',
      value: rejectedPayments,
      icon: XCircle,
      tone: 'bg-red-50 text-red-700 border-red-200',
    },
    {
      label: 'Active Advance Volume',
      value: `₹${totalAdvanceAmount.toLocaleString('en-IN')}`,
      icon: IndianRupee,
      tone: 'bg-sky-50 text-sky-800 border-sky-200',
    },
    {
      label: 'Pending Refunds',
      value: pendingRefunds,
      icon: RotateCcw,
      tone: 'bg-orange-50 text-orange-800 border-orange-200',
    },
    {
      label: 'Completed Refunds',
      value: completedRefunds,
      icon: CheckCircle2,
      tone: 'bg-teal-50 text-teal-800 border-teal-200',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 text-left">
      {cards.map((c) => {
        const Icon = c.icon
        return (
          <div
            key={c.label}
            className="bg-white p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] shadow-2xs flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#64748b] truncate">{c.label}</p>
              <p className="text-xl sm:text-2xl font-black text-[#1e293b] mt-1 truncate">
                {c.value}
              </p>
            </div>
            <div
              className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${c.tone}`}
            >
              <Icon className="w-5 h-5" />
            </div>
          </div>
        )
      })}
    </div>
  )
}
