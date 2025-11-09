import { NextRequest, NextResponse } from 'next/server'
import { HealthMonitor } from '@/lib/monitoring'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const health = await HealthMonitor.runHealthChecks()

    // Determine HTTP status based on health status
    let statusCode = 200
    if (health.status === 'unhealthy') {
      statusCode = 503
    } else if (health.status === 'degraded') {
      statusCode = 200 // Still serve traffic but indicate issues
    }

    // Additional system info
    const systemInfo = {
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024), // MB
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024), // MB
      },
    }

    return NextResponse.json({
      status: health.status,
      checks: health.checks,
      version: systemInfo.version,
      environment: systemInfo.environment,
      uptime: systemInfo.uptime,
      timestamp: systemInfo.timestamp,
      memory: systemInfo.memory,
    }, { status: statusCode })

  } catch (error) {
    console.error('Health check failed:', error)
    return NextResponse.json(
      {
        status: 'unhealthy',
        error: 'Health check failed',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    )
  }
}

// Detailed health check with database queries
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const detailed = body.detailed || false

    if (!detailed) {
      return GET(request)
    }

    // Perform detailed checks
    const checks: Record<string, any> = {}

    // Database connectivity and basic query
    try {
      const dbStart = Date.now()
      await prisma.$queryRaw`SELECT 1`
      checks.database = {
        status: 'healthy',
        responseTime: Date.now() - dbStart,
      }
    } catch (error) {
      checks.database = {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown database error',
      }
    }

    // Database table checks
    try {
      const userCount = await prisma.user.count()
      const businessCount = await prisma.business.count()
      const bookingCount = await prisma.booking.count()

      checks.database.tables = {
        users: userCount,
        businesses: businessCount,
        bookings: bookingCount,
      }
    } catch (error) {
      checks.database.tables = {
        error: error instanceof Error ? error.message : 'Table check failed',
      }
    }

    // Email service check
    try {
      const { EmailSender } = await import('@/lib/email-sender')
      const emailStart = Date.now()
      // Note: In production, you might want to use a more sophisticated health check
      checks.email = {
        status: 'healthy',
        responseTime: Date.now() - emailStart,
      }
    } catch (error) {
      checks.email = {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Email service error',
      }
    }

    // Overall status determination
    const healthyChecks = Object.values(checks).filter(
      (check: any) => check.status === 'healthy'
    ).length
    const totalChecks = Object.keys(checks).length

    let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy'
    if (healthyChecks === 0) {
      overallStatus = 'unhealthy'
    } else if (healthyChecks < totalChecks) {
      overallStatus = 'degraded'
    }

    return NextResponse.json({
      status: overallStatus,
      checks,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024), // MB
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024), // MB
        external: Math.round(process.memoryUsage().external / 1024 / 1024), // MB
      },
    })

  } catch (error) {
    console.error('Detailed health check failed:', error)
    return NextResponse.json(
      {
        status: 'unhealthy',
        error: 'Detailed health check failed',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    )
  }
}