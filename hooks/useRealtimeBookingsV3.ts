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

export function useRealtimeBookingsV3(onBookingUpdate?: (update: BookingUpdate) => void) {
  const { user } = useAuth()
  const [bookings, setBookings] = useState<any[]>([])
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
  const maxRetryAttempts = 5
  const isManualCloseRef = useRef(false)
  
  // Update callback ref when callback changes
  useEffect(() => {
    onBookingUpdateRef.current = onBookingUpdate
  }, [onBookingUpdate])
  
  // Fetch initial bookings when user is available
  const fetchBookings = useCallback(async () => {
    if (!user) return
    
    try {
      const response = await fetch('/api/bookings', {
        credentials: 'include',
        headers: {
          'Cache-Control': 'no-cache'
        }
      })
      
      if (!response.ok) {
        if (response.status === 401) {
          window.location.href = '/login'
          return
        }
        throw new Error('Failed to fetch bookings')
      }
      
      const data = await response.json()
      setBookings(data.data || [])
      
      // Trigger update callback with initial data
      if (onBookingUpdateRef.current) {
        onBookingUpdateRef.current({
          type: 'booking_update',
          data: {
            action: 'updated', // Use 'updated' to trigger refresh
            booking: { id: 'refresh-trigger' }
          }
        })
      }
    } catch (error) {
      console.error('Error fetching bookings:', error)
    }
  }, [user])
  
  // Connect to SSE stream
  const connect = useCallback(() => {
    if (!user || !user.businessSetupComplete) {
      console.log('[RealtimeV3] Cannot connect: User not authenticated or setup incomplete')
      return
    }
    
    // Clear existing timeout
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
      reconnectTimeoutRef.current = null
    }
    
    // Close existing connection
    if (eventSourceRef.current) {
      isManualCloseRef.current = true
      eventSourceRef.current.close()
      eventSourceRef.current = null
    }
    
    const connectionId = `${user.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    console.log(`[RealtimeV3] ${connectionId} - Connecting to SSE stream`)
    
    setConnectionStatus(prev => ({
      ...prev,
      status: 'connecting',
      error: null,
      retryCount: prev.retryCount + 1
    }))
    
    const eventSource = new EventSource('/api/admin/bookings/stream', {
      withCredentials: true
    })
    
    eventSourceRef.current = eventSource
    isManualCloseRef.current = false
    
    // Connection timeout
    const connectionTimeout = setTimeout(() => {
      if (eventSource.readyState === EventSource.CONNECTING) {
        console.error(`[RealtimeV3] ${connectionId} - Connection timeout`)
        eventSource.close()
        setConnectionStatus(prev => ({
          ...prev,
          status: 'error',
          error: 'Connection timeout',
          isConnected: false
        }))
        
        // Try to reconnect with exponential backoff
        if (connectionStatus.retryCount < maxRetryAttempts) {
          const delay = Math.min(1000 * Math.pow(2, connectionStatus.retryCount), 10000)
          reconnectTimeoutRef.current = setTimeout(() => {
            connect()
          }, delay)
        }
      }
    }, 10000) // 10 second timeout
    
    eventSource.onopen = () => {
      clearTimeout(connectionTimeout)
      console.log(`[RealtimeV3] ${connectionId} - Connected successfully`)
      
      setConnectionStatus(prev => ({
        ...prev,
        status: 'connected',
        quality: 'excellent',
        error: null,
        retryCount: 0,
        isConnected: true
      }))
      
      // Fetch latest bookings on connection
      fetchBookings()
    }
    
    eventSource.onmessage = (event) => {
      try {
        const data: BookingUpdate = JSON.parse(event.data)
        console.log(`[RealtimeV3] ${connectionId} - Received message:`, data)
        
        if (data.type === 'booking_update' && onBookingUpdateRef.current) {
          onBookingUpdateRef.current(data)
          
          // Update local bookings state
          if (data.data?.action === 'created' && data.data.booking) {
            setBookings(prev => [data.data.booking, ...prev])
          } else if (data.data?.action === 'updated' && data.data.booking) {
            setBookings(prev => prev.map(b =>
              b.id === data.data.booking.id ? { ...b, ...data.data.booking } : b
            ))
          } else if (data.data?.action === 'deleted' && data.data.booking) {
            setBookings(prev => prev.filter(b => b.id !== data.data.booking.id))
          }
        } else if (data.type === 'connected') {
          console.log(`[RealtimeV3] ${connectionId} - Connection confirmed`)
          // Refresh bookings when reconnected
          fetchBookings()
        } else if (data.type === 'ping') {
          // Update connection quality
          setConnectionStatus(prev => ({
            ...prev,
            quality: 'excellent'
          }))
        }
      } catch (error) {
        console.error(`[RealtimeV3] ${connectionId} - Error parsing message:`, error)
      }
    }
    
    eventSource.onerror = (error) => {
      clearTimeout(connectionTimeout)
      console.error(`[RealtimeV3] ${connectionId} - Connection error:`, error)
      
      setConnectionStatus(prev => ({
        ...prev,
        status: 'error',
        error: 'Connection failed',
        isConnected: false
      }))
      
      // Try to reconnect with exponential backoff
      if (connectionStatus.retryCount < maxRetryAttempts) {
        const delay = Math.min(1000 * Math.pow(2, connectionStatus.retryCount), 10000)
        reconnectTimeoutRef.current = setTimeout(() => {
          connect()
        }, delay)
      }
    }
    
    // Handle connection close
    eventSource.addEventListener('close', () => {
      console.log(`[RealtimeV3] ${connectionId} - Connection closed`)
      
      if (!isManualCloseRef.current) {
        setConnectionStatus(prev => ({
          ...prev,
          status: 'disconnected',
          isConnected: false
        }))
        
        // Try to reconnect after a delay
        if (connectionStatus.retryCount < maxRetryAttempts) {
          const delay = Math.min(1000 * Math.pow(2, connectionStatus.retryCount), 10000)
          reconnectTimeoutRef.current = setTimeout(() => {
            connect()
          }, delay)
        }
      }
    })
    
    return eventSource
  }, [user, fetchBookings, connectionStatus.retryCount])
  
  // Handle visibility changes
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !eventSourceRef.current && user) {
        console.log('[RealtimeV3] Tab became visible, reconnecting')
        connect()
      } else if (document.visibilityState === 'hidden') {
        console.log('[RealtimeV3] Tab became hidden, closing connection')
        if (eventSourceRef.current) {
          isManualCloseRef.current = true
          eventSourceRef.current.close()
          eventSourceRef.current = null
        }
      }
    }
    
    document.addEventListener('visibilitychange', handleVisibilityChange)
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [user, connect])
  
  // Handle network changes
  useEffect(() => {
    const handleOnline = () => {
      if (user && !eventSourceRef.current) {
        console.log('[RealtimeV3] Network restored, reconnecting')
        connect()
      }
    }
    
    const handleOffline = () => {
      console.log('[RealtimeV3] Network lost')
      if (eventSourceRef.current) {
        isManualCloseRef.current = true
        eventSourceRef.current.close()
        eventSourceRef.current = null
      }
      setConnectionStatus(prev => ({
        ...prev,
        status: 'disconnected',
        isConnected: false
      }))
    }
    
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [user, connect])
  
  // Manual reconnect function
  const manualReconnect = useCallback(() => {
    console.log('[RealtimeV3] Manual reconnect triggered')
    setConnectionStatus(prev => ({ ...prev, retryCount: 0 }))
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
        isManualCloseRef.current = true
        eventSourceRef.current.close()
        eventSourceRef.current = null
      }
    }
  }, [])
  
  return {
    bookings,
    connectionStatus,
    manualReconnect
  }
}