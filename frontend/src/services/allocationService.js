import api from './api'

export const allocationService = {
  /**
   * Farmer / Owner: Fetch automatically assigned local Area Admin
   * GET /api/allocation/my-area-admin
   */
  async getMyAreaAdmin() {
    const response = await api.get('/allocation/my-area-admin')
    return response.data
  },

  /**
   * Farmer / Owner: Create a new assistance request routed to assigned Area Admin
   * POST /api/assistance-requests
   */
  async createAssistanceRequest({ category, description, attachment = null }) {
    if (attachment) {
      const formData = new FormData()
      formData.append('category', category)
      formData.append('description', description)
      formData.append('attachment', attachment)
      const response = await api.post('/assistance-requests', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return response.data
    }
    const response = await api.post('/assistance-requests', {
      category,
      description,
    })
    return response.data
  },

  /**
   * Area Admin: View own public profile & separate office address
   * GET /api/area-admin/public-profile
   */
  async getMyAreaAdminPublicProfile() {
    const response = await api.get('/area-admin/public-profile')
    return response.data
  },

  /**
   * Area Admin: Update own public profile & separate office address
   * PUT /api/area-admin/public-profile
   */
  async updateMyAreaAdminPublicProfile(payload) {
    const response = await api.put('/area-admin/public-profile', payload)
    return response.data
  },

  /**
   * Super Admin: View an Area Admin's public profile
   * GET /api/admin/super/area-admins/:areaAdminId/public-profile
   */
  async getSuperAdminAreaAdminPublicProfile(areaAdminId) {
    const response = await api.get(`/admin/super/area-admins/${areaAdminId}/public-profile`)
    return response.data
  },

  /**
   * Super Admin: Update an Area Admin's public profile
   * PUT /api/admin/super/area-admins/:areaAdminId/public-profile
   */
  async updateSuperAdminAreaAdminPublicProfile(areaAdminId, payload) {
    const response = await api.put(`/admin/super/area-admins/${areaAdminId}/public-profile`, payload)
    return response.data
  },

  /**
   * Farmer / Owner: Get user's own assistance requests
   * GET /api/assistance-requests/my
   */
  async getMyAssistanceRequests() {
    const response = await api.get('/assistance-requests/my')
    return response.data
  },

  /**
   * Area Admin / Super Admin: Get assistance requests assigned to them
   * GET /api/assistance-requests/assigned
   */
  async getAssignedAssistanceRequests(params = {}) {
    const response = await api.get('/assistance-requests/assigned', { params })
    return response.data
  },

  /**
   * Area Admin / Super Admin: Update assistance request status or response
   * PATCH /api/assistance-requests/:requestId
   */
  async updateAssistanceRequestStatus(requestId, { status, admin_response }) {
    const response = await api.patch(`/assistance-requests/${requestId}`, {
      status,
      admin_response,
    })
    return response.data
  },

  /**
   * Super Admin: Fetch platform allocation overview, workloads, awaiting users, history
   * GET /api/admin/super/allocations
   */
  async getSuperAdminAllocationsOverview() {
    const response = await api.get('/admin/super/allocations')
    return response.data
  },

  /**
   * Super Admin: Update max workload capacity
   * PATCH /api/admin/super/allocations/workload
   */
  async updateMaxWorkload(maxWorkload) {
    const response = await api.patch('/admin/super/allocations/workload', {
      max_workload: Number(maxWorkload),
    })
    return response.data
  },

  /**
   * Super Admin: Manually assign/reassign a user to a specific active Area Admin
   * PATCH /api/admin/super/allocations/:userId/reassign
   */
  async manualReassignUser(userId, { area_admin_id, reason }) {
    const response = await api.patch(`/admin/super/allocations/${userId}/reassign`, {
      area_admin_id: Number(area_admin_id),
      reason,
    })
    return response.data
  },

  /**
   * Super Admin: Trigger auto nearest Area Admin assignment for a user
   * POST /api/admin/super/allocations/:userId/auto-assign
   */
  async triggerAutoAssignForUser(userId) {
    const response = await api.post(`/admin/super/allocations/${userId}/auto-assign`)
    return response.data
  },
}

export default allocationService
