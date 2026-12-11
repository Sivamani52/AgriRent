import api from './api'

/**
 * AgriRent Rental Inspection & Handover Service
 * Integrates strictly with /api/bookings/:bookingId/inspections endpoints:
 * - POST  /api/bookings/:bookingId/inspections/initial
 * - PATCH /api/bookings/:bookingId/inspections/initial/confirm
 * - GET   /api/bookings/:bookingId/inspections/initial
 * - POST  /api/bookings/:bookingId/inspections/final
 * - PATCH /api/bookings/:bookingId/inspections/final/confirm
 * - GET   /api/bookings/:bookingId/inspections/final
 * - GET   /api/bookings/:bookingId/inspections
 */
function buildInspectionFormData(payload, files = []) {
  const formData = new FormData()
  formData.append('engine_condition', payload.engine_condition)
  formData.append('tyres_condition', payload.tyres_condition)
  formData.append('body_condition', payload.body_condition)
  formData.append('fuel_level', payload.fuel_level)

  if (payload.odometer_hours !== undefined && payload.odometer_hours !== null && String(payload.odometer_hours).trim() !== '') {
    formData.append('odometer_hours', String(payload.odometer_hours).trim())
  }
  if (payload.checklist_notes !== undefined && payload.checklist_notes !== null && String(payload.checklist_notes).trim() !== '') {
    formData.append('checklist_notes', String(payload.checklist_notes).trim())
  }

  formData.append('is_damage_reported', payload.is_damage_reported ? 'true' : 'false')

  if (payload.damage_description && String(payload.damage_description).trim() !== '') {
    formData.append('damage_description', String(payload.damage_description).trim())
  }

  if (payload.estimated_damage_cost !== undefined && payload.estimated_damage_cost !== null && payload.estimated_damage_cost !== '') {
    formData.append('estimated_damage_cost', String(Number(payload.estimated_damage_cost) || 0))
  }

  if (Array.isArray(files)) {
    for (const file of files.slice(0, 5)) {
      formData.append('media', file)
    }
  }

  return formData
}

export const inspectionService = {
  /**
   * Stage 1: Submit or update Initial Inspection (Pre-Handover)
   * POST /api/bookings/:bookingId/inspections/initial
   */
  async submitInitialInspection(bookingId, payload, files = [], onUploadProgress) {
    const formData = buildInspectionFormData(payload, files)
    const response = await api.post(`/bookings/${bookingId}/inspections/initial`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 60000,
      onUploadProgress,
    })
    return response.data
  },

  /**
   * Stage 1: Confirm Initial Inspection (sign-off for Handover)
   * PATCH /api/bookings/:bookingId/inspections/initial/confirm
   */
  async confirmInitialInspection(bookingId) {
    const response = await api.patch(`/bookings/${bookingId}/inspections/initial/confirm`)
    return response.data
  },

  /**
   * Stage 1: Get Initial Inspection details & media
   * GET /api/bookings/:bookingId/inspections/initial
   */
  async getInitialInspection(bookingId) {
    if (!bookingId) return null
    const response = await api.get(`/bookings/${bookingId}/inspections/initial`)
    return response.data
  },

  /**
   * Stage 2: Submit or update Final Return Inspection
   * POST /api/bookings/:bookingId/inspections/final
   */
  async submitFinalInspection(bookingId, payload, files = [], onUploadProgress) {
    const formData = buildInspectionFormData(payload, files)
    const response = await api.post(`/bookings/${bookingId}/inspections/final`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 60000,
      onUploadProgress,
    })
    return response.data
  },

  /**
   * Stage 2: Confirm Final Return Inspection (sign-off for Completion or Dispute)
   * PATCH /api/bookings/:bookingId/inspections/final/confirm
   */
  async confirmFinalInspection(bookingId) {
    const response = await api.patch(`/bookings/${bookingId}/inspections/final/confirm`)
    return response.data
  },

  /**
   * Stage 2: Get Final Return Inspection details & media
   * GET /api/bookings/:bookingId/inspections/final
   */
  async getFinalInspection(bookingId) {
    if (!bookingId) return null
    const response = await api.get(`/bookings/${bookingId}/inspections/final`)
    return response.data
  },

  /**
   * Full 2-Stage Inspection History & Stage Comparison
   * GET /api/bookings/:bookingId/inspections
   */
  async getFullInspectionHistory(bookingId) {
    if (!bookingId) return null
    const response = await api.get(`/bookings/${bookingId}/inspections`)
    return response.data
  },
}

export default inspectionService
