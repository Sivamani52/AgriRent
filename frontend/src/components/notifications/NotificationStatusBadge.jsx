import Badge from '../common/Badge'

const PRIORITY_META = {
  ACTION: { variant: 'warning', label: 'Action Required' },
  WARNING: { variant: 'danger', label: 'Attention' },
  SUCCESS: { variant: 'success', label: 'Completed' },
  INFO: { variant: 'info', label: 'Update' },
}

export default function NotificationStatusBadge({ priority = 'INFO', isRead = false, size = 'sm' }) {
  const meta = PRIORITY_META[priority] || PRIORITY_META.INFO
  return (
    <div className="inline-flex items-center gap-1.5">
      <Badge variant={meta.variant} size={size}>
        {meta.label}
      </Badge>
      {!isRead && (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#166534] text-white">
          Unread
        </span>
      )}
    </div>
  )
}
