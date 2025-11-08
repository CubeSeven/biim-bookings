import { NextRequest } from 'next/server'
import { logAuthError } from '@/lib/error-handler'
import { validateSession } from '@/lib/session-utils'
import { connectionManager } from '@/lib/connection-manager'
import { getPendingUpdates } from '@/lib/booking-stream-utils'

// GET endpoint for SSE stream
export async function GET(request: NextRequest) {
  const sessionValidation = await validateSession(request)

  if (!sessionValidation.valid) {
    console.log(`[SSE] Connection rejected: ${sessionValidation.error}`)
    return new Response(`Unauthorized - ${sessionValidation.error}`, { status: 401 })
  }

  const userId = sessionValidation.userId!
  console.log(`[SSE] New connection request from user ${userId}`)

  // Create a readable stream
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      // Add connection using the new connection manager
      const connectionId = connectionManager.addConnection(userId, controller)
      console.log(`[SSE] Starting stream ${connectionId} for user ${userId}`)

      try {
        // Send initial connection message
        const connectMessage = JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })
        controller.enqueue(encoder.encode(`data: ${connectMessage}\n\n`))
        console.log(`[SSE] Sent connection message to user ${userId} on connection ${connectionId}`)
        
        // Check for any pending updates and deliver them
        const pendingUpdates = getPendingUpdates(userId)
        if (pendingUpdates.length > 0) {
          console.log(`[SSE] Delivering ${pendingUpdates.length} pending updates to user ${userId}`)
          pendingUpdates.forEach(update => {
            try {
              const updateMessage = JSON.stringify({ type: 'booking_update', data: update, timestamp: new Date().toISOString() })
              controller.enqueue(encoder.encode(`data: ${updateMessage}\n\n`))
            } catch (error) {
              console.error(`[SSE] Failed to deliver pending update to user ${userId}:`, error)
            }
          })
        }
      } catch (error) {
        console.error(`[SSE] Failed to send initial message to user ${userId} on connection ${connectionId}:`, error)
        // Remove connection if it failed
        connectionManager.removeConnection(connectionId)
        return
      }

      // Send a ping every 30 seconds to keep the connection alive
      const pingInterval = setInterval(() => {
        try {
          const pingMessage = JSON.stringify({ type: 'ping', timestamp: new Date().toISOString() })
          controller.enqueue(encoder.encode(`data: ${pingMessage}\n\n`))
          connectionManager.updateActivity(connectionId)
        } catch (error) {
          console.error(`[SSE] Ping failed for user ${userId} on connection ${connectionId}:`, error)
          // Connection is closed, remove it
          clearInterval(pingInterval)
          connectionManager.removeConnection(connectionId)
        }
      }, 30000)

      // Clean up when the connection is closed
      const cleanup = () => {
        console.log(`[SSE] Cleaning up connection ${connectionId} for user ${userId}`)
        clearInterval(pingInterval)
        connectionManager.removeConnection(connectionId)
      }

      request.signal.addEventListener('abort', cleanup)
      
      // Handle controller close
      const originalClose = controller.close?.bind(controller)
      if (originalClose) {
        controller.close = () => {
          console.log(`[SSE] Controller closed for user ${userId} on connection ${connectionId}`)
          cleanup()
          return originalClose()
        }
      }
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control, Authorization',
      'Access-Control-Allow-Credentials': 'true',
      'X-Accel-Buffering': 'no', // Prevent nginx buffering
    },
  })
}