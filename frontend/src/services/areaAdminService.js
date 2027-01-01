import api from './api'

/**
 * Area Admin Service
 * Interfaces with backend routes authorized for AREA_ADMIN:
 * - /api/admin/farmers/search
 * - /api/equipment/admin/pending
 * - /api/equipment/:equipmentId/verification
 * - /api/bookings
 * - /api/bookings/:bookingId
 * - /api/admin/refund-disputes
 * - /api/admin/disputes/:disputeId/investigation
 * - /api/admin/disputes/:disputeId/evidence
 * - /api/admin/disputes/:disputeId/escalate
 * - /api/equipment/owner/:ownerId
 * - /api/bookings/:bookingId/inspections
 */
export const areaAdminService = {
  /**
   * Search / list farmers in the Area Admin's assigned jurisdiction
   * GET /api/admin/farmers/search
   */
  async getFarmers(params = {}) {
    const response = await api.get('/admin/farmers/search', { params })
    return response.data
  },

  /**
   * List equipment pending verification in assigned jurisdiction
   * GET /api/equipment/admin/pending
   */
  async getPendingEquipment() {
    const response = await api.get('/equipment/admin/pending')
    return response.data
  },

  /**
   * Update equipment verification status
   * PATCH /api/equipment/:equipmentId/verification
   * @param {number|string} equipmentId
   * @param {Object} payload { verification_status: 'VERIFIED' | 'REJECTED', remarks?: string }
   */
  async verifyEquipment(equipmentId, payload) {
    const response = await api.patch(`/equipment/${equipmentId}/verification`, payload)
    return response.data
  },

  /**
   * Get all bookings in the Area Admin's jurisdiction with optional status and date filters
   * GET /api/bookings
   */
  async getBookings(params = {}) {
    const response = await api.get('/bookings', { params })
    return response.data
  },

  /**
   * Get single booking details
   * GET /api/bookings/:bookingId
   */
  async getBookingDetails(bookingId) {
    if (!bookingId) return null
    const response = await api.get(`/bookings/${bookingId}`)
    return response.data
  },

  /**
   * Submit an assisted booking request on behalf of a farmer
   * POST /api/bookings
   * @param {Object} payload { equipment_id, farmer_id, start_date, end_date, notes }
   */
  async createAssistedBooking(payload) {
    const response = await api.post('/bookings', {
      equipment_id: Number(payload.equipment_id),
      farmer_id: Number(payload.farmer_id),
      start_date: payload.start_date,
      end_date: payload.end_date,
      booking_type: payload.booking_type || 'EQUIPMENT_ONLY',
      delivery_preference: payload.delivery_preference || 'SELF_PICKUP',
      notes: payload.notes || 'Created via Area Admin assisted booking desk',
    })
    return response.data
  },

  /**
   * Cancel a booking in jurisdiction upon request
   * PATCH /api/bookings/:bookingId/cancel
   */
  async cancelBooking(bookingId, reason = 'Cancelled by Area Administrator') {
    const response = await api.patch(`/bookings/${bookingId}/cancel`, { reason })
    return response.data
  },

  /**
   * Get refund disputes and complaints scoped to Area Admin's assigned area
   * GET /api/admin/refund-disputes
   */
  async getRefundDisputes(params = {}) {
    const response = await api.get('/admin/refund-disputes', { params })
    return response.data
  },

  /**
   * Update dispute investigation findings, notes, and recommendations
   * PUT /api/admin/disputes/:disputeId/investigation
   * @param {number|string} disputeId
   * @param {Object} payload { investigationFindings, recommendedAction, adminNotes, ownerExplanation }
   */
  async updateDisputeInvestigation(disputeId, payload) {
    const response = await api.put(`/admin/disputes/${disputeId}/investigation`, payload)
    return response.data
  },

  /**
   * Upload supporting evidence to a dispute
   * POST /api/admin/disputes/:disputeId/evidence
   * @param {number|string} disputeId
   * @param {FormData} formData
   */
  async uploadDisputeEvidence(disputeId, formData) {
    const response = await api.post(`/admin/disputes/${disputeId}/evidence`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  },

  /**
   * Escalate an unresolved dispute to Super Admin
   * POST /api/admin/disputes/:disputeId/escalate
   * @param {number|string} disputeId
   * @param {string} reason
   */
  async escalateDispute(disputeId, reason) {
    const response = await api.post(`/admin/disputes/${disputeId}/escalate`, { reason })
    return response.data
  },

  /**
   * Get equipment belonging to a specific owner within assigned area
   * GET /api/equipment/owner/:ownerId
   */
  async getOwnerEquipment(ownerId) {
    if (!ownerId) return { success: true, count: 0, data: [] }
    const response = await api.get(`/equipment/owner/${ownerId}`)
    return response.data
  },

  /**
   * Get full 2-stage handover and return inspection history for a booking
   * GET /api/bookings/:bookingId/inspections
   */
  async getInspectionHistory(bookingId) {
    if (!bookingId) return null
    const response = await api.get(`/bookings/${bookingId}/inspections`)
    return response.data
  },

  /**
   * Search available verified equipment (for assisted booking machinery lookup)
   * GET /api/equipment/search
   */
  async searchEquipment(params = {}) {
    const response = await api.get('/equipment/search', { params })
    return response.data
  },

  /**
   * Get single equipment details with media
   * GET /api/equipment/:equipmentId
   */
  async getEquipmentDetails(equipmentId) {
    if (!equipmentId) return null
    const response = await api.get(`/equipment/${equipmentId}`)
    return response.data
  },
}

export default areaAdminService
