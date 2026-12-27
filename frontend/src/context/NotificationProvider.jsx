import { useState, useEffect, useCallback, useMemo } from 'react'
import NotificationContext from './NotificationContext'
import useAuth from '../hooks/useAuth'
import useLanguage from '../hooks/useLanguage'
import {
  fetchMyNotifications,
  markNotificationAsReadApi,
  markAllNotificationsAsReadApi,
  normalizeNotificationRow,
} from '../services/notificationFeedService'

const POLL_INTERVAL_MS = 12000

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth()
  const { language } = useLanguage()
  const userId = user?.id || null

  const [rawRows, setRawRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const refreshNotifications = useCallback(
    async ({ silent = false } = {}) => {
      if (!isAuthenticated || !userId) {
        setRawRows([])
        return
      }
      try {
        if (!silent) setLoading(true)
        setError('')
        const res = await fetchMyNotifications({ limit: 50 })
        if (res?.success && Array.isArray(res.data)) {
          setRawRows(res.data)
        }
      } catch (err) {
        if (!silent) {
          setError(err?.message || 'Unable to load notifications')
        }
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [isAuthenticated, userId]
  )

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      return undefined
    }
    const initTimer = setTimeout(() => {
      refreshNotifications()
    }, 0)

    // Lightweight periodic polling for near-real-time dashboard updates
    const interval = setInterval(() => {
      refreshNotifications({ silent: true })
    }, POLL_INTERVAL_MS)

    const onRefreshEvent = () => {
      refreshNotifications({ silent: true })
    }
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshNotifications({ silent: true })
      }
    }
    window.addEventListener('agrirent:refresh-notifications', onRefreshEvent)
    window.addEventListener('focus', onFocusOrVisible)
    document.addEventListener('visibilitychange', onFocusOrVisible)

    return () => {
      clearTimeout(initTimer)
      clearInterval(interval)
      window.removeEventListener('agrirent:refresh-notifications', onRefreshEvent)
      window.removeEventListener('focus', onFocusOrVisible)
      document.removeEventListener('visibilitychange', onFocusOrVisible)
    }
  }, [isAuthenticated, userId, refreshNotifications])

  const markAsRead = useCallback(
    async (notificationId) => {
      if (!notificationId || !userId) return
      // Optimistic UI update backed by persistent MySQL PATCH
      setRawRows((prev) =>
        prev.map((row) =>
          Number(row.id) === Number(notificationId) ? { ...row, is_read: true } : row
        )
      )
      try {
        await markNotificationAsReadApi(notificationId)
      } catch {
        refreshNotifications({ silent: true })
      }
    },
    [userId, refreshNotifications]
  )

  const markAllAsRead = useCallback(async () => {
    if (!userId || rawRows.length === 0) return
    setRawRows((prev) => prev.map((row) => ({ ...row, is_read: true })))
    try {
      await markAllNotificationsAsReadApi()
    } catch {
      refreshNotifications({ silent: true })
    }
  }, [userId, rawRows.length, refreshNotifications])

  const notifications = useMemo(
    () =>
      !isAuthenticated || !userId
        ? []
        : rawRows.map((row) => normalizeNotificationRow(row, language)),
    [isAuthenticated, userId, rawRows, language]
  )

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  )

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      loading,
      error,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
    }),
    [notifications, unreadCount, loading, error, refreshNotifications, markAsRead, markAllAsRead]
  )

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

export default NotificationProvider
