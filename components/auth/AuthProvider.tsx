'use client'

import { createContext, useContext, useEffect, useState, ReactNode, useMemo, useCallback } from "react"

interface User {
  id: string
  email: string
  name: string
  role: string
  businessSetupComplete: boolean
  phone?: string
  image?: string
}

interface AuthContextType {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  register: (email: string, password: string, name: string, businessType?: string) => Promise<{ success: boolean; error?: string }>
  logout: () => void
  completeBusinessSetup: () => void
  updateUser: (updatedData: Partial<User>) => void
  refreshUser: () => Promise<void>
  authenticatedFetch: (url: string, options?: RequestInit) => Promise<Response>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

// useSession hook that mimics next-auth
export function useSession() {
  const { user, isLoading, updateUser } = useAuth()

  const data = useMemo(() => (user ? { user, expires: "2025-12-31T23:59:59.999Z" } : null), [user])

  const status = useMemo(() => (isLoading ? "loading" : (user ? "authenticated" : "unauthenticated")), [isLoading, user])

  const update = useCallback(async (updateData: any) => {
    if (updateData?.user) {
      updateUser(updateData.user)
    }
  }, [updateUser])

  return useMemo(() => ({
    data,
    status,
    update,
  }), [data, status, update])
}

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Function to check current session with server
  const refreshUser = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/session', {
        method: 'GET',
        credentials: 'include', // Include cookies
      })

      if (response.ok) {
        const data = await response.json()
        if (data.user) {
          setUser(data.user)
          // Store CSRF token for form submissions
          const csrfToken = response.headers.get('x-csrf-token')
          if (csrfToken) {
            sessionStorage.setItem('csrf-token', csrfToken)
          }
        } else {
          setUser(null)
        }
      } else {
        setUser(null)
      }
    } catch (error) {
      console.error('Session check failed:', error)
      setUser(null)
    }
  }, [])

  // Function to refresh access token
  const refreshAccessToken = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include', // Include cookies
      })

      if (response.ok) {
        const data = await response.json()
        return data.success
      }
      return false
    } catch (error) {
      console.error('Token refresh failed:', error)
      return false
    }
  }, [])

  // Function to make authenticated API calls with auto-refresh
  const authenticatedFetch = useCallback(async (url: string, options: RequestInit = {}) => {
    // Function to get fresh CSRF token
    const getFreshCSRFToken = async () => {
      try {
        const sessionResponse = await fetch('/api/auth/session', {
          method: 'GET',
          credentials: 'include',
        })
        
        if (sessionResponse.ok) {
          const newCsrfToken = sessionResponse.headers.get('x-csrf-token')
          if (newCsrfToken && typeof window !== 'undefined') {
            sessionStorage.setItem('csrf-token', newCsrfToken)
            return newCsrfToken
          }
        }
      } catch (error) {
        console.error('Failed to get fresh CSRF token:', error)
      }
      return null
    }

    // Get CSRF token from sessionStorage, or fetch fresh one if not available
    let csrfToken = typeof window !== 'undefined' ? sessionStorage.getItem('csrf-token') : null
    
    // If no CSRF token, fetch a fresh one
    if (!csrfToken) {
      csrfToken = await getFreshCSRFToken()
    }

    // Add CSRF token to headers
    const headers = {
      ...options.headers,
      ...(csrfToken && { 'x-csrf-token': csrfToken }),
    }

    let response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    })

    // If 401 or 403 (CSRF token invalid), try to refresh token and retry once
    if (response.status === 401 || response.status === 403) {
      // First try to refresh access token for 401
      if (response.status === 401) {
        const refreshed = await refreshAccessToken()
        if (!refreshed) {
          return response
        }
      }
      
      // Get fresh CSRF token
      const freshCsrfToken = await getFreshCSRFToken()
      
      // Retry the original request with fresh CSRF token
      response = await fetch(url, {
        ...options,
        headers: {
          ...options.headers,
          ...(freshCsrfToken && { 'x-csrf-token': freshCsrfToken }),
        },
        credentials: 'include',
      })
    }

    return response
  }, [refreshAccessToken])

  useEffect(() => {
    // Check for existing session on mount
    refreshUser().finally(() => setIsLoading(false))
  }, [refreshUser])

  const login = async (email: string, password: string) => {
    setIsLoading(true)

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include', // Include cookies
        body: JSON.stringify({ email, password }),
      })

      const data = await response.json()

      if (!response.ok) {
        return { success: false, error: data.error || 'Login failed' }
      }

      if (data.success && data.data?.user) {
        setUser(data.data.user)
        return { success: true }
      } else {
        return { success: false, error: 'Invalid response from server' }
      }
    } catch (error) {
      console.error('Login error:', error)
      return { success: false, error: 'Login failed. Please try again.' }
    } finally {
      setIsLoading(false)
    }
  }

  const register = async (email: string, password: string, name: string, businessType?: string) => {
    setIsLoading(true)

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include', // Include cookies
        body: JSON.stringify({ email, password, name, businessType }),
      })

      const data = await response.json()

      if (!response.ok) {
        return { success: false, error: data.error || 'Registration failed' }
      }

      if (data.success) {
        // Registration successful, user needs to verify email
        return { success: true }
      } else {
        return { success: false, error: 'Invalid response from server' }
      }
    } catch (error) {
      console.error('Registration error:', error)
      return { success: false, error: 'Registration failed. Please try again.' }
    } finally {
      setIsLoading(false)
    }
  }

  const logout = async () => {
    try {
      // Call logout API to invalidate server session
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      })
    } catch (error) {
      console.error('Logout API call failed:', error)
    } finally {
      // Always clear local state
      setUser(null)
    }
  }

  const completeBusinessSetup = () => {
    if (user) {
      const updatedUser = { ...user, businessSetupComplete: true }
      setUser(updatedUser)
    }
  }

  const updateUser = (updatedData: Partial<User>) => {
    if (user) {
      const updatedUser = { ...user, ...updatedData }
      setUser(updatedUser)
    }
  }

  const value: AuthContextType = {
    user,
    isLoading,
    login,
    register,
    logout,
    completeBusinessSetup,
    updateUser,
    refreshUser,
    authenticatedFetch,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
