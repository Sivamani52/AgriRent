import NotificationCard from './NotificationCard'
import NotificationEmptyState from './NotificationEmptyState'

export default function NotificationList({
  notifications = [],
  onMarkRead,
  emptyTitle,
  emptyDescription,
}) {
  if (!Array.isArray(notifications) || notifications.length === 0) {
    return <NotificationEmptyState title={emptyTitle} description={emptyDescription} />
  }

  return (
    <div className="space-y-3">
      {notifications.map((item) => (
        <NotificationCard key={item.id} notification={item} onMarkRead={onMarkRead} />
      ))}
    </div>
  )
}
