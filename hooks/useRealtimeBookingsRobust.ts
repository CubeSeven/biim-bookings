"use client"

import { useEffect, useState, useCallback, useRef } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'

interface BookingUpdate {
  type: 'booking_update' | 'connected' | 'ping'
  data?: {
    action: 'created' | 'updated' | 'deleted'
    booking: any
  }
}

export function useRealtimeBookingsRobust(onBookingUpdate?: (update: BookingUpdate) => void) {
  const { user } = useAuth()
  const [isConnected, setIsConnected] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('connecting')
  const [retryCount, setRetryCount] = useState(0)
  const [quality, setQuality] = useState<'excellent' | 'good' | 'fair' | 'poor' | null>(null)
  const [error, setError] = useState<string | null>(null)
  
  const eventSourceRef = useRef<EventSource | null>(null)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const onBookingUpdateRef = useRef(onBookingUpdate)
  const manualCloseRef = useRef(false)
  const lastUpdateRef = useRef<number>(0)
  
  // Update callback ref when callback changes
  useEffect(() => {
    onBookingUpdateRef.current = onBookingUpdate
  }, [onBookingUpdate])
  
  // Force refresh function
  const forceRefresh = useCallback(async () => {
    console.log('[RealtimeRobust] Force refreshing bookings')
    try {
      const response = await fetch('/api/bookings', {
        credentials: 'include',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      })
      
      if (!response.ok) {
        throw new Error('Failed to refresh bookings')
      }
      
      const data = await response.json()
      const update: BookingUpdate = {
        type: 'booking_update',
        data: {
          action: 'updated',
          booking: { id: 'force-refresh', data: data.data }
        }
      }
      
      if (onBookingUpdateRef.current) {
        onBookingUpdateRef.current(update)
      }
      
      console.log('[RealtimeRobust] Refresh completed')
    } catch (error) {
      console.error('[RealtimeRobust] Error refreshing bookings:', error)
      setError('Failed to refresh bookings')
    }
  }, [onBookingUpdate])
  
  // Connect to SSE stream
  const connect = useCallback(() => {
    if (!user || !user.businessSetupComplete) {
      console.log('[RealtimeRobust] Cannot connect: User not authenticated or setup incomplete')
      return
    }
    
    // Clear existing timeout
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
      reconnectTimeoutRef.current = null
    }
    
    // Close existing connection
    if (eventSourceRef.current) {
      manualCloseRef.current = true
      eventSourceRef.current.close()
      eventSourceRef.current = null
    }
    
    const connectionId = `${user.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    console.log(`[RealtimeRobust] ${connectionId} - Connecting to SSE stream`)
    
    setConnectionStatus('connecting')
    setError(null)
    
    const eventSource = new EventSource('/api/admin/bookings/stream', {
      withCredentials: true
    })
    
    eventSourceRef.current = eventSource
    manualCloseRef.current = false
    
    // Connection timeout
    const connectionTimeout = setTimeout(() => {
      if (eventSource.readyState === EventSource.CONNECTING) {
        console.error(`[RealtimeRobust] ${connectionId} - Connection timeout`)
        eventSource.close()
        setConnectionStatus('error')
        setError('Connection timeout')
        setIsConnected(false)
        
        // Try to reconnect with exponential backoff
        if (retryCount < 5) {
          const delay = Math.min(1000 * Math.pow(2, retryCount), 10000)
          reconnectTimeoutRef.current = setTimeout(() => {
            setRetryCount(prev => prev + 1)
            connect()
          }, delay)
        }
      }
    }, 10000)
    
    eventSource.onopen = () => {
      clearTimeout(connectionTimeout)
      console.log(`[RealtimeRobust] ${connectionId} - Connected successfully`)
      
      setConnectionStatus('connected')
      setQuality('excellent')
      setError(null)
      setRetryCount(0)
      setIsConnected(true)
      
      // Force refresh on connection to ensure data is current
      forceRefresh()
    }
    
    eventSource.onmessage = (event) => {
      try {
        const data: BookingUpdate = JSON.parse(event.data)
        console.log(`[RealtimeRobust] ${connectionId} - Received message:`, data)
        
        // Update connection quality
        if (data.type === 'ping') {
          setQuality('excellent')
          return
        }
        
        // Handle booking updates
        if (data.type === 'booking_update' && onBookingUpdateRef.current) {
          const now = Date.now()
          lastUpdateRef.current = now
          
          onBookingUpdateRef.current(data)
          
          // Force a UI refresh every few updates to ensure consistency
          if (now % 30000 < 5000) { // Every 30 seconds, with some randomness
            setTimeout(() => {
              console.log('[RealtimeRobust] Triggering periodic refresh')
              forceRefresh()
            }, Math.random() * 2000)
          }
        } else if (data.type === 'connected') {
          console.log(`[RealtimeRobust] ${connectionId} - Connection confirmed`)
          // Refresh bookings when reconnected
          forceRefresh()
        }
      } catch (error) {
        console.error(`[RealtimeRobust] ${connectionId} - Error parsing message:`, error)
      }
    }
    
    eventSource.onerror = () => {
      clearTimeout(connectionTimeout)
      console.error(`[RealtimeRobust] ${connectionId} - Connection error`)
      
      setConnectionStatus('error')
      setError('Connection failed')
      setIsConnected(false)
      
      // Try to reconnect with exponential backoff
      if (retryCount < 5) {
        const delay = Math.min(1000 * Math.pow(2, retryCount), 10000)
        reconnectTimeoutRef.current = setTimeout(() => {
          setRetryCount(prev => prev + 1)
          connect()
        }, delay)
      }
    }
    
    // Handle connection close
    eventSource.addEventListener('close', () => {
      console.log(`[RealtimeRobust] ${connectionId} - Connection closed`)
      
      if (!manualCloseRef.current) {
        setConnectionStatus('disconnected')
        setIsConnected(false)
        
        // Try to reconnect after a delay
        if (retryCount < 5) {
          const delay = Math.min(1000 * Math.pow(2, retryCount), 10000)
          reconnectTimeoutRef.current = setTimeout(() => {
            setRetryCount(prev => prev + 1)
            connect()
          }, delay)
        }
      }
    })
    
    return eventSource
  }, [user, retryCount, forceRefresh])
  
  // Handle visibility changes
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && user) {
        console.log('[RealtimeRobust] Tab became visible, checking connection')
        
        // If no active connection, try to reconnect
        if (!eventSourceRef.current || eventSourceRef.current.readyState === EventSource.CLOSED) {
          console.log('[RealtimeRobust] Reconnecting due to tab visibility')
          setRetryCount(0) // Reset retry count
          connect()
        } else {
          // Force refresh to ensure data is current
          forceRefresh()
        }
      } else if (document.visibilityState === 'hidden') {
        console.log('[RealtimeRobust] Tab became hidden')
      }
    }
    
    document.addEventListener('visibilitychange', handleVisibilityChange)
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [user, connect, forceRefresh])
  
  // Handle network changes
  useEffect(() => {
    const handleOnline = () => {
      if (user) {
        console.log('[RealtimeRobust] Network restored, reconnecting')
        setRetryCount(0) // Reset retry count
        connect()
      }
    }
    
    const handleOffline = () => {
      console.log('[RealtimeRobust] Network lost')
      if (eventSourceRef.current) {
        manualCloseRef.current = true
        eventSourceRef.current.close()
        eventSourceRef.current = null
      }
      setConnectionStatus('disconnected')
      setIsConnected(false)
    }
    
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [user, connect])
  
  // Initial connection
  useEffect(() => {
    if (user && user.businessSetupComplete) {
      connect()
    }
  }, [user, connect])
  
  // Manual reconnect function
  const manualReconnect = useCallback(() => {
    console.log('[RealtimeRobust] Manual reconnect triggered')
    setRetryCount(0)
    connect()
  }, [connect])
  
  // Cleanup
  useEffect(() => {
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
        reconnectTimeoutRef.current = null
      }
      
      if (eventSourceRef.current) {
        manualCloseRef.current = true
        eventSourceRef.current.close()
        eventSourceRef.current = null
      }
    }
  }, [])
  
  return {
    isConnected,
    status: connectionStatus,
    quality,
    error,
    retryCount,
    manualReconnect,
    forceRefresh
  }
}