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

  const fetchBusinessSettings = async () => {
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

      const data = await response.json()
      const mergedBusiness = mergeWithDefaults(data.data)
      setBusiness(mergedBusiness as Business)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load business settings')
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