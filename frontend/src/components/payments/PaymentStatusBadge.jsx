import Badge from '../common/Badge'

const PAYMENT_STATUS_MAP = {
  PAYMENT_PENDING: { variant: 'warning', label: 'Pending Verification' },
  PAYMENT_VERIFIED: { variant: 'success', label: 'Verified' },
  PAYMENT_REJECTED: { variant: 'danger', label: 'Rejected' },
  REFUNDED: { variant: 'info', label: 'Refunded' },
}

const REFUND_STATUS_MAP = {
  NOT_REQUIRED: { variant: 'neutral', label: 'No Refund Required' },
  REFUND_REQUIRED: { variant: 'warning', label: 'Refund Required (24h)' },
  REFUND_SUBMITTED: { variant: 'info', label: 'Refund Submitted' },
  REFUNDED: { variant: 'success', label: 'Refund Completed' },
  REFUND_OUTSTANDING: { variant: 'danger', label: 'Refund Overdue / Escalated' },
  REFUND_DISPUTED: { variant: 'danger', label: 'Refund Disputed' },
}

export function PaymentStatusBadge({ status }) {
  const cfg = PAYMENT_STATUS_MAP[status] || { variant: 'neutral', label: status || 'Unknown' }
  return (
    <Badge variant={cfg.variant} size="sm">
      {cfg.label}
    </Badge>
  )
}

export function RefundStatusBadge({ status }) {
  const cfg = REFUND_STATUS_MAP[status] || { variant: 'neutral', label: status || 'N/A' }
  return (
    <Badge variant={cfg.variant} size="sm">
      {cfg.label}
    </Badge>
  )
}
