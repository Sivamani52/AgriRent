import { useState, useEffect, useRef } from 'react'
import { Bell } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import useNotifications from '../../hooks/useNotifications'
import NotificationDropdown from './NotificationDropdown'

const CENTER_ROUTE_BY_ROLE = {
  FARMER: '/farmer/notifications',
  OWNER: '/owner/notifications',
  AREA_ADMIN: '/area-admin/notifications',
  SUPER_ADMIN: '/super-admin/notifications',
}

const ACTIVITY_ROUTE_BY_ROLE = {
  FARMER: '/farmer/activity',
  OWNER: '/owner/activity',
  AREA_ADMIN: '/area-admin/activity',
  SUPER_ADMIN: '/super-admin/activity',
}

export default function NotificationBell() {
  const { user, isAuthenticated } = useAuth()
  const {
    notifications,
    unreadCount,
    loading,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications()

  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false)
      }
    }
    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  if (!isAuthenticated) return null

  const role = user?.role
  const centerPath = CENTER_ROUTE_BY_ROLE[role] || '/farmer/notifications'
  const activityPath = ACTIVITY_ROUTE_BY_ROLE[role] || '/farmer/activity'

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative p-2 sm:p-2.5 rounded-xl border border-[#e2e8f0] bg-white hover:bg-[#f0fdf4] hover:border-green-200 text-[#1e293b] transition-colors cursor-pointer flex items-center justify-center"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={isOpen}
      >
        <Bell className="w-4 h-4 sm:w-5 sm:h-5 text-[#166534]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-full sm:mt-2 z-50">
          <NotificationDropdown
            notifications={notifications}
            unreadCount={unreadCount}
            loading={loading}
            centerPath={centerPath}
            activityPath={activityPath}
            onMarkRead={markAsRead}
            onMarkAllRead={markAllAsRead}
            onRefresh={refreshNotifications}
            onClose={() => setIsOpen(false)}
          />
        </div>
      )}
    </div>
  )
}
