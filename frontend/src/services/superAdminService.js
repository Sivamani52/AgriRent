import api from './api'

/**
 * Super Admin Service
 * Interfaces strictly with verified backend endpoints authorized for SUPER_ADMIN:
 * - /api/admin/super/users
 * - /api/admin/super/users/:userId/account-action
 * - /api/admin/super/users/:userId/audit-history
 * - /api/admin/super/area-admins
 * - /api/admin/super/area-admins/:areaAdminId/location
 * - /api/equipment/admin/pending
 * - /api/equipment/owner/:ownerId
 * - /api/equipment/:equipmentId
 * - /api/equipment/:equipmentId/status
 * - /api/equipment/:equipmentId/verification
 * - /api/bookings
 * - /api/bookings/:bookingId
 * - /api/bookings/:bookingId/cancel
 * - /api/bookings/:bookingId/inspections
 * - /api/payments/booking/:bookingId
 * - /api/payments/refunds
 * - /api/admin/super/disputes
 * - /api/admin/super/disputes/:disputeId
 * - /api/admin/super/disputes/:disputeId/request-evidence
 * - /api/admin/super/disputes/:disputeId/decide
 * - /api/admin/disputes/:disputeId/investigation
 * - /api/admin/disputes/:disputeId/evidence
 * - /api/locations
 * - /api/equipment-categories
 */
