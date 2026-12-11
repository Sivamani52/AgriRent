import { useState, useEffect, useCallback, useMemo } from 'react'
import NotificationContext from './NotificationContext'
import useAuth from '../hooks/useAuth'
import { fetchRoleNotificationsFeed } from '../services/notificationFeedService'

function getReadStorageKey(userId) {
  return `agrirent_read_notifications_u_${userId}`
}

function loadReadIds(userId) {
  if (!userId) return new Set()
  try {
    const raw = localStorage.getItem(getReadStorageKey(userId))
    const parsed = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(parsed) ? parsed : [])
  } catch {
    return new Set()
  }
}

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth()
  const userId = user?.id || null

  const [rawItems, setRawItems] = useState([])
  const [readIds, setReadIds] = useState(() => loadReadIds(userId))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated || !userId) {
      setRawItems([])
      return
    }
    try {
      setLoading(true)
      setError('')
      const items = await fetchRoleNotificationsFeed(user)
      setRawItems(items)
    } catch (err) {
      setError(err?.message || 'Unable to load notifications')
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated, userId, user])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (!active) return
      if (!isAuthenticated || !userId) {
        setRawItems([])
        setReadIds(new Set())
        return
      }
      setReadIds(loadReadIds(userId))
      refreshNotifications()
    })
    return () => {
      active = false
    }
  }, [isAuthenticated, userId, refreshNotifications])

  const persistReadSet = useCallback(
    (nextSet) => {
      if (!userId) return
      try {
        localStorage.setItem(getReadStorageKey(userId), JSON.stringify(Array.from(nextSet)))
      } catch {
        // ignore storage quota errors
      }
    },
    [userId]
  )

  const markAsRead = useCallback(
    (notificationId) => {
      if (!notificationId || !userId) return
      setReadIds((prev) => {
        if (prev.has(notificationId)) return prev
        const next = new Set(prev)
        next.add(notificationId)
        persistReadSet(next)
        return next
      })
    },
    [userId, persistReadSet]
  )

  const markAllAsRead = useCallback(() => {
    if (!userId || rawItems.length === 0) return
    setReadIds((prev) => {
      const next = new Set(prev)
      rawItems.forEach((item) => next.add(item.id))
      persistReadSet(next)
      return next
    })
  }, [userId, rawItems, persistReadSet])

  const notifications = useMemo(
    () =>
      rawItems.map((item) => ({
        ...item,
        isRead: readIds.has(item.id),
      })),
    [rawItems, readIds]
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
