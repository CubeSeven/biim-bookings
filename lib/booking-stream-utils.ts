import { DatabaseService } from '@/lib/db'
import { logError } from '@/lib/error-handler'
import { connectionManager } from '@/lib/connection-manager'

// Helper function to broadcast to all connections for a user
export function broadcastToUser(userId: string, data: any): boolean {
  console.log(`[SSE Broadcast] Attempting to broadcast to user ${userId}:`, data)
  
  const result = connectionManager.broadcastToUser(userId, data)
  
  if (result.success === 0) {
    console.log(`[SSE Broadcast] No active connections for user ${userId}`)
    return false
  }

  console.log(`[SSE Broadcast] Completed for user ${userId}: ${result.success} successful, ${result.failed} failed`)
  
  return result.success > 0
}

// Helper function to trigger a booking update notification
export async function triggerBookingUpdate(businessId: number, bookingData: any) {
  console.log(`[SSE Trigger] Triggering booking update for business ${businessId}:`, bookingData)
  
  try {
    // Find all users who own this business
    const business = await DatabaseService.getBusinessById(businessId)
    if (business && business.ownerId) {
      const userId = business.ownerId.toString()
      console.log(`[SSE Trigger] Found business owner ${userId} for business ${businessId}`)
      
      const success = broadcastToUser(userId, {
        type: 'booking_update',
        data: bookingData
      })
      
      if (success) {
        console.log(`[SSE Trigger] Successfully triggered update for user ${userId}`)
      } else {
        console.log(`[SSE Trigger] No active connection for user ${userId}, update will be delivered on reconnect`)
        // Store the update for delivery when user reconnects
        storePendingUpdate(userId, bookingData)
      }
    } else {
      console.error(`[SSE Trigger] No business owner found for business ${businessId}`)
    }
  } catch (error) {
    console.error(`[SSE Trigger] Error triggering booking update for business ${businessId}:`, error)
    logError({
      message: 'Error triggering booking update for business',
      severity: 'medium' as any,
      category: 'system' as any,
      context: {
        businessId,
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      timestamp: new Date()
    })
  }
}

// Store pending updates for users who are disconnected
const pendingUpdates = new Map<string, any[]>()

// Store a pending update for a user
function storePendingUpdate(userId: string, bookingData: any) {
  if (!pendingUpdates.has(userId)) {
    pendingUpdates.set(userId, [])
  }
  
  const updates = pendingUpdates.get(userId)!
  
  // Add the new update
  updates.push(bookingData)
  
  // Keep only the last 10 updates to prevent memory bloat
  if (updates.length > 10) {
    updates.splice(0, updates.length - 10)
  }
  
  console.log(`[SSE Pending] Stored pending update for user ${userId}. Total pending: ${updates.length}`)
}

// Get and clear pending updates for a user
export function getPendingUpdates(userId: string): any[] {
  const updates = pendingUpdates.get(userId) || []
  pendingUpdates.delete(userId) // Clear after retrieving
  
  console.log(`[SSE Pending] Retrieved ${updates.length} pending updates for user ${userId}`)
  return updates
}

// Calculate connection quality based on various metrics
function calculateConnectionQuality(metadata: any, timeSinceLastMessage: number): 'excellent' | 'good' | 'fair' | 'poor' {
  const now = new Date()
  const connectionAge = now.getTime() - metadata.createdAt.getTime()
  const messageFrequency = metadata.messageCount / (connectionAge / 1000) // messages per second
  
  // Quality scoring
  let score = 100
  
  // Deduct points for time since last message
  if (timeSinceLastMessage > 60000) score -= 30 // > 1 minute
  else if (timeSinceLastMessage > 30000) score -= 20 // > 30 seconds
  else if (timeSinceLastMessage > 10000) score -= 10 // > 10 seconds
  
  // Deduct points for consecutive failures
  score -= metadata.consecutiveFailures * 10
  
  // Deduct points for low message frequency
  if (messageFrequency < 0.01) score -= 20 // < 1 message per 100 seconds
  
  if (score >= 80) return 'excellent'
  if (score >= 60) return 'good'
  if (score >= 40) return 'fair'
  return 'poor'
}

// Get connection metrics for a user
export function getConnectionMetrics(userId: string) {
  return connectionManager.getMetrics(userId)
}

// Get current connection quality for a user
export function getCurrentConnectionQuality(userId: string): 'excellent' | 'good' | 'fair' | 'poor' | null {
  const status = connectionManager.getConnectionStatus(userId)
  
  switch (status) {
    case 'connected':
      return 'excellent'
    case 'error':
      return 'poor'
    default:
      return null
  }
}

// Get current connection status for a user
export function getConnectionStatus(userId: string): 'connected' | 'disconnected' | 'error' {
  return connectionManager.getConnectionStatus(userId)
}