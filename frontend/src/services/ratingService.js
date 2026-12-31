import api from './api'

/**
 * Five-Star Equipment Rating & Review Service
 */
export const ratingService = {
  async getEquipmentRatings(equipmentId) {
    if (!equipmentId) return { success: true, data: { averageRating: 0, totalReviews: 0, reviews: [] } }
    const response = await api.get(`/equipment/${equipmentId}/ratings`)
    return response.data
  },

  async submitBookingRating(bookingId, { rating, review_text }) {
    const response = await api.post(`/bookings/${bookingId}/rating`, {
      rating: Number(rating),
      review_text: review_text ? String(review_text).trim() : '',
    })
    return response.data
  },

  async updateBookingRating(bookingId, { rating, review_text }) {
    const response = await api.put(`/bookings/${bookingId}/rating`, {
      rating: Number(rating),
      review_text: review_text ? String(review_text).trim() : '',
    })
    return response.data
  },

  async getOwnerRatings() {
    const response = await api.get('/ratings/owner')
    return response.data
  },
}

export default ratingService
