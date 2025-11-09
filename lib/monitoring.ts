import * as Sentry from '@sentry/nextjs'

// Initialize Sentry for error tracking
export function initializeMonitoring() {
  if (process.env.NODE_ENV === 'production' && process.env.SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV,
      tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
      beforeSend(event: Sentry.ErrorEvent, hint?: Sentry.EventHint) {
        // Filter out sensitive information
        if (event.exception?.values?.[0]) {
          const exception = event.exception.values[0]
          if (exception?.stacktrace?.frames) {
            // Create a new array to avoid direct mutation
            const filteredFrames = exception.stacktrace.frames.map((frame: any) => ({
              ...frame,
              vars: undefined, // Remove local variables
            }))
            // Safely assign the filtered frames
            if (event.exception?.values?.[0]?.stacktrace) {
              event.exception.values[0].stacktrace.frames = filteredFrames
            }
          }
        }

        // Filter out known non-critical errors
        const ignoredErrors = [
          'Network request failed',
          'Request aborted',
          'ResizeObserver loop limit exceeded',
        ]

        const errorMessage = event.exception?.values?.[0]?.value || event.message
        if (ignoredErrors.some(ignored => errorMessage?.includes(ignored))) {
          return null
        }

        return event
      },
    })
  }
}

// Custom error monitoring
export class ErrorMonitor {
  static captureException(error: Error, context?: Record<string, any>) {
    if (process.env.NODE_ENV === 'production' && process.env.SENTRY_DSN) {
      Sentry.captureException(error, {
        contexts: { custom: context },
        tags: {
          component: context?.component || 'unknown',
        },
      })
    } else {
      console.error('Error captured:', error, context)
    }
  }

  static captureMessage(message: string, level: Sentry.SeverityLevel = 'info', context?: Record<string, any>) {
    if (process.env.NODE_ENV === 'production' && process.env.SENTRY_DSN) {
      Sentry.captureMessage(message, {
        level,
        contexts: { custom: context },
        tags: {
          component: context?.component || 'unknown',
        },
      })
    } else {
      console.log(`Message captured [${level}]:`, message, context)
    }
  }

  static setUser(user: { id: string; email: string; name?: string }) {
    if (process.env.NODE_ENV === 'production' && process.env.SENTRY_DSN) {
      Sentry.setUser(user)
    }
  }

  static clearUser() {
    if (process.env.NODE_ENV === 'production' && process.env.SENTRY_DSN) {
      Sentry.setUser(null)
    }
  }

  static addBreadcrumb(breadcrumb: Sentry.Breadcrumb) {
    if (process.env.NODE_ENV === 'production' && process.env.SENTRY_DSN) {
      Sentry.addBreadcrumb(breadcrumb)
    }
  }
}

// Performance monitoring
export class PerformanceMonitor {
  static startTransaction(name: string): any {
    if (process.env.NODE_ENV === 'production' && process.env.SENTRY_DSN) {
      return (Sentry as any).startTransaction?.({
        name,
        op: 'navigation',
      })
    }
    return undefined
  }

  static setTransactionData(transaction: any, data: Record<string, any>) {
    if (transaction && process.env.NODE_ENV === 'production') {
      transaction.setData(data)
    }
  }

  static finishTransaction(transaction: any, status: any = 'ok') {
    if (transaction && process.env.NODE_ENV === 'production') {
      transaction.setStatus(status)
      transaction.finish()
    }
  }
}

// Health check monitoring
export class HealthMonitor {
  private static checks: Map<string, () => Promise<boolean>> = new Map()

  static registerCheck(name: string, check: () => Promise<boolean>) {
    this.checks.set(name, check)
  }

  static async runHealthChecks(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy'
    checks: Record<string, boolean>
    timestamp: string
  }> {
    const results: Record<string, boolean> = {}
    let healthyCount = 0
    const totalChecks = this.checks.size

    for (const [name, check] of Array.from(this.checks.entries())) {
      try {
        results[name] = await check()
        if (results[name]) healthyCount++
      } catch (error) {
        results[name] = false
        ErrorMonitor.captureException(error as Error, { component: 'HealthMonitor', check: name })
      }
    }

    let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy'
    if (healthyCount === 0) {
      status = 'unhealthy'
    } else if (healthyCount < totalChecks) {
      status = 'degraded'
    }

    return {
      status,
      checks: results,
      timestamp: new Date().toISOString(),
    }
  }
}

// Database health check
export const databaseHealthCheck = async (): Promise<boolean> => {
  try {
    // Check if we're in build time
    if (process.env.NEXT_PHASE === 'phase-production-build' ||
        process.env.NODE_ENV === undefined ||
        process.argv.some(arg => arg.includes('next') && arg.includes('build'))) {
      console.warn('Database health check skipped during build time')
      return true // Return true during build to prevent errors
    }
    
    const { prisma } = await import('./db')
    await prisma.$queryRaw`SELECT 1`
    return true
  } catch (error) {
    // Don't send to Sentry during build time
    if (process.env.NEXT_PHASE === 'phase-production-build' ||
        process.env.NODE_ENV === undefined ||
        process.argv.some(arg => arg.includes('next') && arg.includes('build'))) {
      console.warn('Database health check failed during build time:', error)
      return true // Return true during build to prevent errors
    }
    
    ErrorMonitor.captureException(error as Error, { component: 'DatabaseHealthCheck' })
    return false
  }
}

// Email service health check
export const emailHealthCheck = async (): Promise<boolean> => {
  try {
    const { EmailSender } = await import('./email-sender')
    // Try to send a test email to a disposable service
    await EmailSender.sendEmail('TEST', 'healthcheck@logger.com', 'Health Check', {})
    return true
  } catch (error) {
    // Don't send test email errors to Sentry (they might be due to email service issues)
    console.warn('Email health check failed:', error)
    return false
  }
}

// Initialize health checks
HealthMonitor.registerCheck('database', databaseHealthCheck)
HealthMonitor.registerCheck('email', emailHealthCheck)