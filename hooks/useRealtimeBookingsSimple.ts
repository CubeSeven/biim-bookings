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

export function useRealtimeBookingsSimple(onBookingUpdate?: (update: BookingUpdate) => void) {
  const { user } = useAuth()
  const [isConnected, setIsConnected] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected')
  const [error, setError] = useState<string | null>(null)
  
  const eventSourceRef = useRef<EventSource | null>(null)
  const onBookingUpdateRef = useRef(onBookingUpdate)
  
  // Update callback ref when callback changes
  useEffect(() => {
    onBookingUpdateRef.current = onBookingUpdate
  }, [onBookingUpdate])
  
  // Simple connect function
  const connect = useCallback(() => {
    if (!user || !user.businessSetupComplete) {
      console.log('[RealtimeSimple] Cannot connect: User not authenticated or setup incomplete')
      return
    }
    
    // Close existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
      eventSourceRef.current = null
    }
    
    const connectionId = `${user.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    console.log(`[RealtimeSimple] ${connectionId} - Connecting to SSE stream`)
    
    setConnectionStatus('connecting')
    setError(null)
    
    try {
      const eventSource = new EventSource('/api/admin/bookings/stream', {
        withCredentials: true
      })
      
      eventSourceRef.current = eventSource
      
      eventSource.onopen = () => {
        console.log(`[RealtimeSimple] ${connectionId} - Connected successfully`)
        setConnectionStatus('connected')
        setError(null)
        setIsConnected(true)
      }
      
      eventSource.onmessage = (event) => {
        try {
          const data: BookingUpdate = JSON.parse(event.data)
          console.log(`[RealtimeSimple] ${connectionId} - Received message:`, data)
          
          if (data.type === 'booking_update' && onBookingUpdateRef.current) {
            onBookingUpdateRef.current(data)
          } else if (data.type === 'connected') {
            console.log(`[RealtimeSimple] ${connectionId} - Connection confirmed`)
          }
        } catch (error) {
          console.error(`[RealtimeSimple] ${connectionId} - Error parsing message:`, error)
        }
      }
      
      eventSource.onerror = () => {
        console.error(`[RealtimeSimple] ${connectionId} - Connection error`)
        setConnectionStatus('error')
        setError('Connection failed')
        setIsConnected(false)
      }
      
      eventSource.addEventListener('close', () => {
        console.log(`[RealtimeSimple] ${connectionId} - Connection closed`)
        setConnectionStatus('disconnected')
        setIsConnected(false)
      })
      
      return eventSource
    } catch (error) {
      console.error(`[RealtimeSimple] ${connectionId} - Failed to create EventSource:`, error)
      setConnectionStatus('error')
      setError('Failed to create connection')
      setIsConnected(false)
      return null
    }
  }, [user]) // Only depend on user
  
  // Initial connection
  useEffect(() => {
    if (user && user.businessSetupComplete) {
      connect()
    }
  }, [user, connect])
  
  // Cleanup
  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
        eventSourceRef.current = null
      }
    }
  }, [])
  
  // Manual reconnect function
  const manualReconnect = useCallback(() => {
    console.log('[RealtimeSimple] Manual reconnect triggered')
    connect()
  }, [connect])
  
  return {
    isConnected,
    status: connectionStatus,
    error,
    manualReconnect
  }
}