export const superAdminService = {
  // =========================================================================
  // USER MANAGEMENT
  // =========================================================================
  async getUsers(params = {}) {
    const response = await api.get('/admin/super/users', { params })
    return response.data
  },

  async getUserAuditHistory(userId) {
    if (!userId) return null
    const response = await api.get(`/admin/super/users/${userId}/audit-history`)
    return response.data
  },

  async executeUserAccountAction(userId, payload) {
    const response = await api.post(`/admin/super/users/${userId}/account-action`, payload)
    return response.data
  },

  // =========================================================================
  // AREA ADMIN MANAGEMENT
  // =========================================================================
  async getAreaAdmins(params = {}) {
    const response = await api.get('/admin/super/area-admins', { params })
    return response.data
  },

  async createAreaAdmin(payload) {
    const response = await api.post('/admin/super/area-admins', payload)
    return response.data
  },

  async updateAreaAdminLocation(areaAdminId, locationId) {
    const response = await api.patch(`/admin/super/area-admins/${areaAdminId}/location`, {
      location_id: Number(locationId),
    })
    return response.data
  },

  async getAreaAdminApplications(params = {}) {
    const response = await api.get('/admin/super/area-admin-applications', { params })
    return response.data
  },

  async getAreaAdminApplicationDetails(applicationId) {
    if (!applicationId) return null
    const response = await api.get(`/admin/super/area-admin-applications/${applicationId}`)
    return response.data
  },

  async approveAreaAdminApplication(applicationId, payload = {}) {
    const response = await api.post(
      `/admin/super/area-admin-applications/${applicationId}/approve`,
      payload
    )
    return response.data
  },

  async rejectAreaAdminApplication(applicationId, payload) {
    const response = await api.post(
      `/admin/super/area-admin-applications/${applicationId}/reject`,
      payload
    )
    return response.data
  },

  async getDriverServiceOverview() {
    const response = await api.get('/admin/super/driver-overview')
    return response.data
  },

  async getBrevoDiagnostics() {
    const response = await api.get('/admin/super/brevo-diagnostics')
    return response.data
  },

  // =========================================================================
  // EQUIPMENT & VERIFICATION
  // =========================================================================
  async getPendingEquipment() {
    const response = await api.get('/equipment/admin/pending')
    return response.data
  },

  async getOwnerEquipment(ownerId) {
    if (!ownerId) return { success: true, count: 0, data: [] }
    const response = await api.get(`/equipment/owner/${ownerId}`)
    return response.data
  },

  async getEquipmentDetails(equipmentId) {
    if (!equipmentId) return null
    const response = await api.get(`/equipment/${equipmentId}`)
    return response.data
  },

  async updateEquipmentStatus(equipmentId, status) {
    const response = await api.patch(`/equipment/${equipmentId}/status`, { status })
    return response.data
  },

  async verifyEquipment(equipmentId, payload) {
    const response = await api.patch(`/equipment/${equipmentId}/verification`, payload)
    return response.data
  },

  /**
   * Fetches all equipment across the entire platform by iterating all registered OWNERs
   * via /api/admin/super/users?role=OWNER and /api/equipment/owner/:ownerId,
   * enriched with owner metadata and location/category lookups.
   */
  async getAllPlatformEquipment() {
    let allOwners = []
    let page = 1
    let totalPages

    do {
      const ownersRes = await api.get('/admin/super/users', {
        params: { role: 'OWNER', page, limit: 100 },
      })
      const batch = Array.isArray(ownersRes?.data?.data) ? ownersRes.data.data : []
      allOwners = allOwners.concat(batch)
      totalPages = ownersRes?.data?.pagination?.totalPages || 1
      page += 1
    } while (page <= totalPages && page <= 20)

    const validOwners = allOwners.filter((u) => u.owner_id)
    const ownerMap = new Map()
    validOwners.forEach((o) => {
      ownerMap.set(Number(o.owner_id), o)
    })

    // Fetch equipment per owner in controlled concurrent chunks
    const equipmentLists = []
    const chunkSize = 8
    for (let i = 0; i < validOwners.length; i += chunkSize) {
      const chunk = validOwners.slice(i, i + chunkSize)
      const results = await Promise.all(
        chunk.map((owner) =>
          api
            .get(`/equipment/owner/${owner.owner_id}`)
            .then((res) => (Array.isArray(res?.data?.data) ? res.data.data : []))
            .catch(() => [])
        )
      )
      results.forEach((items) => equipmentLists.push(...items))
    }

    // Also inspect pending queue in case any listing wasn't matched
    const pendingRes = await api.get('/equipment/admin/pending').catch(() => ({ data: { data: [] } }))
    const pendingItems = Array.isArray(pendingRes?.data?.data) ? pendingRes.data.data : []

    const eqMap = new Map()
    equipmentLists.forEach((item) => {
      const ownerInfo = ownerMap.get(Number(item.owner_id))
      eqMap.set(item.id, {
        ...item,
        owner_name: item.owner_name || ownerInfo?.full_name || 'Equipment Owner',
        owner_email: item.owner_email || ownerInfo?.email || 'N/A',
        owner_phone: item.owner_phone || ownerInfo?.phone || 'N/A',
      })
    })

    pendingItems.forEach((p) => {
      if (!eqMap.has(p.id)) {
        eqMap.set(p.id, p)
      } else {
        const existing = eqMap.get(p.id)
        eqMap.set(p.id, {
          ...existing,
          state: existing.state || p.state,
          district: existing.district || p.district,
          mandal: existing.mandal || p.mandal,
          village: existing.village || p.village,
        })
      }
    })

    return Array.from(eqMap.values()).sort(
      (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
    )
  },

  // =========================================================================
  // BOOKINGS & PAYMENTS
  // =========================================================================
  async getBookings(params = {}) {
    const response = await api.get('/bookings', { params })
    return response.data
  },

  async getBookingDetails(bookingId) {
    if (!bookingId) return null
    const response = await api.get(`/bookings/${bookingId}`)
    return response.data
  },

  async getBookingPayments(bookingId) {
    if (!bookingId) return { success: true, data: [] }
    const response = await api.get(`/payments/booking/${bookingId}`)
    return response.data
  },

  async getBookingInspections(bookingId) {
    if (!bookingId) return null
    const response = await api.get(`/bookings/${bookingId}/inspections`)
    return response.data
  },

  async cancelBooking(bookingId, reason) {
    const response = await api.patch(`/bookings/${bookingId}/cancel`, { reason })
    return response.data
  },

  async getRefunds(params = {}) {
    const response = await api.get('/payments/refunds', { params })
    return response.data
  },

  // =========================================================================
  // COMPLAINTS, DISPUTES & ESCALATIONS
  // =========================================================================
  async getDisputesDashboard(params = {}) {
    const response = await api.get('/admin/super/disputes', { params })
    return response.data
  },

  async getDisputeDossier(disputeId) {
    if (!disputeId) return null
    const response = await api.get(`/admin/super/disputes/${disputeId}`)
    return response.data
  },

  async updateDisputeInvestigation(disputeId, payload) {
    const response = await api.put(`/admin/disputes/${disputeId}/investigation`, payload)
    return response.data
  },

  async uploadDisputeEvidence(disputeId, formData) {
    const response = await api.post(`/admin/disputes/${disputeId}/evidence`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  },

  async requestAdditionalEvidence(disputeId, instructions) {
    const response = await api.post(`/admin/super/disputes/${disputeId}/request-evidence`, {
      instructions,
    })
    return response.data
  },

  async submitFinalDisputeDecision(disputeId, payload) {
    const response = await api.post(`/admin/super/disputes/${disputeId}/decide`, payload)
    return response.data
  },

  // =========================================================================
  // LOCATIONS & CATEGORIES
  // =========================================================================
  async getLocations(params = {}) {
    const response = await api.get('/locations', { params: { limit: 200, ...params } })
    return response.data
  },

  async getCategories(params = {}) {
    const response = await api.get('/equipment-categories', { params })
    return response.data
  },
}

export default superAdminService
