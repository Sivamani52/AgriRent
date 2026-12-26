import api from './api'

/**
 * Persistent MySQL Notification & Activity Service
 * Backed by GET /api/notifications, GET /api/notifications/unread-count,
 * PATCH /api/notifications/:id/read, PATCH /api/notifications/read-all
 */

export async function fetchMyNotifications(params = {}) {
  const response = await api.get('/notifications', { params })
  return response.data
}

export async function fetchUnreadNotificationCount() {
  const response = await api.get('/notifications/unread-count')
  return response.data
}

export async function markNotificationAsReadApi(notificationId) {
  const response = await api.patch(`/notifications/${notificationId}/read`)
  return response.data
}

export async function markAllNotificationsAsReadApi() {
  const response = await api.patch('/notifications/read-all')
  return response.data
}

export function normalizeNotificationRow(row, language = 'en') {
  const isTe = language === 'te'
  return {
    id: row.id,
    userId: row.user_id,
    category: row.category || 'SYSTEM',
    notificationType: row.notification_type || 'GENERAL',
    priority: row.priority || 'INFO',
    title: isTe && row.title_te ? row.title_te : row.title,
    message: isTe && row.message_te ? row.message_te : row.message,
    titleEn: row.title,
    titleTe: row.title_te,
    messageEn: row.message,
    messageTe: row.message_te,
    timestamp: row.created_at,
    readAt: row.read_at,
    isRead: Boolean(row.is_read),
    referenceType: row.related_entity_type || null,
    referenceId: row.related_entity_id || null,
    to: row.action_url || null,
  }
}

export default {
  fetchMyNotifications,
  fetchUnreadNotificationCount,
  markNotificationAsReadApi,
  markAllNotificationsAsReadApi,
  normalizeNotificationRow,
}
