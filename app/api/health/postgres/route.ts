import { NextRequest, NextResponse } from 'next/server'
import { PostgresConnectionManager } from '@/lib/postgres-db'

export async function GET(request: NextRequest) {
  try {
    // Get detailed health status
    const health = await PostgresConnectionManager.healthCheck()
    
    // Get connection pool status
    const poolStatus = await PostgresConnectionManager.getConnectionPoolStatus()
    
    // Get performance metrics
    const metrics = await PostgresConnectionManager.getPerformanceMetrics()
    
    // Test basic connectivity
    const isConnected = await PostgresConnectionManager.testConnection()
    
    // Determine overall health status
    const isHealthy = health.status === 'healthy' && isConnected
    
    const response = {
      status: isHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      database: {
        type: 'postgresql',
        connection: isConnected,
        health,
        poolStatus,
        metrics: metrics.slice(0, 5), // Limit to top 5 metrics
      },
      environment: {
        nodeEnv: process.env.NODE_ENV,
        databaseUrl: process.env.DATABASE_URL ? 'configured' : 'missing',
        directUrl: process.env.DIRECT_URL ? 'configured' : 'missing',
        connectionLimit: process.env.DATABASE_CONNECTION_LIMIT || 'default',
      },
      performance: {
        responseTime: health.responseTime || 0,
        status: isHealthy ? 'optimal' : 'degraded',
      }
    }
    
    return NextResponse.json(response, {
      status: isHealthy ? 200 : 503,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Content-Type': 'application/json',
      },
    })
    
  } catch (error) {
    console.error('PostgreSQL health check failed:', error)
    
    return NextResponse.json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error',
      database: {
        type: 'postgresql',
        connection: false,
      }
    }, {
      status: 503,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Content-Type': 'application/json',
      },
    })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Handle different health check operations
    switch (body.action) {
      case 'optimize':
        await PostgresConnectionManager.optimizeTables()
        return NextResponse.json({
          status: 'success',
          message: 'Database optimization completed',
          timestamp: new Date().toISOString(),
        })
        
      case 'test-connection':
        const isConnected = await PostgresConnectionManager.testConnection(10000)
        return NextResponse.json({
          status: isConnected ? 'success' : 'failed',
          connected: isConnected,
          timestamp: new Date().toISOString(),
        })
        
      default:
        return NextResponse.json({
          status: 'error',
          message: 'Unknown action',
          availableActions: ['optimize', 'test-connection'],
        }, { status: 400 })
    }
    
  } catch (error) {
    console.error('PostgreSQL health operation failed:', error)
    
    return NextResponse.json({
      status: 'error',
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString(),
    }, { status: 500 })
  }
}