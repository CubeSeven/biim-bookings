// Centralized error handling and logging utility

export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export enum ErrorCategory {
  VALIDATION = 'validation',
  DATABASE = 'database',
  AUTHENTICATION = 'authentication',
  AUTHORIZATION = 'authorization',
  NETWORK = 'network',
  BUSINESS_LOGIC = 'business_logic',
  EXTERNAL_SERVICE = 'external_service',
  SYSTEM = 'system'
}

export interface AppError {
  message: string
  code?: string
  severity: ErrorSeverity
  category: ErrorCategory
  context?: Record<string, any>
  userId?: string
  businessId?: number
  timestamp: Date
  stack?: string
}

export class ErrorHandler {
  private static instance: ErrorHandler
  private errors: AppError[] = []
  private maxErrors = 1000 // Keep last 1000 errors in memory

  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler()
    }
    return ErrorHandler.instance
  }

  private constructor() {
    // Set up global error handlers in development
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      window.addEventListener('error', this.handleGlobalError.bind(this))
      window.addEventListener('unhandledrejection', this.handleUnhandledRejection.bind(this))
    }
  }

  private handleGlobalError(event: ErrorEvent) {
    this.logError({
      message: event.message,
      severity: ErrorSeverity.HIGH,
      category: ErrorCategory.SYSTEM,
      context: {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      },
      stack: event.error?.stack,
      timestamp: new Date()
    })
  }

  private handleUnhandledRejection(event: PromiseRejectionEvent) {
    this.logError({
      message: `Unhandled promise rejection: ${event.reason}`,
      severity: ErrorSeverity.HIGH,
      category: ErrorCategory.SYSTEM,
      context: { reason: event.reason },
      timestamp: new Date()
    })
  }

  logError(error: AppError): void {
    // Add to in-memory log
    this.errors.push(error)
    
    // Keep only the last maxErrors
    if (this.errors.length > this.maxErrors) {
      this.errors = this.errors.slice(-this.maxErrors)
    }

    // Log to console with appropriate level
    const logMessage = this.formatLogMessage(error)
    
    switch (error.severity) {
      case ErrorSeverity.LOW:
        console.info(logMessage)
        break
      case ErrorSeverity.MEDIUM:
        console.warn(logMessage)
        break
      case ErrorSeverity.HIGH:
      case ErrorSeverity.CRITICAL:
        console.error(logMessage)
        break
    }

    // In production, you might want to send to external logging service
    if (process.env.NODE_ENV === 'production') {
      this.sendToExternalService(error)
    }
  }

  private formatLogMessage(error: AppError): string {
    const parts = [
      `[${error.severity.toUpperCase()}]`,
      `[${error.category}]`,
      error.message
    ]

    if (error.code) {
      parts.push(`(Code: ${error.code})`)
    }

    if (error.context && Object.keys(error.context).length > 0) {
      parts.push(`Context: ${JSON.stringify(error.context)}`)
    }

    return parts.join(' ')
  }

  private async sendToExternalService(error: AppError): Promise<void> {
    // Implementation for external logging service (e.g., Sentry, LogRocket, etc.)
    // This is a placeholder for when you want to integrate with external services
    try {
      // Example: await fetch('/api/logs', { ... })
    } catch (e) {
      // Avoid infinite loops - if logging fails, just console.error
      console.error('Failed to send error to external service:', e)
    }
  }

  // Convenience methods for common error types
  static validationError(message: string, context?: Record<string, any>): AppError {
    return {
      message,
      severity: ErrorSeverity.MEDIUM,
      category: ErrorCategory.VALIDATION,
      context,
      timestamp: new Date()
    }
  }

  static databaseError(message: string, context?: Record<string, any>): AppError {
    return {
      message,
      severity: ErrorSeverity.HIGH,
      category: ErrorCategory.DATABASE,
      context,
      timestamp: new Date()
    }
  }

  static authError(message: string, context?: Record<string, any>): AppError {
    return {
      message,
      severity: ErrorSeverity.HIGH,
      category: ErrorCategory.AUTHENTICATION,
      context,
      timestamp: new Date()
    }
  }

  static businessLogicError(message: string, context?: Record<string, any>): AppError {
    return {
      message,
      severity: ErrorSeverity.MEDIUM,
      category: ErrorCategory.BUSINESS_LOGIC,
      context,
      timestamp: new Date()
    }
  }

  // Get recent errors for debugging
  getRecentErrors(count: number = 50): AppError[] {
    return this.errors.slice(-count)
  }

  // Clear error log
  clearErrors(): void {
    this.errors = []
  }

  // Get error statistics
  getErrorStats(): Record<string, number> {
    const stats: Record<string, number> = {}
    
    this.errors.forEach(error => {
      const key = `${error.category}_${error.severity}`
      stats[key] = (stats[key] || 0) + 1
    })

    return stats
  }
}

// Export singleton instance
export const errorHandler = ErrorHandler.getInstance()

// Export convenience functions
export const logError = (error: AppError) => errorHandler.logError(error)
export const logValidationError = (message: string, context?: Record<string, any>) => 
  errorHandler.logError(ErrorHandler.validationError(message, context))
export const logDatabaseError = (message: string, context?: Record<string, any>) => 
  errorHandler.logError(ErrorHandler.databaseError(message, context))
export const logAuthError = (message: string, context?: Record<string, any>) => 
  errorHandler.logError(ErrorHandler.authError(message, context))
export const logBusinessLogicError = (message: string, context?: Record<string, any>) => 
  errorHandler.logError(ErrorHandler.businessLogicError(message, context))