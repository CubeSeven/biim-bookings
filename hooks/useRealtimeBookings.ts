"use client"

import { useEffect, useState, useCallback, useRef } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import { getCurrentConnectionQuality, getConnectionMetrics } from '@/lib/booking-stream-utils'

interface BookingUpdate {
  type: 'booking_update' | 'connected' | 'ping'
  data?: {
    action: 'created' | 'updated' | 'deleted'
    booking: any
  }
}

export function useRealtimeBookings(onBookingUpdate?: (update: BookingUpdate) => void) {
  const { user } = useAuth()
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [connectionQuality, setConnectionQuality] = useState<'excellent' | 'good' | 'fair' | 'poor' | null>(null)
  
  // Use refs to prevent connection loops
  const eventSourceRef = useRef<EventSource | null>(null)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const reconnectAttemptsRef = useRef(0)
  const onBookingUpdateRef = useRef(onBookingUpdate)
  const maxReconnectAttempts = 10 // Increased from 5 to 10
  const isManualCloseRef = useRef(false)
  const connectionIdRef = useRef<string | null>(null)
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  
  // Fallback polling mechanism
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const lastBookingCheckRef = useRef<Date>(new Date())
  const isUsingFallbackRef = useRef(false)
  const lastUserActivityRef = useRef<Date>(new Date())
  const adaptivePollIntervalRef = useRef<number>(30000) // Start with 30 seconds

  // Update the callback ref when the callback changes
  useEffect(() => {
    onBookingUpdateRef.current = onBookingUpdate
  }, [onBookingUpdate])

  const connect = useCallback(() => {
    // Clear any existing reconnection timeout
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
      reconnectTimeoutRef.current = null
    }

    // Clear debounce timeout if exists
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current)
      debounceTimeoutRef.current = null
    }

    if (!user) {
      console.log(`[SSE] Cannot connect: No user available`)
      return
    }
    
    if (!user.businessSetupComplete) {
      console.log(`[SSE] Cannot connect: User business setup not complete`)
      return
    }

    // Generate unique connection ID for this instance
    const connectionId = `${user.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    connectionIdRef.current = connectionId

    console.log(`[${connectionId}] Attempting to connect to SSE stream for user:`, user.id)

    // Close existing connection if any
    if (eventSourceRef.current) {
      console.log(`[${connectionId}] Closing existing connection before creating new one`)
      eventSourceRef.current.close()
      eventSourceRef.current = null
    }

    // Create EventSource connection with better error handling
    const eventSource = new EventSource('/api/admin/bookings/stream', {
      withCredentials: true
    })
    
    // Add connection timeout handling
    const connectionTimeout = setTimeout(() => {
      if (eventSource.readyState === EventSource.CONNECTING) {
        console.error(`[${connectionId}] Connection timeout - closing connection`)
        eventSource.close()
        setError('Connection timeout - please check your network')
      }
    }, 15000) // Increased to 15 seconds
    
    // Add heartbeat check
    const heartbeatInterval = setInterval(() => {
      if (eventSource.readyState === EventSource.CLOSED) {
        console.log(`[${connectionId}] Connection detected as closed, triggering reconnect`)
        clearInterval(heartbeatInterval)
        if (!isManualCloseRef.current && reconnectAttemptsRef.current < maxReconnectAttempts) {
          reconnectAttemptsRef.current++
          const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current - 1), 10000)
          reconnectTimeoutRef.current = setTimeout(() => {
            if (user && !isManualCloseRef.current) {
              connect()
            }
          }, delay)
        }
      }
    }, 5000) // Check every 5 seconds

    eventSourceRef.current = eventSource
    isManualCloseRef.current = false

    eventSource.onopen = () => {
      clearTimeout(connectionTimeout) // Clear the timeout
      clearInterval(heartbeatInterval) // Clear heartbeat check
      setIsConnected(true)
      setError(null)
      reconnectAttemptsRef.current = 0 // Reset retry limit on successful connection
      console.log(`[${connectionId}] SSE connection opened successfully`)
      
      // Add a small delay before considering the connection fully stable
      setTimeout(() => {
        if (eventSource.readyState === EventSource.OPEN) {
          console.log(`[${connectionId}] SSE connection confirmed stable`)
        }
      }, 2000)
    }

    eventSource.onmessage = (event) => {
      try {
        const data: BookingUpdate = JSON.parse(event.data)
        console.log(`[${connectionId}] Received SSE message:`, data)
          
        if (data.type === 'booking_update') {
          // Refresh bookings when we get an update
          if (onBookingUpdateRef.current) {
            console.log(`[${connectionId}] Calling booking update callback with:`, data)
            onBookingUpdateRef.current(data)
          } else {
            console.error(`[${connectionId}] No booking update callback available`)
          }
        } else if (data.type === 'connected') {
          // Prevent duplicate connection messages from causing multiple refreshes
          if (!connectionIdRef.current || connectionIdRef.current === connectionId) {
            console.log(`[${connectionId}] Successfully connected to booking stream`)
            // When reconnecting, trigger a refresh to catch any missed updates
            if (onBookingUpdateRef.current) {
              console.log(`[${connectionId}] Triggering refresh on reconnection to catch any missed updates`)
              // Trigger a booking list refresh to catch any updates that happened while disconnected
              setTimeout(() => {
                if (onBookingUpdateRef.current) {
                  // This will trigger the parent component to refresh its booking list
                  onBookingUpdateRef.current({
                    type: 'booking_update',
                    data: {
                      action: 'updated', // Use 'updated' to trigger a refresh
                      booking: { id: 'refresh-trigger' } // Special marker
                    }
                  })
                }
              }, 1000) // Wait 1 second after connection to ensure stability
            }
          }
        } else if (data.type === 'ping') {
          // Just a ping to keep connection alive
          console.debug(`[${connectionId}] Received ping`)
        } else if (data.type === 'connection_lost') {
          // Server detected connection lost
          console.log(`[${connectionId}] Server detected connection lost, forcing reconnect`)
          // Manually trigger reconnect logic
          reconnectAttemptsRef.current = 0
          if (eventSourceRef.current) {
            isManualCloseRef.current = true
            eventSourceRef.current.close()
            eventSourceRef.current = null
          }
          
          setIsConnected(false)
          
          setTimeout(() => {
            isManualCloseRef.current = false
            connect()
          }, 100)
        }
      } catch (err) {
        console.error(`[${connectionId}] Error parsing SSE message:`, err)
      }
    }

    eventSource.onerror = (err) => {
      clearTimeout(connectionTimeout) // Clear the timeout
      console.error(`[${connectionId}] SSE connection error:`, err)
      console.error(`[${connectionId}] EventSource readyState:`, eventSource.readyState)
      setIsConnected(false)
      setError('Connection to real-time updates lost')
      
      // Don't reconnect if this was a manual close
      if (isManualCloseRef.current) {
        console.log(`[${connectionId}] Connection was manually closed, not reconnecting`)
        return
      }
      
      // Always try to reconnect unless manually closed
      if (reconnectAttemptsRef.current < maxReconnectAttempts) {
        reconnectAttemptsRef.current++
        // Implement exponential backoff with jitter
        const baseDelay = 1000 * Math.pow(2, reconnectAttemptsRef.current - 1)
        const jitter = Math.random() * 1000 // Add random jitter to prevent thundering herd
        const delay = Math.min(baseDelay + jitter, 30000)
        
        console.log(`[${connectionId}] Will attempt reconnection #${reconnectAttemptsRef.current} in ${Math.round(delay)}ms`)
          
        reconnectTimeoutRef.current = setTimeout(() => {
          if (user && reconnectAttemptsRef.current <= maxReconnectAttempts && !isManualCloseRef.current) {
            connect()
          }
        }, delay)
      } else {
        console.error(`[${connectionId}] Max reconnection attempts reached, starting fallback polling`)
        setError('Using fallback polling (real-time updates temporarily unavailable)')
        
        // Start fallback polling if SSE fails completely
        startFallbackPolling()
      }
    }

    return eventSourceRef.current
  }, [user])

  // Fallback polling function
  const startFallbackPolling = useCallback(() => {
    if (isUsingFallbackRef.current || !user) return
    
    console.log(`[${connectionIdRef.current}] Starting adaptive fallback polling due to SSE failure`)
    isUsingFallbackRef.current = true
    setError('Using fallback polling (real-time updates unavailable)')
    
    const calculateAdaptiveInterval = () => {
      const now = new Date()
      const timeSinceActivity = now.getTime() - lastUserActivityRef.current.getTime()
      
      // Adaptive polling based on user activity
      let interval = 30000 // Default 30 seconds
      
      if (timeSinceActivity < 60000) { // Active in last minute
        interval = 10000 // Poll every 10 seconds
      } else if (timeSinceActivity < 300000) { // Active in last 5 minutes
        interval = 20000 // Poll every 20 seconds
      } else if (timeSinceActivity < 600000) { // Active in last 10 minutes
        interval = 30000 // Poll every 30 seconds
      } else {
        interval = 60000 // Poll every minute when inactive
      }
      
      adaptivePollIntervalRef.current = interval
      return interval
    }
    
    const pollBookings = async () => {
      try {
        const response = await fetch('/api/bookings', {
          credentials: 'include',
          headers: {
            'Cache-Control': 'no-cache'
          }
        })
        
        if (response.ok) {
          const data = await response.json()
          const bookings = data.data || []
          
          // Find bookings that are newer than our last check
          const newBookings = bookings.filter((booking: any) => {
            const bookingDate = new Date(booking.updatedAt || booking.createdAt)
            return bookingDate > lastBookingCheckRef.current
          })
          
          // Trigger update callbacks for new/updated bookings
          newBookings.forEach((booking: any) => {
            if (onBookingUpdateRef.current) {
              // Determine if this is a new booking or update
              const isExisting = bookings.some((b: any) => b.id === booking.id && b.updatedAt === booking.updatedAt)
              onBookingUpdateRef.current({
                type: 'booking_update',
                data: {
                  action: 'updated', // Treat all as updates since we can't distinguish
                  booking
                }
              })
            }
          })
          
          // Update last check time
          lastBookingCheckRef.current = new Date()
          
          // Update user activity
          lastUserActivityRef.current = new Date()
        }
      } catch (error) {
        console.error(`[${connectionIdRef.current}] Fallback polling error:`, error)
      }
    }
    
    // Start with adaptive interval
    const initialInterval = calculateAdaptiveInterval()
    pollIntervalRef.current = setInterval(pollBookings, initialInterval)
    
    // Initial poll
    pollBookings()
    
    // Set up interval adjustment every 2 minutes
    const intervalAdjuster = setInterval(() => {
      if (isUsingFallbackRef.current) {
        const newInterval = calculateAdaptiveInterval()
        
        if (newInterval !== adaptivePollIntervalRef.current) {
          console.log(`[${connectionIdRef.current}] Adjusting polling interval to ${newInterval}ms based on user activity`)
          
          // Clear existing interval and set new one
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current)
          }
          
          pollIntervalRef.current = setInterval(pollBookings, newInterval)
          adaptivePollIntervalRef.current = newInterval
        }
      }
    }, 120000) // Check every 2 minutes
    
    // Store interval adjuster for cleanup
    pollIntervalRef.current = setInterval(() => {}, initialInterval) as any
    ;(pollIntervalRef.current as any).intervalAdjuster = intervalAdjuster
  }, [user])
  
  const stopFallbackPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      // Clear both the polling interval and the interval adjuster
      clearInterval(pollIntervalRef.current)
      
      // Also clear the interval adjuster if it exists
      const intervalAdjuster = (pollIntervalRef.current as any)?.intervalAdjuster
      if (intervalAdjuster) {
        clearInterval(intervalAdjuster)
      }
      
      pollIntervalRef.current = null
    }
    isUsingFallbackRef.current = false
  }, [])
  
  // Set up connection only once when user changes
  useEffect(() => {
    // Only connect if user is authenticated and has business setup complete
    if (user && user.businessSetupComplete) {
      const source = connect()
      if (source) {
        eventSourceRef.current = source
      }
    } else {
      // Clean up any existing connection if user is not authenticated
      if (eventSourceRef.current) {
        isManualCloseRef.current = true
        eventSourceRef.current.close()
        eventSourceRef.current = null
        setIsConnected(false)
      }
      stopFallbackPolling()
    }

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
        reconnectTimeoutRef.current = null
      }
      
      if (eventSourceRef.current) {
        isManualCloseRef.current = true
        eventSourceRef.current.close()
        eventSourceRef.current = null
        setIsConnected(false)
      }
      
      // Clean up fallback polling
      stopFallbackPolling()
    }
  }, [user, connect, stopFallbackPolling])

  // Add visibility change listener to handle tab switching with debouncing
  useEffect(() => {
    const handleVisibilityChange = () => {
      const connectionId = connectionIdRef.current
      
      if (document.visibilityState === 'visible' && user && !eventSourceRef.current) {
        // Debounce reconnection when tab becomes visible
        if (debounceTimeoutRef.current) {
          clearTimeout(debounceTimeoutRef.current)
        }
        
        debounceTimeoutRef.current = setTimeout(() => {
          console.log(`[${connectionId}] Tab became visible, reconnecting SSE stream`)
          reconnectAttemptsRef.current = 0 // Reset reconnect attempts when tab becomes visible
          connect()
        }, 200) // Reduced debounce delay from 500ms to 200ms for faster reconnection
        
      } else if (document.visibilityState === 'hidden') {
        // Clear any pending reconnection when tab becomes hidden
        if (debounceTimeoutRef.current) {
          clearTimeout(debounceTimeoutRef.current)
          debounceTimeoutRef.current = null
        }
        
        console.log(`[${connectionId}] Tab became hidden, closing SSE connection to save resources`)
        if (eventSourceRef.current) {
          isManualCloseRef.current = true
          eventSourceRef.current.close()
          eventSourceRef.current = null
          setIsConnected(false)
        }
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current)
      }
    }
  }, [user, connect])

  // Add network connectivity listener
  useEffect(() => {
    const handleOnline = () => {
      console.log(`[SSE] Network connection restored, checking SSE connection`)
      if (user && !eventSourceRef.current && !isManualCloseRef.current) {
        reconnectAttemptsRef.current = 0
        connect()
      }
    }

    const handleOffline = () => {
      console.log(`[SSE] Network connection lost`)
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
        eventSourceRef.current = null
        setIsConnected(false)
      }
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [user, connect])

  // Add a manual reconnect function for testing/debugging
  const manualReconnect = useCallback(() => {
    const connectionId = connectionIdRef.current
    console.log(`[${connectionId}] Manual reconnect triggered`)
    reconnectAttemptsRef.current = 0
    isManualCloseRef.current = true // Mark current connection as manually closed
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
      eventSourceRef.current = null
    }
    
    // Stop fallback polling when manually reconnecting
    stopFallbackPolling()
    setIsConnected(false)
    
    // Small delay before reconnecting
    setTimeout(() => {
      isManualCloseRef.current = false
      connect()
    }, 100)
  }, [connect, stopFallbackPolling])

  return {
    isConnected,
    error,
    manualReconnect,
    isUsingFallback: isUsingFallbackRef.current,
    connectionQuality,
    connectionMetrics: user ? getConnectionMetrics(user.id) : null
  }
}