import api from './api'

/**
 * AgriRent Location Service
 * Interfaces with /api/locations endpoints
 */
export const locationService = {
  /**
   * Fetch locations with optional filters
   * GET /api/locations
   */
  async getLocations(params = {}) {
    const response = await api.get('/locations', { params: { limit: 200, ...params } })
    return response.data
  },

  /**
   * Fetch single location by ID
   * GET /api/locations/:locationId
   */
  async getLocationById(locationId) {
    if (!locationId) return null
    const response = await api.get(`/locations/${locationId}`)
    return response.data
  },

  /**
   * Create location (Super Admin only)
   * POST /api/locations
   */
  async createLocation(data) {
    const response = await api.post('/locations', data)
    return response.data
  },

  /**
   * Update location (Super Admin only)
   * PUT /api/locations/:locationId
   */
  async updateLocation(locationId, data) {
    const response = await api.put(`/locations/${locationId}`, data)
    return response.data
  },

  /**
   * Reverse geocode GPS latitude & longitude via backend service
   * GET /api/locations/reverse-geocode?lat=...&lng=...
   */
  async reverseGeocode(lat, lng) {
    const response = await api.get('/locations/reverse-geocode', {
      params: { lat, lng },
      timeout: 8000,
    })
    return response.data
  },

  /**
   * Delete location (Super Admin only)
   * DELETE /api/locations/:locationId
   */
  async deleteLocation(locationId) {
    const response = await api.delete(`/locations/${locationId}`)
    return response.data
  },
}

export default locationService
