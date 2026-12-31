import api from './api'

/**
 * AgriRent Authentication Service
 * Interacts directly with backend endpoints: /api/auth/* and /api/locations
 */
export const authService = {
  /**
   * Register a new user (FARMER or OWNER)
   * POST /api/auth/register
   */
  async register({
    full_name,
    phone,
    email,
    password,
    role,
    location_id,
    address,
    latitude,
    longitude,
    state,
    district,
    mandal,
    village,
    pin_code,
    location_source,
  }) {
    const payload = {
      full_name: full_name?.trim(),
      phone: phone?.trim(),
      email: email?.trim().toLowerCase(),
      password,
      role: role?.toUpperCase(),
    }

    if (location_id) {
      payload.location_id = Number(location_id)
    }
    if (address && address.trim()) {
      payload.address = address.trim()
    }
    if (latitude !== undefined && latitude !== null && latitude !== '' &&
        longitude !== undefined && longitude !== null && longitude !== '') {
      payload.latitude = Number(latitude)
      payload.longitude = Number(longitude)
    }
    if (state && state.trim()) payload.state = state.trim()
    if (district && district.trim()) payload.district = district.trim()
    if (mandal && mandal.trim()) payload.mandal = mandal.trim()
    if (village && village.trim()) payload.village = village.trim()
    if (pin_code && String(pin_code).trim()) payload.pin_code = String(pin_code).trim()
    if (location_source) payload.location_source = location_source

    const response = await api.post('/auth/register', payload)
    return response.data
  },

  /**
   * Self-register / Apply to become an Area Admin (requires Super Admin approval)
   * POST /api/auth/area-admin/apply
   */
  async applyAreaAdmin(data) {
    let payloadToSend
    if (data instanceof FormData) {
      payloadToSend = data
    } else {
      const fd = new FormData()
      const fields = [
        'full_name',
        'email',
        'phone',
        'password',
        'location_id',
        'state',
        'district',
        'mandal',
        'village',
        'pin_code',
        'latitude',
        'longitude',
        'location_source',
        'proposed_office_address',
        'application_reason',
      ]
      fd.append('role', 'AREA_ADMIN')
      fields.forEach((key) => {
        const val = data?.[key]
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          fd.append(key, key === 'email' ? String(val).trim().toLowerCase() : String(val).trim())
        }
      })
      if (data?.profile_image instanceof File) {
        fd.append('profile_image', data.profile_image)
      }
      payloadToSend = fd
    }

    const response = await api.post('/auth/area-admin/apply', payloadToSend, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  },

  /**
   * Read logged-in Area Admin applicant's status (scoped status token)
   * GET /api/auth/area-admin/application-status
   */
  async getAreaAdminApplicationStatus() {
    const response = await api.get('/auth/area-admin/application-status')
    return response.data
  },

  /**
   * Logout scoped Area Admin applicant status session
   * POST /api/auth/area-admin/logout
   */
  async logoutApplicantStatus() {
    try {
      const response = await api.post('/auth/area-admin/logout')
      return response.data
    } catch {
      return { success: true }
    }
  },

  /**
   * Dispatch registration OTP
   * POST /api/auth/otp/send
   */
  async sendOTP({ email, phone, identifier }) {
    const target = email || identifier || phone
    const response = await api.post('/auth/otp/send', {
      identifier: target?.trim(),
      email: email?.trim(),
    })
    return response.data
  },

  /**
   * Verify registration OTP and activate account
   * POST /api/auth/otp/verify
   */
  async verifyOTP({ email, phone, identifier, otp }) {
    const target = email || identifier || phone
    const response = await api.post('/auth/otp/verify', {
      identifier: target?.trim(),
      email: email?.trim(),
      otp: String(otp).trim(),
    })
    return response.data
  },

  /**
   * Login with email/phone and password
   * POST /api/auth/login
   */
  async login({ identifier, email, phone, password }) {
    const loginTarget = email || identifier || phone
    const response = await api.post('/auth/login', {
      identifier: loginTarget?.trim(),
      password,
    })
    return response.data
  },

  /**
   * Logout current session
   * POST /api/auth/logout
   */
  async logout() {
    try {
      const response = await api.post('/auth/logout')
      return response.data
    } catch {
      // Even if network fails, client-side logout will proceed
      return { success: true }
    }
  },

  /**
   * Fetch current authenticated user details
   * GET /api/auth/me
   */
  async getCurrentUser() {
    const response = await api.get('/auth/me')
    return response.data
  },

  /**
   * Request password reset OTP
   * POST /api/auth/password-reset/request
   */
  async requestPasswordReset({ email, phone, identifier }) {
    const target = email || identifier || phone
    const response = await api.post('/auth/password-reset/request', {
      identifier: target?.trim(),
      email: email?.trim(),
    })
    return response.data
  },

  /**
   * Verify password reset OTP to receive short-lived reset token
   * POST /api/auth/password-reset/verify
   */
  async verifyPasswordResetOTP({ email, phone, identifier, otp }) {
    const target = email || identifier || phone
    const response = await api.post('/auth/password-reset/verify', {
      identifier: target?.trim(),
      email: email?.trim(),
      otp: String(otp).trim(),
    })
    return response.data
  },

  /**
   * Submit new password using reset authorization token
   * POST /api/auth/password-reset/reset
   */
  async resetPassword({ reset_token, new_password, confirm_password }) {
    const response = await api.post('/auth/password-reset/reset', {
      reset_token,
      new_password,
      confirm_password,
    })
    return response.data
  },

  /**
   * Fetch registered locations for equipment owner & farmer location selection
   * GET /api/locations
   */
  async getLocations(params = {}) {
    const response = await api.get('/locations', { params: { limit: 100, ...params } })
    return response.data
  },

  /**
   * Update authenticated user profile
   * PUT /api/auth/profile
   * Preserves all supported profile, geo location, and owner payout fields
   */
  async updateProfile(data = {}) {
    const {
      full_name,
      address,
      location_id,
      geo_state,
      geo_district,
      geo_mandal,
      geo_village,
      geo_pin_code,
      geo_location_source,
      latitude,
      longitude,
      upi_id,
      account_holder_name,
      bank_account_number,
      ifsc_code,
      bank_name,
    } = data

    const payload = {}
    if (full_name !== undefined) payload.full_name = full_name.trim()
    if (address !== undefined) payload.address = address?.trim() || null
    if (location_id !== undefined) payload.location_id = location_id ? Number(location_id) : null
    if (geo_state !== undefined) payload.geo_state = geo_state
    if (geo_district !== undefined) payload.geo_district = geo_district
    if (geo_mandal !== undefined) payload.geo_mandal = geo_mandal
    if (geo_village !== undefined) payload.geo_village = geo_village
    if (geo_pin_code !== undefined) payload.geo_pin_code = geo_pin_code
    if (geo_location_source !== undefined) payload.geo_location_source = geo_location_source
    if (latitude !== undefined) payload.latitude = latitude
    if (longitude !== undefined) payload.longitude = longitude
    if (upi_id !== undefined) payload.upi_id = upi_id
    if (account_holder_name !== undefined) payload.account_holder_name = account_holder_name
    if (bank_account_number !== undefined) payload.bank_account_number = bank_account_number
    if (ifsc_code !== undefined) payload.ifsc_code = ifsc_code
    if (bank_name !== undefined) payload.bank_name = bank_name

    const response = await api.put('/auth/profile', payload)
    return response.data
  },

  /**
   * Upload optional profile picture for SUPER_ADMIN or AREA_ADMIN
   * POST /api/auth/profile/avatar
   */
  async uploadAdminAvatar(file) {
    const formData = new FormData()
    formData.append('avatar', file)
    const response = await api.post('/auth/profile/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  },

  /**
   * Remove optional profile picture for SUPER_ADMIN or AREA_ADMIN
   * DELETE /api/auth/profile/avatar
   */
  async removeAdminAvatar() {
    const response = await api.delete('/auth/profile/avatar')
    return response.data
  },

  /**
   * Change password for authenticated session
   * POST /api/auth/change-password
   */
  async changePassword({ current_password, new_password, confirm_password }) {
    const response = await api.post('/auth/change-password', {
      current_password,
      new_password,
      confirm_password,
    })
    return response.data
  },
}

export default authService
