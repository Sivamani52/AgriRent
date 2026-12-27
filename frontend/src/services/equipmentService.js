import api from './api'

/**
 * AgriRent Equipment Service
 * Interfaces with /api/equipment and /api/equipment-categories
 */
export const equipmentService = {
  /**
   * Get all verified available equipment
   * GET /api/equipment
   */
  async getAvailableEquipment(params = {}) {
    const response = await api.get('/equipment', { params })
    return response.data
  },

  /**
   * Search and filter verified available equipment
   * GET /api/equipment/search
   * Parameters: category_id, equipment_type, location_id, state, district,
   * min_price_per_day, max_price_per_day, name, page, limit
   */
  async searchEquipment(params = {}) {
    const response = await api.get('/equipment/search', { params })
    return response.data
  },

  /**
   * Get single equipment details by ID
   * GET /api/equipment/:equipmentId
   */
  async getEquipmentById(equipmentId) {
    if (!equipmentId) return null
    const response = await api.get(`/equipment/${equipmentId}`)
    return response.data
  },

  /**
   * Get active equipment categories
   * GET /api/equipment-categories
   */
  async getCategories(params = {}) {
    const response = await api.get('/equipment-categories', { params })
    return response.data
  },

  /**
   * Get equipment belonging to a specific owner
   * GET /api/equipment/owner/:ownerId
   */
  async getEquipmentByOwner(ownerId) {
    if (!ownerId) return { success: true, count: 0, data: [] }
    const response = await api.get(`/equipment/owner/${ownerId}`)
    return response.data
  },

  /**
   * Create new equipment listing with mandatory photo/video multipart upload
   * POST /api/equipment
   */
  async createEquipment(payload) {
    const isForm = typeof FormData !== 'undefined' && payload instanceof FormData
    const response = await api.post('/equipment', payload, isForm ? {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    } : undefined)
    return response.data
  },

  /**
   * Update equipment details
   * PUT /api/equipment/:equipmentId
   */
  async updateEquipment(equipmentId, payload) {
    const response = await api.put(`/equipment/${equipmentId}`, payload)
    return response.data
  },

  /**
   * Update equipment pickup location only
   * PATCH /api/equipment/:equipmentId/pickup-location
   */
  async updatePickupLocation(equipmentId, payload) {
    const response = await api.patch(`/equipment/${equipmentId}/pickup-location`, payload)
    return response.data
  },

  /**
   * Fetch location move history for equipment
   * GET /api/equipment/:equipmentId/location-history
   */
  async getLocationHistory(equipmentId) {
    if (!equipmentId) return { success: true, data: [] }
    const response = await api.get(`/equipment/${equipmentId}/location-history`)
    return response.data
  },

  /**
   * Delete equipment
   * DELETE /api/equipment/:equipmentId
   */
  async deleteEquipment(equipmentId) {
    const response = await api.delete(`/equipment/${equipmentId}`)
    return response.data
  },

  /**
   * Update equipment operational status
   * PATCH /api/equipment/:equipmentId/status
   * Status: AVAILABLE, BOOKED, IN_USE, MAINTENANCE, DAMAGED, UNDER_INSPECTION
   */
  async updateEquipmentStatus(equipmentId, status) {
    const response = await api.patch(`/equipment/${equipmentId}/status`, { status })
    return response.data
  },

  /**
   * Upload equipment media (Image or Video)
   * POST /api/equipment/:equipmentId/media
   */
  async uploadEquipmentMedia(equipmentId, file) {
    const formData = new FormData()
    formData.append('media', file)
    const response = await api.post(`/equipment/${equipmentId}/media`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return response.data
  },

  /**
   * Get all media for an equipment item
   * GET /api/equipment/:equipmentId/media
   */
  async getEquipmentMedia(equipmentId) {
    if (!equipmentId) return { success: true, data: [] }
    const response = await api.get(`/equipment/${equipmentId}/media`)
    return response.data
  },

  /**
   * Delete equipment media
   * DELETE /api/equipment/:equipmentId/media/:mediaId
   */
  async deleteEquipmentMedia(equipmentId, mediaId) {
    const response = await api.delete(`/equipment/${equipmentId}/media/${mediaId}`)
    return response.data
  },
}

export default equipmentService
