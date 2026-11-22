import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import { api, getToken, setToken } from '../services/api'
import { resetWarmCache, warmWorkspace } from '../services/prefetch'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(getToken()))

  const clearSession = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  const loadUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null)
      setLoading(false)
      return null
    }
    try {
      const response = await api.get('/auth/me')
      setUser(response.data)
      warmWorkspace(response.data.role)
      return response.data
    } catch {
      clearSession()
      return null
    } finally {
      setLoading(false)
    }
  }, [clearSession])

  useEffect(() => {
    loadUser()
  }, [loadUser])

  useEffect(() => {
    const handleUnauthorized = () => clearSession()
    window.addEventListener('taskorbit:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('taskorbit:unauthorized', handleUnauthorized)
  }, [clearSession])

  const login = useCallback(async (email, password) => {
    const response = await api.post('/auth/login', { email, password })
    setToken(response.data.token)
    setUser(response.data.user)
    // Sign-in also returns the role's dashboard, so the first screen after it
    // renders without waiting on another cold request.
    if (response.data.dashboard) {
      api.prime('/dashboard', undefined, { success: true, data: response.data.dashboard })
    }
    resetWarmCache()
    warmWorkspace(response.data.user.role)
    return response.data.user
  }, [])

  const register = useCallback(async (payload) => {
    const response = await api.post('/auth/register', payload)
    setToken(response.data.token)
    setUser(response.data.user)
    return response.data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      /* the session token is cleared locally regardless */
    }
    clearSession()
    resetWarmCache()
  }, [clearSession])

  const hasRole = useCallback(
    (...roles) => Boolean(user) && roles.flat().includes(user.role),
    [user],
  )

  const value = useMemo(
    () => ({ user, loading, login, register, logout, loadUser, hasRole, isAuthenticated: Boolean(user) }),
    [user, loading, login, register, logout, loadUser, hasRole],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
