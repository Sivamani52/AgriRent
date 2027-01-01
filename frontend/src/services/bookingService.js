import api from './api'

/**
 * AgriRent Booking Service
 * Interfaces with /api/bookings endpoints
 */
export const bookingService = {
  /**
   * Create a new booking request
   * POST /api/bookings
   * Body: { equipment_id, start_date, end_date, farmer_id }
   */
  async createBooking({
    equipment_id,
    start_date,
    end_date,
    farmer_id,
    booking_type,
    delivery_preference,
    notes,
  }) {
    const payload = {
      equipment_id: Number(equipment_id),
      start_date,
      end_date,
    }
    if (farmer_id) {
      payload.farmer_id = Number(farmer_id)
    }
    if (booking_type) {
      payload.booking_type = booking_type
    }
    if (delivery_preference) {
      payload.delivery_preference = delivery_preference
    }
    if (notes) {
      payload.notes = notes
    }

    const response = await api.post('/bookings', payload)
    return response.data
  },

  /**
   * Get all bookings for a farmer
   * GET /api/bookings/farmer/:farmerId
   */
  async getFarmerBookings(farmerId) {
    if (!farmerId) return { success: true, count: 0, data: [] }
    const response = await api.get(`/bookings/farmer/${farmerId}`)
    return response.data
  },

  /**
   * Get single booking details by ID
   * GET /api/bookings/:bookingId
   */
  async getBookingById(bookingId) {
    if (!bookingId) return null
    const response = await api.get(`/bookings/${bookingId}`)
    return response.data
  },

  /**
   * Cancel a booking (allowed for PENDING or ACCEPTED status)
   * PATCH /api/bookings/:bookingId/cancel
   * Body: { reason }
   */
  async cancelBooking(bookingId, reason = 'Cancelled by farmer') {
    const response = await api.patch(`/bookings/${bookingId}/cancel`, { reason })
    return response.data
  },

  /**
   * Get all bookings for an equipment owner
   * GET /api/bookings/owner/:ownerId
   */
  async getOwnerBookings(ownerId) {
    if (!ownerId) return { success: true, count: 0, data: [] }
    const response = await api.get(`/bookings/owner/${ownerId}`)
    return response.data
  },

  /**
   * Owner accepts a pending booking request
   * PATCH /api/bookings/:bookingId/accept
   */
  async acceptBooking(bookingId) {
    const response = await api.patch(`/bookings/${bookingId}/accept`)
    return response.data
  },

  /**
   * Owner rejects a pending booking request
   * PATCH /api/bookings/:bookingId/reject
   * Body: { reason }
   */
  async rejectBooking(bookingId, reason) {
    const response = await api.patch(`/bookings/${bookingId}/reject`, { reason })
    return response.data
  },

  /**
   * Farmer confirms updated equipment pickup location proposed after acceptance
   * PATCH /api/bookings/:bookingId/confirm-pickup-location
   */
  async confirmPickupLocation(bookingId) {
    const response = await api.patch(`/bookings/${bookingId}/confirm-pickup-location`)
    return response.data
  },

  async updateBookingDates(bookingId, { start_date, end_date, booking_type }) {
    const response = await api.patch(`/bookings/${bookingId}/dates`, {
      start_date,
      end_date,
      ...(booking_type ? { booking_type } : {}),
    })
    return response.data
  },

  async reportDriverUnavailable(bookingId, reason) {
    const response = await api.post(`/bookings/${bookingId}/driver-unavailable`, { reason })
    return response.data
  },

  async resolveDriverUnavailability(bookingId, action) {
    const response = await api.post(`/bookings/${bookingId}/driver-resolution`, { action })
    return response.data
  },

  async assignBookingDriver(bookingId, driverId) {
    const response = await api.patch(`/bookings/${bookingId}/assign-driver`, {
      driver_id: Number(driverId),
    })
    return response.data
  },
}

export default bookingService
