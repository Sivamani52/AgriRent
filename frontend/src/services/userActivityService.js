import api from './api'

/**
 * AgriRent User Activity & Role Context Service
 * Connects to live backend endpoints for bookings and equipment summaries
 */
export const userActivityService = {
  /**
   * Fetch bookings placed by farmer
   * GET /api/bookings/farmer/:farmerId
   */
  async getFarmerBookings(farmerId) {
    if (!farmerId) return { data: [], count: 0 }
    try {
      const response = await api.get(`/bookings/farmer/${farmerId}`)
      return response.data
    } catch {
      return { data: [], count: 0 }
    }
  },

  /**
   * Fetch booking requests received by equipment owner
   * GET /api/bookings/owner/:ownerId
   */
  async getOwnerBookings(ownerId) {
    if (!ownerId) return { data: [], count: 0 }
    try {
      const response = await api.get(`/bookings/owner/${ownerId}`)
      return response.data
    } catch {
      return { data: [], count: 0 }
    }
  },

  /**
   * Fetch equipment listings belonging to owner
   * GET /api/equipment/owner/:ownerId
   */
  async getOwnerEquipment(ownerId) {
    if (!ownerId) return { data: [], count: 0 }
    try {
      const response = await api.get(`/equipment/owner/${ownerId}`)
      return response.data
    } catch {
      return { data: [], count: 0 }
    }
  },
}

export default userActivityService
