import { useState, useEffect, useCallback, useMemo } from 'react'
import AuthContext from './AuthContext'
import authService from '../services/authService'

function normalizeUser(raw) {
  if (!raw) return null
  const fullName = raw.fullName || raw.full_name || ''
  const farmerId = raw.farmerId ?? raw.farmer_id ?? null
  const ownerId = raw.ownerId ?? raw.owner_id ?? null
  const areaAdminId = raw.areaAdminId ?? raw.area_admin_id ?? null
  const locationId = raw.locationId ?? raw.location_id ?? null
  const profileImageUrl = raw.profile_image_url ?? raw.profileImageUrl ?? null
  return {
    ...raw,
    fullName,
    full_name: fullName,
    profile_image_url: profileImageUrl,
    profileImageUrl,
    ...(farmerId !== null ? { farmerId, farmer_id: farmerId } : {}),
    ...(ownerId !== null ? { ownerId, owner_id: ownerId } : {}),
    ...(areaAdminId !== null ? { areaAdminId, area_admin_id: areaAdminId } : {}),
    ...(locationId !== null ? { locationId, location_id: locationId } : {}),
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  // Helper to map role to corresponding dashboard URL
  const getRoleDashboardPath = useCallback((userOrRole, explicitStatus) => {
    const roleStr =
      typeof userOrRole === 'string'
        ? userOrRole?.toUpperCase()
        : userOrRole?.role?.toUpperCase()
    const statusStr = (
      explicitStatus ||
      (typeof userOrRole === 'object' ? userOrRole?.status : null) ||
      ''
    ).toUpperCase()

    switch (roleStr) {
      case 'FARMER':
        return '/farmer/dashboard'
      case 'OWNER':
        return '/owner/dashboard'
      case 'AREA_ADMIN':
        if (['PENDING_APPROVAL', 'REJECTED'].includes(statusStr)) {
          return '/area-admin/application-status'
        }
        return '/area-admin/dashboard'
      case 'SUPER_ADMIN':
        return '/super-admin/dashboard'
      default:
        return '/'
    }
  }, [])

  // Persist session tokens according to rememberMe preference
  const saveSession = useCallback((authToken, authUser, rememberMe = true) => {
    const normalized = normalizeUser(authUser)
    setToken(authToken)
    setUser(normalized)

    if (rememberMe) {
      localStorage.setItem('token', authToken)
      localStorage.setItem('user', JSON.stringify(normalized))
      sessionStorage.removeItem('token')
      sessionStorage.removeItem('user')
    } else {
      sessionStorage.setItem('token', authToken)
      sessionStorage.setItem('user', JSON.stringify(normalized))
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
      let parsedStored = null
      if (storedUser) {
        try {
          parsedStored = normalizeUser(JSON.parse(storedUser))
          setUser(parsedStored)
        } catch {
          // ignore corrupted local state
        }
      }

      const isApplicantSession =
        parsedStored?.role === 'AREA_ADMIN' &&
        (['PENDING_APPROVAL', 'REJECTED'].includes(parsedStored?.status) ||
          parsedStored?.applicationStatusOnly)

      // Verify token with backend
      try {
        if (isApplicantSession) {
          const res = await authService.getAreaAdminApplicationStatus()
          if (isMounted && res.success && res.data) {
            if (res.data.accountStatus === 'ACTIVE') {
              // Application approved; clear limited status-only session so user logs in for full JWT
              clearSession()
            } else {
              const app = res.data.application || {}
              const merged = normalizeUser({
                ...(parsedStored || {}),
                id: res.data.userId,
                fullName: res.data.fullName,
                email: res.data.email,
                phone: res.data.phone,
                role: res.data.role,
                status: res.data.accountStatus,
                profile_image_url: res.data.profileImageUrl,
                applicationStatusOnly: true,
                applicationStatus: app.status || res.data.accountStatus,
                rejectionReason: app.rejection_reason || null,
                canReapply: Boolean(app.can_reapply),
              })
              setUser(merged)
              if (localStorage.getItem('token')) {
                localStorage.setItem('user', JSON.stringify(merged))
              } else {
                sessionStorage.setItem('user', JSON.stringify(merged))
              }
            }
          }
        } else {
          const res = await authService.getCurrentUser()
          if (isMounted && res.success && res.data) {
            setUser((prev) => {
              const merged = normalizeUser({ ...(prev || {}), ...res.data })
              if (localStorage.getItem('token')) {
                localStorage.setItem('user', JSON.stringify(merged))
              } else {
                sessionStorage.setItem('user', JSON.stringify(merged))
              }
              return merged
            })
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

    const handleUnauthorized = () => {
      if (isMounted) {
        clearSession()
      }
    }
    window.addEventListener('agrirent:unauthorized', handleUnauthorized)

    return () => {
      isMounted = false
      window.removeEventListener('agrirent:unauthorized', handleUnauthorized)
    }
  }, [clearSession])

  // Login handler
  const login = useCallback(
    async ({ email, phone, identifier, password, rememberMe = true }) => {
      const res = await authService.login({ email, phone, identifier, password })
      if (res.success && res.data?.token && res.data?.user) {
        const sessionUser = res.data.applicationStatusOnly
          ? { ...res.data.user, applicationStatusOnly: true }
          : res.data.user
        saveSession(res.data.token, sessionUser, rememberMe)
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
        let mergedUser = null
        setUser((prev) => {
          mergedUser = normalizeUser({ ...(prev || {}), ...res.data })
          if (localStorage.getItem('token')) {
            localStorage.setItem('user', JSON.stringify(mergedUser))
          } else {
            sessionStorage.setItem('user', JSON.stringify(mergedUser))
          }
          return mergedUser
        })
        return mergedUser || normalizeUser(res.data)
      }
    } catch {
      // ignore
    }
  }, [])

  // Logout handler
  const logout = useCallback(async () => {
    try {
      if (
        user?.applicationStatusOnly ||
        ['PENDING_APPROVAL', 'REJECTED'].includes(user?.status)
      ) {
        await authService.logoutApplicantStatus()
      } else {
        await authService.logout()
      }
    } finally {
      clearSession()
    }
  }, [clearSession, user?.applicationStatusOnly, user?.status])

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
