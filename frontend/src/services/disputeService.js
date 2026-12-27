import api from './api'

/**
 * AgriRent Complaints & Dispute Management Service
 * Interfaces strictly with verified backend routes:
 * - PATCH /api/payments/:paymentId/refund/dispute          (FARMER)
 * - GET   /api/admin/refund-disputes                        (AREA_ADMIN, SUPER_ADMIN)
 * - PUT   /api/admin/disputes/:disputeId/investigation      (AREA_ADMIN, SUPER_ADMIN)
 * - POST  /api/admin/disputes/:disputeId/evidence           (AREA_ADMIN, SUPER_ADMIN, OWNER, FARMER)
 * - POST  /api/admin/disputes/:disputeId/escalate           (AREA_ADMIN)
 * - GET   /api/admin/super/disputes                         (SUPER_ADMIN)
 * - GET   /api/admin/super/disputes/:disputeId              (SUPER_ADMIN)
 * - POST  /api/admin/super/disputes/:disputeId/request-evidence (SUPER_ADMIN)
 * - POST  /api/admin/super/disputes/:disputeId/decide       (SUPER_ADMIN)
 */
export const disputeService = {
  async submitProblemReport({ booking_id, problem_category, description, files = [] }) {
    const formData = new FormData()
    formData.append('booking_id', String(booking_id))
    formData.append('problem_category', problem_category)
    formData.append('description', String(description).trim())
    for (const file of files.slice(0, 5)) {
      formData.append('evidence', file)
    }
    const response = await api.post('/disputes/report-problem', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    })
    return response.data
  },

  async getMyProblemReports() {
    const response = await api.get('/disputes/my')
    return response.data
  },

  async raiseRefundDispute(paymentId, reason) {
    const response = await api.patch(`/payments/${paymentId}/refund/dispute`, {
      reason: String(reason).trim(),
    })
    return response.data
  },

  async getAreaDisputes(params = {}) {
    const response = await api.get('/admin/refund-disputes', { params })
    return response.data
  },

  async getSuperAdminDisputes(params = {}) {
    const response = await api.get('/admin/super/disputes', { params })
    return response.data
  },

  async getSuperAdminDossier(disputeId) {
    if (!disputeId) return null
    const response = await api.get(`/admin/super/disputes/${disputeId}`)
    return response.data
  },

  async updateInvestigation(disputeId, payload) {
    const response = await api.put(`/admin/disputes/${disputeId}/investigation`, payload)
    return response.data
  },

  async uploadEvidence(disputeId, { files = [], file = null, title, description, evidence_type }) {
    const formData = new FormData()
    const list = files.length > 0 ? files : file ? [file] : []
    for (const item of list.slice(0, 5)) {
      formData.append('evidence', item)
    }
    if (title) formData.append('title', title.trim())
    if (description) formData.append('description', description.trim())
    if (evidence_type) formData.append('evidence_type', evidence_type)

    const response = await api.post(`/admin/disputes/${disputeId}/evidence`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    })
    return response.data
  },

  async escalateToSuperAdmin(disputeId, reason) {
    const response = await api.post(`/admin/disputes/${disputeId}/escalate`, {
      reason: String(reason).trim(),
    })
    return response.data
  },

  async requestAdditionalEvidence(disputeId, instructions) {
    const response = await api.post(`/admin/super/disputes/${disputeId}/request-evidence`, {
      instructions: String(instructions).trim(),
    })
    return response.data
  },

  async submitFinalDecision(disputeId, payload) {
    const response = await api.post(`/admin/super/disputes/${disputeId}/decide`, payload)
    return response.data
  },
}

export default disputeService
