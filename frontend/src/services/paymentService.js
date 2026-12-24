import api from './api'

/**
 * AgriRent Payment & Refund Service
 * Interfaces strictly with verified /api/payments and /api/admin endpoints:
 * - POST   /api/payments
 * - GET    /api/payments/farmer
 * - GET    /api/payments/owner
 * - GET    /api/payments/refunds
 * - GET    /api/payments/booking/:bookingId
 * - GET    /api/payments/:paymentId
 * - PATCH  /api/payments/:paymentId/verify
 * - PATCH  /api/payments/:paymentId/reject
 * - PATCH  /api/payments/:paymentId/refund
 * - PATCH  /api/payments/:paymentId/refund/confirm
 * - PATCH  /api/payments/:paymentId/refund/dispute
 */
export const paymentService = {
  // =========================================================================
  // FARMER PAYMENT ENDPOINTS
  // =========================================================================
  async getFarmerPayments(params = {}) {
    const response = await api.get('/payments/farmer', { params })
    return response.data
  },

  async submitPayment({ booking_id, transaction_id, payment_method }) {
    const response = await api.post('/payments', {
      booking_id: Number(booking_id),
      transaction_id: String(transaction_id).trim(),
      payment_method,
    })
    return response.data
  },

  async confirmRefund(paymentId) {
    const response = await api.patch(`/payments/${paymentId}/refund/confirm`)
    return response.data
  },

  async disputeRefund(paymentId, reason) {
    const response = await api.patch(`/payments/${paymentId}/refund/dispute`, {
      reason: String(reason).trim(),
    })
    return response.data
  },

  // =========================================================================
  // OWNER PAYMENT ENDPOINTS
  // =========================================================================
  async getOwnerPayments(params = {}) {
    const response = await api.get('/payments/owner', { params })
    return response.data
  },

  async verifyPayment(paymentId) {
    const response = await api.patch(`/payments/${paymentId}/verify`)
    return response.data
  },

  async rejectPayment(paymentId, reason) {
    const response = await api.patch(`/payments/${paymentId}/reject`, {
      reason: String(reason).trim(),
    })
    return response.data
  },

  // =========================================================================
  // SHARED PAYMENT & REFUND ENDPOINTS
  // =========================================================================
  async getRefunds(params = {}) {
    const response = await api.get('/payments/refunds', { params })
    return response.data
  },

  async submitRefund(paymentId, refund_transaction_id) {
    const response = await api.patch(`/payments/${paymentId}/refund`, {
      refund_transaction_id: String(refund_transaction_id).trim(),
    })
    return response.data
  },

  async getBookingPayments(bookingId) {
    if (!bookingId) return { success: true, count: 0, data: [] }
    const response = await api.get(`/payments/booking/${bookingId}`)
    return response.data
  },

  async getPaymentById(paymentId) {
    if (!paymentId) return null
    const response = await api.get(`/payments/${paymentId}`)
    return response.data
  },

  // =========================================================================
  // ADMIN PAYMENT AGGREGATION (AREA_ADMIN SCOPED / SUPER_ADMIN PLATFORM-WIDE)
  // =========================================================================
  /**
   * Because paymentRoutes.js does not expose a global GET /api/payments list endpoint,
   * authorized admins fetch bookings via GET /api/bookings (already location-scoped for AREA_ADMIN
   * and platform-wide for SUPER_ADMIN) and resolve payments per booking via GET /api/payments/booking/:bookingId,
   * combined with GET /api/payments/refunds and dispute records.
   */
  async getAdminPaymentsSnapshot(role) {
    const [bookingsRes, confirmedRes, inProgressRes, disputedRes, refundsRes, disputesRes] =
      await Promise.all([
        api.get('/bookings', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        api
          .get('/bookings', { params: { status: 'CONFIRMED', limit: 100 } })
          .catch(() => ({ data: { data: [] } })),
        api
          .get('/bookings', { params: { status: 'IN_PROGRESS', limit: 100 } })
          .catch(() => ({ data: { data: [] } })),
        api
          .get('/bookings', { params: { status: 'DISPUTED', limit: 100 } })
          .catch(() => ({ data: { data: [] } })),
        api.get('/payments/refunds', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        api
          .get(role === 'SUPER_ADMIN' ? '/admin/super/disputes' : '/admin/refund-disputes')
          .catch(() => ({ data: { data: [] } })),
      ])

    const bookingById = new Map()
    ;[
      ...(Array.isArray(bookingsRes?.data?.data) ? bookingsRes.data.data : []),
      ...(Array.isArray(confirmedRes?.data?.data) ? confirmedRes.data.data : []),
      ...(Array.isArray(inProgressRes?.data?.data) ? inProgressRes.data.data : []),
      ...(Array.isArray(disputedRes?.data?.data) ? disputedRes.data.data : []),
    ].forEach((b) => {
      if (b?.booking_id && !bookingById.has(b.booking_id)) {
        bookingById.set(b.booking_id, b)
      }
    })
    const bookingsList = Array.from(bookingById.values())
    const refundsList = Array.isArray(refundsRes?.data?.data) ? refundsRes.data.data : []
    const disputesList = Array.isArray(disputesRes?.data?.data) ? disputesRes.data.data : []

    // Fetch booking_payments for bookings that may have payment activity
    const candidateBookings = bookingsList.filter((b) =>
      ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'DISPUTED'].includes(
        b.status
      )
    )

    const paymentMap = new Map()
    const chunkSize = 8
    for (let i = 0; i < candidateBookings.length; i += chunkSize) {
      const chunk = candidateBookings.slice(i, i + chunkSize)
      const results = await Promise.all(
        chunk.map((b) =>
          api
            .get(`/payments/booking/${b.booking_id}`)
            .then((res) => ({
              booking: b,
              payments: Array.isArray(res?.data?.data) ? res.data.data : [],
            }))
            .catch(() => ({ booking: b, payments: [] }))
        )
      )

      results.forEach(({ booking, payments }) => {
        payments.forEach((p) => {
          paymentMap.set(p.payment_id, {
            ...p,
            equipment_name: booking.equipment_name,
            equipment_id: booking.equipment_id,
            equipment_location_id: booking.equipment_location_id,
            booking_status: booking.status,
            farmer_name: booking.farmer_name,
            farmer_phone: booking.farmer_phone,
            owner_name: booking.owner_name,
            owner_phone: booking.owner_phone,
          })
        })
      })
    }

    // Merge any refund items not already in paymentMap
    refundsList.forEach((r) => {
      if (!paymentMap.has(r.payment_id)) {
        paymentMap.set(r.payment_id, {
          ...r,
          payment_status: r.refund_status === 'REFUNDED' ? 'REFUNDED' : 'PAYMENT_REJECTED',
        })
      } else {
        const existing = paymentMap.get(r.payment_id)
        paymentMap.set(r.payment_id, {
          ...existing,
          refund_required_at: existing.refund_required_at || r.refund_required_at,
          refund_deadline: existing.refund_deadline || r.refund_deadline,
          refund_fine_amount: existing.refund_fine_amount || r.refund_fine_amount,
        })
      }
    })

    const payments = Array.from(paymentMap.values()).sort(
      (a, b) => new Date(b.submitted_at || 0) - new Date(a.submitted_at || 0)
    )

    return {
      payments,
      refunds: refundsList,
      disputes: disputesList,
      bookings: bookingsList,
    }
  },
}

export default paymentService
