// Simplified connection management with state tracking
export interface ConnectionInfo {
  id: string
  userId: string
  controller: ReadableStreamDefaultController
  createdAt: Date
  lastActivity: Date
  status: 'active' | 'inactive' | 'error'
  messageCount: number
}

export interface ConnectionMetrics {
  totalConnections: number
  activeConnections: number
  messagesDelivered: number
  messagesFailed: number
  averageLatency: number
  uptime: number
}

class ConnectionManager {
  private connections = new Map<string, ConnectionInfo>()
  private userConnections = new Map<string, Set<string>>()
  private metrics = new Map<string, ConnectionMetrics>()
  
  // Add a new connection
  addConnection(userId: string, controller: ReadableStreamDefaultController): string {
    const connectionId = `${userId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    const now = new Date()
    
    const connection: ConnectionInfo = {
      id: connectionId,
      userId,
      controller,
      createdAt: now,
      lastActivity: now,
      status: 'active',
      messageCount: 0
    }
    
    this.connections.set(connectionId, connection)
    
    // Track user's connections
    if (!this.userConnections.has(userId)) {
      this.userConnections.set(userId, new Set())
    }
    this.userConnections.get(userId)!.add(connectionId)
    
    // Initialize metrics if needed
    this.initializeMetrics(userId)
    
    console.log(`[ConnectionManager] Added connection ${connectionId} for user ${userId}`)
    return connectionId
  }
  
  // Remove a connection
  removeConnection(connectionId: string): boolean {
    const connection = this.connections.get(connectionId)
    if (!connection) return false
    
    const { userId } = connection
    
    this.connections.delete(connectionId)
    
    // Remove from user's connection set
    const userConnSet = this.userConnections.get(userId)
    if (userConnSet) {
      userConnSet.delete(connectionId)
      if (userConnSet.size === 0) {
        this.userConnections.delete(userId)
      }
    }
    
    console.log(`[ConnectionManager] Removed connection ${connectionId} for user ${userId}`)
    return true
  }
  
  // Get all connections for a user
  getUserConnections(userId: string): ConnectionInfo[] {
    const connectionIds = this.userConnections.get(userId) || new Set()
    return Array.from(connectionIds)
      .map(id => this.connections.get(id))
      .filter(Boolean) as ConnectionInfo[]
  }
  
  // Update connection activity
  updateActivity(connectionId: string): void {
    const connection = this.connections.get(connectionId)
    if (connection) {
      connection.lastActivity = new Date()
      connection.messageCount++
    }
  }
  
  // Broadcast message to all user connections
  broadcastToUser(userId: string, data: any): { success: number; failed: number } {
    const userConnections = this.getUserConnections(userId)
    if (userConnections.length === 0) {
      return { success: 0, failed: 0 }
    }
    
    let success = 0
    let failed = 0
    
    userConnections.forEach(connection => {
      try {
        const message = `data: ${JSON.stringify({ ...data, timestamp: new Date().toISOString() })}\n\n`
        connection.controller.enqueue(new TextEncoder().encode(message))
        this.updateActivity(connection.id)
        success++
      } catch (error) {
        console.error(`[ConnectionManager] Failed to send to connection ${connection.id}:`, error)
        connection.status = 'error'
        failed++
      }
    })
    
    // Update metrics
    this.updateMetrics(userId, { messagesDelivered: success, messagesFailed: failed })
    
    console.log(`[ConnectionManager] Broadcast to user ${userId}: ${success} success, ${failed} failed`)
    return { success, failed }
  }
  
  // Clean up inactive connections
  cleanupInactiveConnections(maxInactiveTime: number = 5 * 60 * 1000): number {
    const now = new Date()
    const toRemove: string[] = []
    
    this.connections.forEach((connection, id) => {
      const inactiveTime = now.getTime() - connection.lastActivity.getTime()
      if (inactiveTime > maxInactiveTime) {
        toRemove.push(id)
      }
    })
    
    toRemove.forEach(id => this.removeConnection(id))
    
    if (toRemove.length > 0) {
      console.log(`[ConnectionManager] Cleaned up ${toRemove.length} inactive connections`)
    }
    
    return toRemove.length
  }
  
  // Get connection metrics for a user
  getMetrics(userId: string): ConnectionMetrics {
    return this.metrics.get(userId) || {
      totalConnections: 0,
      activeConnections: 0,
      messagesDelivered: 0,
      messagesFailed: 0,
      averageLatency: 0,
      uptime: 0
    }
  }
  
  // Get connection status for a user
  getConnectionStatus(userId: string): 'connected' | 'disconnected' | 'error' {
    const connections = this.getUserConnections(userId)
    if (connections.length === 0) return 'disconnected'
    
    const hasActiveConnection = connections.some(conn => conn.status === 'active')
    const hasErrorConnection = connections.some(conn => conn.status === 'error')
    
    if (hasErrorConnection) return 'error'
    if (hasActiveConnection) return 'connected'
    return 'disconnected'
  }
  
  private initializeMetrics(userId: string): void {
    if (!this.metrics.has(userId)) {
      this.metrics.set(userId, {
        totalConnections: 0,
        activeConnections: 0,
        messagesDelivered: 0,
        messagesFailed: 0,
        averageLatency: 0,
        uptime: 0
      })
    }
  }
  
  private updateMetrics(userId: string, updates: Partial<ConnectionMetrics>): void {
    const current = this.metrics.get(userId)
    if (current) {
      Object.assign(current, updates)
      current.activeConnections = this.getUserConnections(userId).length
    }
  }
}

// Singleton instance
export const connectionManager = new ConnectionManager()

// Cleanup interval
setInterval(() => {
  connectionManager.cleanupInactiveConnections()
}, 5 * 60 * 1000) // Every 5 minutes