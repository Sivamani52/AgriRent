import { useState, useEffect, useCallback, useMemo } from 'react'
import AuthContext from './AuthContext'
import authService from '../services/authService'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  // Helper to map role to corresponding dashboard URL
  const getRoleDashboardPath = useCallback((userRole) => {
    switch (userRole?.toUpperCase()) {
      case 'FARMER':
        return '/farmer/dashboard'
      case 'OWNER':
        return '/owner/dashboard'
      case 'AREA_ADMIN':
        return '/area-admin/dashboard'
      case 'SUPER_ADMIN':
        return '/super-admin/dashboard'
      default:
        return '/'
    }
  }, [])

  // Persist session tokens according to rememberMe preference
  const saveSession = useCallback((authToken, authUser, rememberMe = true) => {
    setToken(authToken)
    setUser(authUser)

    if (rememberMe) {
      localStorage.setItem('token', authToken)
      localStorage.setItem('user', JSON.stringify(authUser))
      sessionStorage.removeItem('token')
      sessionStorage.removeItem('user')
    } else {
      sessionStorage.setItem('token', authToken)
      sessionStorage.setItem('user', JSON.stringify(authUser))
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    }
  }, [])

  // Clear session from all client storage
  const clearSession = useCallback(() => {
    setToken(null)
    setUser(null)
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')
  }, [])

  // Initialize and validate session freshness on application load
  useEffect(() => {
    let isMounted = true

    const initAuth = async () => {
      const storedToken =
        localStorage.getItem('token') || sessionStorage.getItem('token')
      const storedUser =
        localStorage.getItem('user') || sessionStorage.getItem('user')

      if (!storedToken) {
        if (isMounted) setIsLoading(false)
        return
      }

      setToken(storedToken)
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser))
        } catch {
          // ignore corrupted local state
        }
      }

      // Verify token with backend
      try {
        const res = await authService.getCurrentUser()
        if (isMounted && res.success && res.data) {
          setUser((prev) => ({ ...prev, ...res.data }))
          if (localStorage.getItem('token')) {
            localStorage.setItem('user', JSON.stringify(res.data))
          } else {
            sessionStorage.setItem('user', JSON.stringify(res.data))
          }
        }
      } catch {
        if (isMounted) {
          clearSession()
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    initAuth()

    return () => {
      isMounted = false
    }
  }, [clearSession])

  // Login handler
  const login = useCallback(
    async ({ email, phone, identifier, password, rememberMe = true }) => {
      const res = await authService.login({ email, phone, identifier, password })
      if (res.success && res.data?.token && res.data?.user) {
        saveSession(res.data.token, res.data.user, rememberMe)
        return res
      }
      throw new Error(res.message || 'Login failed')
    },
    [saveSession]
  )

  // Registration handler
  const register = useCallback(async (formData) => {
    const res = await authService.register(formData)
    return res
  }, [])

  // OTP verification handler (activates account and returns JWT token)
  const verifyOTP = useCallback(
    async ({ email, phone, identifier, otp, rememberMe = true }) => {
      const res = await authService.verifyOTP({ email, phone, identifier, otp })
      if (res.success && res.data?.token && res.data?.user) {
        saveSession(res.data.token, res.data.user, rememberMe)
        return res
      }
      return res
    },
    [saveSession]
  )

  // Refresh current user data from backend
  const refreshUser = useCallback(async () => {
    try {
      const res = await authService.getCurrentUser()
      if (res.success && res.data) {
        setUser((prev) => ({ ...prev, ...res.data }))
        if (localStorage.getItem('token')) {
          localStorage.setItem('user', JSON.stringify(res.data))
        } else {
          sessionStorage.setItem('user', JSON.stringify(res.data))
        }
        return res.data
      }
    } catch {
      // ignore
    }
  }, [])

  // Logout handler
  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value = useMemo(
    () => ({
      user,
      token,
      role: user?.role || null,
      isAuthenticated: Boolean(user && token),
      isLoading,
      login,
      register,
      verifyOTP,
      logout,
      setUser,
      refreshUser,
      getRoleDashboardPath,
    }),
    [
      user,
      token,
      isLoading,
      login,
      register,
      verifyOTP,
      logout,
      refreshUser,
      getRoleDashboardPath,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
