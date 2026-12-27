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
   * Supported fields: full_name (all), address (FARMER), location_id (FARMER, OWNER)
   */
  async updateProfile({ full_name, address, location_id }) {
    const payload = {}
    if (full_name !== undefined) payload.full_name = full_name.trim()
    if (address !== undefined) payload.address = address?.trim() || null
    if (location_id !== undefined) payload.location_id = location_id ? Number(location_id) : null

    const response = await api.put('/auth/profile', payload)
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
