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

interface ConnectionStatus {
  isConnected: boolean
  status: 'connecting' | 'connected' | 'disconnected' | 'error'
  quality: 'excellent' | 'good' | 'fair' | 'poor' | null
  error: string | null
  retryCount: number
}

export function useRealtimeBookingsV2(onBookingUpdate?: (update: BookingUpdate) => void) {
  const { user } = useAuth()
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    isConnected: false,
    status: 'connecting',
    quality: null,
    error: null,
    retryCount: 0
  })
  
  const eventSourceRef = useRef<EventSource | null>(null)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const onBookingUpdateRef = useRef(onBookingUpdate)
  const maxRetryAttempts = 10
  const connectionIdRef = useRef<string | null>(null)
  
  // Update callback ref when callback changes
  useEffect(() => {
    onBookingUpdateRef.current = onBookingUpdate
  }, [onBookingUpdate])
  
  // Exponential backoff with jitter
  const getReconnectDelay = (attempt: number): number => {
    const baseDelay = Math.min(1000 * Math.pow(2, attempt), 30000)
    const jitter = Math.random() * 1000
    return baseDelay + jitter
  }
  
  const connect = useCallback(() => {
    if (!user || !user.businessSetupComplete) {
      console.log('[RealtimeV2] Cannot connect: User not authenticated or setup incomplete')
      return
    }
    
    // Clear existing timeout
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
      reconnectTimeoutRef.current = null
    }
    
    // Close existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
      eventSourceRef.current = null
    }
    
    const connectionId = `${user.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    connectionIdRef.current = connectionId
    
    console.log(`[RealtimeV2] ${connectionId} - Connecting to SSE stream`)
    
    setConnectionStatus(prev => ({
      ...prev,
      status: 'connecting',
      error: null
    }))
    
    const eventSource = new EventSource('/api/admin/bookings/stream', {
      withCredentials: true
    })
    
    eventSourceRef.current = eventSource
    
    // Connection timeout
    const connectionTimeout = setTimeout(() => {
      if (eventSource.readyState === EventSource.CONNECTING) {
        console.error(`[RealtimeV2] ${connectionId} - Connection timeout`)
        eventSource.close()
        handleConnectionError('Connection timeout')
      }
    }, 10000)
    
    eventSource.onopen = () => {
      clearTimeout(connectionTimeout)
      console.log(`[RealtimeV2] ${connectionId} - Connected successfully`)
      
      setConnectionStatus({
        isConnected: true,
        status: 'connected',
        quality: 'excellent',
        error: null,
        retryCount: 0
      })
    }
    
    eventSource.onmessage = (event) => {
      try {
        const data: BookingUpdate = JSON.parse(event.data)
        console.log(`[RealtimeV2] ${connectionId} - Received message:`, data)
        
        if (data.type === 'booking_update' && onBookingUpdateRef.current) {
          onBookingUpdateRef.current(data)
        } else if (data.type === 'connected') {
          console.log(`[RealtimeV2] ${connectionId} - Connection confirmed`)
        } else if (data.type === 'ping') {
          // Update connection quality based on ping
          setConnectionStatus(prev => ({
            ...prev,
            quality: 'excellent'
          }))
        }
      } catch (error) {
        console.error(`[RealtimeV2] ${connectionId} - Error parsing message:`, error)
      }
    }
    
    eventSource.onerror = (error) => {
      clearTimeout(connectionTimeout)
      console.error(`[RealtimeV2] ${connectionId} - Connection error:`, error)
      handleConnectionError('Connection failed')
    }
    
    const handleConnectionError = (errorMessage: string) => {
      setConnectionStatus(prev => {
        const newRetryCount = prev.retryCount + 1
        
        if (newRetryCount >= maxRetryAttempts) {
          console.error(`[RealtimeV2] ${connectionId} - Max retry attempts reached`)
          return {
            ...prev,
            status: 'error',
            error: 'Unable to establish connection after multiple attempts',
            retryCount: newRetryCount,
            isConnected: false
          }
        }
        
        const delay = getReconnectDelay(newRetryCount)
        console.log(`[RealtimeV2] ${connectionId} - Will retry in ${delay}ms (attempt ${newRetryCount})`)
        
        reconnectTimeoutRef.current = setTimeout(() => {
          connect()
        }, delay)
        
        return {
          ...prev,
          status: 'connecting',
          error: errorMessage,
          retryCount: newRetryCount,
          isConnected: false
        }
      })
    }
  }, [user])
  
  // Handle visibility changes
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !connectionStatus.isConnected && user) {
        console.log('[RealtimeV2] Tab became visible, reconnecting')
        setConnectionStatus(prev => ({ ...prev, retryCount: 0 })) // Reset retry count
        connect()
      } else if (document.visibilityState === 'hidden') {
        console.log('[RealtimeV2] Tab became hidden, closing connection')
        if (eventSourceRef.current) {
          eventSourceRef.current.close()
          eventSourceRef.current = null
        }
        setConnectionStatus(prev => ({ ...prev, isConnected: false }))
      }
    }
    
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [connectionStatus.isConnected, user, connect])
  
  // Handle network changes
  useEffect(() => {
    const handleOnline = () => {
      if (!connectionStatus.isConnected && user) {
        console.log('[RealtimeV2] Network restored, reconnecting')
        setConnectionStatus(prev => ({ ...prev, retryCount: 0 })) // Reset retry count
        connect()
      }
    }
    
    const handleOffline = () => {
      console.log('[RealtimeV2] Network lost')
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
        eventSourceRef.current = null
      }
      setConnectionStatus(prev => ({ 
        ...prev, 
        isConnected: false,
        status: 'disconnected' 
      }))
    }
    
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [connectionStatus.isConnected, user, connect])
  
  // Initial connection
  useEffect(() => {
    if (user && user.businessSetupComplete) {
      connect()
    }
    
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
      }
    }
  }, [user, connect])
  
  // Manual reconnect function
  const manualReconnect = useCallback(() => {
    console.log('[RealtimeV2] Manual reconnect triggered')
    setConnectionStatus(prev => ({ ...prev, retryCount: 0 })) // Reset retry count
    connect()
  }, [connect])
  
  return {
    ...connectionStatus,
    manualReconnect
  }
}