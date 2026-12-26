import axios from 'axios'
import { getFriendlyErrorMessage } from '../i18n/errorMessages'

// Resolve API base URL from Vite environment variable with safe fallback
const rawBaseURL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  'http://localhost:5000'
const apiBaseURL = rawBaseURL.endsWith('/api')
  ? rawBaseURL
  : `${rawBaseURL.replace(/\/+$/, '')}/api`

const api = axios.create({
  baseURL: apiBaseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

function getCurrentLanguage() {
  try {
    const lang = localStorage.getItem('agrirent_language')
    return lang === 'te' ? 'te' : 'en'
  } catch {
    return 'en'
  }
}

// Request Interceptor: Attach JWT authorization header if present
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response Interceptor: Normalize responses, refresh notifications after state changes, and humanize error messages
api.interceptors.response.use(
  (response) => {
    const method = String(response.config?.method || 'get').toLowerCase()
    const url = String(response.config?.url || '')
    if (
      typeof window !== 'undefined' &&
      ['post', 'put', 'patch', 'delete'].includes(method) &&
      !url.includes('/notifications') &&
      !url.includes('/auth/login')
    ) {
      window.dispatchEvent(new CustomEvent('agrirent:refresh-notifications'))
    }
    return response
  },
  (error) => {
    const rawMessage =
      error.response?.data?.message ||
      error.message ||
      'Unable to connect to AgriRent server. Please check your network.'

    const status = error.response?.status || 500
    const reqUrl = String(error.config?.url || '')
    const isCredentialRequest =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/change-password') ||
      reqUrl.includes('/auth/password-reset') ||
      reqUrl.includes('/auth/otp')

    if (status === 401 && !isCredentialRequest && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('agrirent:unauthorized'))
    }

    const message = getFriendlyErrorMessage(rawMessage, status, getCurrentLanguage())

    const normalizedError = {
      status,
      message,
      rawMessage,
      data: error.response?.data || null,
      originalError: error,
    }

    return Promise.reject(normalizedError)
  }
)

/**
 * Health check utility to probe the AgriRent backend connection
 */
export const checkApiHealth = async () => {
  const response = await api.get('/health')
  return response.data
}

export default api
