import { PrismaClient } from '@prisma/client'

// Global variable to prevent multiple instances in development
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Function to check if we're in a build/static analysis context
const isBuildTime = () => {
  return process.env.NEXT_PHASE === 'phase-production-build' ||
         process.env.NODE_ENV === undefined ||
         process.argv.some(arg => arg.includes('next') && arg.includes('build'))
}

// PostgreSQL connection configuration optimized for Vercel serverless
const createPrismaClient = (): PrismaClient => {
  // Check if we have the required environment variables
  const databaseUrl = process.env.POSTGRES_PRISMA_URL || process.env.DATABASE_URL
  
  if (!databaseUrl) {
    throw new Error('Database URL not configured. Please set DATABASE_URL or POSTGRES_PRISMA_URL environment variable.')
  }

  const client = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
    
    // Connection pooling configuration for PostgreSQL
    datasources: {
      db: {
        url: databaseUrl,
      },
    },
    
    // Error handling and retry configuration
    errorFormat: 'pretty',
  })

  // Add connection event listeners for monitoring
  if (process.env.NODE_ENV === 'production') {
    client.$on('query', (e) => {
      // Log slow queries in production
      if (e.duration > 1000) {
        console.warn(`Slow query detected: ${e.duration}ms`, {
          query: e.query,
          params: e.params,
          target: e.target,
        })
      }
    })

    client.$on('error', (e) => {
      console.error('Prisma error:', e)
    })
  }

  return client
}

// Lazy initialization function
let _prisma: PrismaClient | null = null

const getPrismaClient = (): PrismaClient => {
  if (_prisma) return _prisma
  
  // Don't initialize during build time
  if (isBuildTime()) {
    throw new Error('Prisma client cannot be initialized during build time. This is likely due to a module being imported at the top level that uses the database.')
  }
  
  const databaseUrl = process.env.POSTGRES_PRISMA_URL || process.env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error('Database URL not configured. Please set DATABASE_URL or POSTGRES_PRISMA_URL environment variable.')
  }
  
  _prisma = createPrismaClient()
  
  // Prevent multiple instances in development
  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = _prisma || undefined
  }
  
  return _prisma!
}

// Export a proxy that lazily initializes the client
export const prisma = new Proxy({} as PrismaClient, {
  get(target, prop) {
    const client = getPrismaClient()
    return client[prop as keyof PrismaClient]
  },
  has(target, prop) {
    const client = getPrismaClient()
    return prop in client
  }
})

// Connection management utilities for serverless
export class PostgresConnectionManager {
  /**
   * Gracefully disconnect from PostgreSQL
   * Should be called in serverless environments to prevent connection leaks
   */
  static async disconnect() {
    try {
      // Only disconnect if the client was initialized
      if (_prisma) {
        await _prisma.$disconnect()
        _prisma = null
        console.log('✅ Disconnected from PostgreSQL')
      }
    } catch (error) {
      console.error('❌ Error disconnecting from PostgreSQL:', error)
      throw error
    }
  }

  /**
   * Test database connection with timeout
   */
  static async testConnection(timeoutMs: number = 5000): Promise<boolean> {
    try {
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Connection timeout')), timeoutMs)
      })

      const queryPromise = prisma.$queryRaw`SELECT 1 as health_check`

      await Promise.race([queryPromise, timeoutPromise])
      return true
    } catch (error) {
      console.error('Database connection test failed:', error)
      return false
    }
  }

  /**
   * Get connection pool status
   */
  static async getConnectionPoolStatus() {
    try {
      const result = await prisma.$queryRaw`
        SELECT 
          count(*) as total_connections,
          count(*) FILTER (WHERE state = 'active') as active_connections,
          count(*) FILTER (WHERE state = 'idle') as idle_connections,
          count(*) FILTER (WHERE state = 'idle in transaction') as idle_in_transaction
        FROM pg_stat_activity 
        WHERE datname = current_database()
      ` as any[]

      return result[0] || {}
    } catch (error) {
      console.error('Error getting connection pool status:', error)
      return {}
    }
  }

  /**
   * Execute database operation with retry logic
   */
  static async executeWithRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number = 3,
    baseDelay: number = 1000
  ): Promise<T> {
    let lastError: Error

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation()
      } catch (error) {
        lastError = error as Error

        // Don't retry on certain errors
        if (error instanceof Error && (
          error.message.includes('unique constraint') ||
          error.message.includes('foreign key constraint') ||
          error.message.includes('not found')
        )) {
          throw error
        }

        if (attempt === maxRetries) {
          throw lastError
        }

        // Exponential backoff with jitter
        const delay = baseDelay * Math.pow(2, attempt - 1) + Math.random() * 1000
        
        console.warn(`Database operation failed, attempt ${attempt}/${maxRetries}, retrying in ${delay}ms:`, error)
        
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }

    throw lastError!
  }

  /**
   * Health check for PostgreSQL with detailed metrics
   */
  static async healthCheck() {
    try {
      const start = Date.now()
      
      // Basic connectivity test
      await prisma.$queryRaw`SELECT 1 as health_check`
      const responseTime = Date.now() - start

      // Get connection pool status
      const poolStatus = await this.getConnectionPoolStatus()

      // Get database size (for monitoring)
      const dbSize = await prisma.$queryRaw`
        SELECT pg_size_pretty(pg_database_size(current_database())) as database_size
      ` as any[]

      // Get table statistics
      const tableStats = await prisma.$queryRaw`
        SELECT 
          schemaname,
          tablename,
          n_tup_ins as inserts,
          n_tup_upd as updates,
          n_tup_del as deletes,
          n_live_tup as live_tuples,
          n_dead_tup as dead_tuples
        FROM pg_stat_user_tables
        ORDER BY n_live_tup DESC
        LIMIT 5
      ` as any[]

      return {
        status: 'healthy',
        responseTime,
        poolStatus,
        databaseSize: dbSize[0]?.database_size || 'Unknown',
        tableStats,
        timestamp: new Date().toISOString(),
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      }
    }
  }

  /**
   * Get performance metrics for monitoring
   */
  static async getPerformanceMetrics() {
    try {
      const metrics = await prisma.$queryRaw`
        SELECT 
          schemaname,
          tablename,
          seq_scan,
          seq_tup_read,
          idx_scan,
          idx_tup_fetch,
          n_tup_ins,
          n_tup_upd,
          n_tup_del
        FROM pg_stat_user_tables
        ORDER BY seq_scan DESC
        LIMIT 10
      ` as any[]

      return metrics
    } catch (error) {
      console.error('Error getting performance metrics:', error)
      return []
    }
  }

  /**
   * Optimize database tables (should be run periodically)
   */
  static async optimizeTables() {
    try {
      const tables = ['User', 'Account', 'Business', 'Booking', 'EmailLog']
      
      for (const table of tables) {
        await prisma.$executeRawUnsafe(`ANALYZE "${table}"`)
        console.log(`✓ Optimized table: ${table}`)
      }

      console.log('✅ Database optimization completed')
    } catch (error) {
      console.error('❌ Database optimization failed:', error)
      throw error
    }
  }
}

// Export for backward compatibility
export default prisma

// Helper for serverless cleanup
export const cleanup = async () => {
  if (process.env.NODE_ENV === 'production') {
    await PostgresConnectionManager.disconnect()
  }
}

// Graceful shutdown handler
process.on('SIGINT', async () => {
  console.log('Received SIGINT, cleaning up database connections...')
  await cleanup()
  process.exit(0)
})

process.on('SIGTERM', async () => {
  console.log('Received SIGTERM, cleaning up database connections...')
  await cleanup()
  process.exit(0)
})