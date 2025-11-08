interface RateLimitRecord {
  count: number
  resetTime: number
  firstRequest: number
}

class RateLimiter {
  private requests = new Map<string, RateLimitRecord>()
  private cleanupInterval: NodeJS.Timeout

  constructor() {
    // Clean up expired records every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanup()
    }, 5 * 60 * 1000)
  }

  isAllowed(
    key: string, 
    limit: number, 
    windowMs: number
  ): { allowed: boolean; remaining: number; resetTime: number } {
    const now = Date.now()
    const record = this.requests.get(key)

    // If no record exists, create new one
    if (!record || now > record.resetTime) {
      const newRecord: RateLimitRecord = {
        count: 1,
        resetTime: now + windowMs,
        firstRequest: now
      }
      this.requests.set(key, newRecord)
      
      return {
        allowed: true,
        remaining: limit - 1,
        resetTime: newRecord.resetTime
      }
    }

    // Check if limit exceeded
    if (record.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: record.resetTime
      }
    }

    // Increment count
    record.count++
    
    return {
      allowed: true,
      remaining: limit - record.count,
      resetTime: record.resetTime
    }
  }

  getRecord(key: string): RateLimitRecord | undefined {
    return this.requests.get(key)
  }

  deleteRecord(key: string): boolean {
    return this.requests.delete(key)
  }

  // Clean up expired records
  private cleanup(): void {
    const now = Date.now()
    const keysToDelete: string[] = []
    
    this.requests.forEach((record, key) => {
      if (now > record.resetTime) {
        keysToDelete.push(key)
      }
    })
    
    keysToDelete.forEach(key => this.requests.delete(key))
  }

  // Get statistics for monitoring
  getStats(): { totalRecords: number; oldestRecord: number | null } {
    let oldestRecord: number | null = null
    
    this.requests.forEach((record) => {
      if (oldestRecord === null || record.firstRequest < oldestRecord) {
        oldestRecord = record.firstRequest
      }
    })

    return {
      totalRecords: this.requests.size,
      oldestRecord
    }
  }

  // Destroy the rate limiter and clean up
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval)
    }
    this.requests.clear()
  }
}

// Singleton instance for the application
export const rateLimiter = new RateLimiter()

// Convenience functions for common rate limiting scenarios
export const rateLimiters = {
  // Authentication: 5 attempts per minute
  auth: (key: string) => rateLimiter.isAllowed(key, 5, 60 * 1000),
  
  // Registration: 3 attempts per 5 minutes
  registration: (key: string) => rateLimiter.isAllowed(key, 3, 5 * 60 * 1000),
  
  // API calls: 100 requests per minute
  api: (key: string) => rateLimiter.isAllowed(key, 100, 60 * 1000),
  
  // Bookings: 10 per minute per IP
  bookings: (key: string) => rateLimiter.isAllowed(key, 10, 60 * 1000),
  
  // Public API: 50 requests per minute
  publicApi: (key: string) => rateLimiter.isAllowed(key, 50, 60 * 1000)
}

// Helper to get client IP from request
export function getClientIP(request: Request): string {
  // Try various headers for real IP
  const forwarded = request.headers.get('x-forwarded-for')
  const realIP = request.headers.get('x-real-ip')
  const clientIP = request.headers.get('x-client-ip')
  
  if (forwarded) {
    return forwarded.split(',')[0].trim()
  }
  
  if (realIP) {
    return realIP
  }
  
  if (clientIP) {
    return clientIP
  }
  
  // Fallback to a default (in production, this should be handled by the server)
  return 'unknown'
}