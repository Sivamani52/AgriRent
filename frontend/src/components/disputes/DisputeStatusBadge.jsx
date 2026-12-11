import { AlertTriangle, CheckCircle2, Clock, Scale, Search } from 'lucide-react'
import Badge from '../common/Badge'

const STATUS_MAP = {
  OPEN: { variant: 'warning', label: 'Open', icon: Clock },
  UNDER_ADMIN_REVIEW: { variant: 'info', label: 'Under Area Review', icon: Search },
  EVIDENCE_REQUESTED: { variant: 'warning', label: 'Evidence Requested', icon: AlertTriangle },
  ESCALATED_TO_SUPER_ADMIN: { variant: 'danger', label: 'Escalated to Super Admin', icon: Scale },
  RESOLVED: { variant: 'success', label: 'Resolved', icon: CheckCircle2 },
  CLOSED: { variant: 'success', label: 'Closed', icon: CheckCircle2 },
  DISPUTED: { variant: 'danger', label: 'Disputed', icon: AlertTriangle },
  REFUND_DISPUTED: { variant: 'danger', label: 'Refund Disputed', icon: AlertTriangle },
}

export default function DisputeStatusBadge({ status, size = 'sm' }) {
  const key = String(status || 'OPEN').toUpperCase()
  const meta = STATUS_MAP[key] || { variant: 'neutral', label: key, icon: Clock }
  return (
    <Badge variant={meta.variant} size={size} icon={meta.icon}>
      {meta.label}
    </Badge>
  )
}
