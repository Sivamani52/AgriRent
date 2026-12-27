import { AlertTriangle, CheckCircle2, Clock, Scale, Search } from 'lucide-react'
import Badge from '../common/Badge'
import useLanguage from '../../hooks/useLanguage'

const STATUS_MAP = {
  OPEN: {
    variant: 'warning',
    en: 'Waiting for Review',
    te: 'పరిశీలన కోసం వేచి ఉంది',
    icon: Clock,
  },
  UNDER_ADMIN_REVIEW: {
    variant: 'info',
    en: 'Being Reviewed',
    te: 'పరిశీలించబడుతోంది',
    icon: Search,
  },
  EVIDENCE_REQUESTED: {
    variant: 'warning',
    en: 'Waiting for Your Response',
    te: 'మీ సమాధానం కోసం వేచి ఉంది',
    icon: AlertTriangle,
  },
  ESCALATED_TO_SUPER_ADMIN: {
    variant: 'danger',
    en: 'Sent to Senior Admin',
    te: 'సీనియర్ అడ్మిన్‌కు పంపబడింది',
    icon: Scale,
  },
  RESOLVED: {
    variant: 'success',
    en: 'Resolved',
    te: 'పరిష్కరించబడింది',
    icon: CheckCircle2,
  },
  CLOSED: {
    variant: 'success',
    en: 'Resolved',
    te: 'పరిష్కరించబడింది',
    icon: CheckCircle2,
  },
  DISPUTED: {
    variant: 'danger',
    en: 'Problem Reported',
    te: 'సమస్య నివేదించబడింది',
    icon: AlertTriangle,
  },
  REFUND_DISPUTED: {
    variant: 'danger',
    en: 'Waiting for Review',
    te: 'పరిశీలన కోసం వేచి ఉంది',
    icon: AlertTriangle,
  },
}

export default function DisputeStatusBadge({ status, size = 'sm' }) {
  const { language } = useLanguage()
  const key = String(status || 'OPEN').toUpperCase()
  const meta = STATUS_MAP[key] || {
    variant: 'neutral',
    en: key,
    te: key,
    icon: Clock,
  }
  return (
    <Badge variant={meta.variant} size={size} icon={meta.icon}>
      {language === 'te' ? meta.te : meta.en}
    </Badge>
  )
}
