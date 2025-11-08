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

export function useRealtimeBookingsStable(onBookingUpdate?: (update: BookingUpdate) => void) {
  const { user } = useAuth()
  const [isConnected, setIsConnected] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected')
  const [error, setError] = useState<string | null>(null)
  
  const eventSourceRef = useRef<EventSource | null>(null)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const onBookingUpdateRef = useRef(onBookingUpdate)
  const manualCloseRef = useRef(false)
  const retryCountRef = useRef(0)
  
  // Update callback ref when callback changes
  useEffect(() => {
    onBookingUpdateRef.current = onBookingUpdate
  }, [onBookingUpdate])
  
  // Simple connect function without complex dependencies
  const connect = useCallback(() => {
    if (!user || !user.businessSetupComplete) {
      console.log('[RealtimeStable] Cannot connect: User not authenticated or setup incomplete')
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
    console.log(`[RealtimeStable] ${connectionId} - Connecting to SSE stream`)
    
    setConnectionStatus('connecting')
    setError(null)
    
    try {
      const eventSource = new EventSource('/api/admin/bookings/stream', {
        withCredentials: true
      })
      
      eventSourceRef.current = eventSource
      manualCloseRef.current = false
      
      eventSource.onopen = () => {
        console.log(`[RealtimeStable] ${connectionId} - Connected successfully`)
        setConnectionStatus('connected')
        setError(null)
        setIsConnected(true)
        retryCountRef.current = 0
      }
      
      eventSource.onmessage = (event) => {
        try {
          const data: BookingUpdate = JSON.parse(event.data)
          console.log(`[RealtimeStable] ${connectionId} - Received message:`, data)
          
          if (data.type === 'booking_update' && onBookingUpdateRef.current) {
            onBookingUpdateRef.current(data)
          } else if (data.type === 'connected') {
            console.log(`[RealtimeStable] ${connectionId} - Connection confirmed`)
          }
        } catch (error) {
          console.error(`[RealtimeStable] ${connectionId} - Error parsing message:`, error)
        }
      }
      
      eventSource.onerror = () => {
        console.error(`[RealtimeStable] ${connectionId} - Connection error`)
        setConnectionStatus('error')
        setError('Connection failed')
        setIsConnected(false)
        
        // Simple retry logic
        if (retryCountRef.current < 5) {
          const delay = Math.min(1000 * Math.pow(2, retryCountRef.current), 10000)
          reconnectTimeoutRef.current = setTimeout(() => {
            retryCountRef.current++
            connect()
          }, delay)
        }
      }
      
    } catch (error) {
      console.error(`[RealtimeStable] ${connectionId} - Failed to create EventSource:`, error)
      setConnectionStatus('error')
      setError('Failed to create connection')
      setIsConnected(false)
    }
  }, [user]) // Only depend on user, no other dependencies
  
  // Simple manual reconnect
  const manualReconnect = useCallback(() => {
    console.log('[RealtimeStable] Manual reconnect triggered')
    retryCountRef.current = 0
    connect()
  }, [connect])
  
  // Initial connection only
  useEffect(() => {
    if (user && user.businessSetupComplete) {
      connect()
    }
  }, [user, connect])
  
  // Cleanup only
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
    error,
    manualReconnect
  }
}