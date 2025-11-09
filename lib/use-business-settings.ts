import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'

import { Business } from '@prisma/client'
import { mergeWithDefaults } from '@/lib/business-settings'

interface UseBusinessSettingsReturn {
  business: Business | null
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useBusinessSettings(): UseBusinessSettingsReturn {
  const { data: session } = useSession()
  const [business, setBusiness] = useState<Business | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Reset state when session changes
  useEffect(() => {
    if (!session) {
      setBusiness(null)
      setLoading(false)
      setError(null)
    }
  }, [session])

  const fetchBusinessSettings = async () => {
    // Skip during build time
    if (typeof window === 'undefined' && process.env.NEXT_PHASE === 'phase-production-build') {
      setLoading(false)
      return
    }
    
    if (!session?.user) {
      setLoading(false)
      return
    }

    try {
      setError(null)
      const response = await fetch('/api/business')

      if (!response.ok) {
        if (response.status === 404) {
          // No business found - this is ok for new users
          setBusiness(null)
          return
        }
        throw new Error('Failed to fetch business settings')
      }

      let data
      try {
        data = await response.json()
      } catch (e) {
        console.error('Failed to parse JSON response:', e)
        setBusiness(null)
        return
      }
      
      // Check if data exists and has the expected structure
      if (!data || !data.data) {
        console.error('Invalid response structure:', data)
        setBusiness(null)
        return
      }
      
      const mergedBusiness = mergeWithDefaults(data.data)
      setBusiness(mergedBusiness as Business)
    } catch (err) {
      // Don't set error during build time
      if (typeof window !== 'undefined' || process.env.NEXT_PHASE !== 'phase-production-build') {
        setError(err instanceof Error ? err.message : 'Failed to load business settings')
      }
      setBusiness(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBusinessSettings()
  }, [session])

  return {
    business,
    loading,
    error,
    refetch: fetchBusinessSettings,
  }
}