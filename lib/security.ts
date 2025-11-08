/**
 * Security utilities for XSS protection and output encoding
 */

// HTML escaping function to prevent XSS
export function escapeHtml(unsafe: string): string {
  if (typeof unsafe !== 'string') {
    return ''
  }
  
  return unsafe
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, '&#039;')
    .replace(/\//g, '&#x2F;')
}

// Attribute escaping for HTML attributes
export function escapeAttribute(unsafe: string): string {
  if (typeof unsafe !== 'string') {
    return ''
  }
  
  return unsafe
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, '&#039;')
    .replace(/\//g, '&#x2F;')
    .replace(/=/g, '&#x3D;')
}

// JavaScript escaping for preventing script injection
export function escapeJavaScript(unsafe: string): string {
  if (typeof unsafe !== 'string') {
    return ''
  }
  
  return unsafe
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
    .replace(/\f/g, '\\f')
    .replace(/\v/g, '\\v')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

// URL encoding for preventing URL-based XSS
export function escapeUrl(unsafe: string): string {
  if (typeof unsafe !== 'string') {
    return ''
  }
  
  return encodeURIComponent(unsafe)
}

// Sanitize user input by removing potentially dangerous characters
export function sanitizeInput(input: string, options: {
  maxLength?: number
  allowHtml?: boolean
  allowSpecialChars?: boolean
} = {}): string {
  if (typeof input !== 'string') {
    return ''
  }

  let sanitized = input.trim()

  // Remove null bytes and control characters
  sanitized = sanitized.replace(/[\x00-\x1F\x7F]/g, '')

  // Remove potentially dangerous HTML if not allowed
  if (!options.allowHtml) {
    sanitized = sanitized.replace(/<[^>]*>/g, '')
  }

  // Remove special characters if not allowed
  if (!options.allowSpecialChars) {
    sanitized = sanitized.replace(/[<>\"'&]/g, '')
  }

  // Limit length
  if (options.maxLength && sanitized.length > options.maxLength) {
    sanitized = sanitized.substring(0, options.maxLength)
  }

  return sanitized
}

// Validate and sanitize email addresses
export function sanitizeEmail(emailInput: string): string {
  if (typeof emailInput !== 'string') {
    return ''
  }

  const email = emailInput.trim().toLowerCase()
  
  // Basic email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    return ''
  }

  // Remove potentially dangerous characters
  return email.replace(/[<>\"'&]/g, '')
}

// Validate phone numbers
export function sanitizePhone(phone: string): string {
  if (typeof phone !== 'string') {
    return ''
  }

  // Remove all non-digit characters except +, -, (, and )
  const sanitized = phone.replace(/[^\d\+\-\(\)\s]/g, '')
  
  return sanitized.trim()
}

// Content Security Policy header generator
export function generateCSPHeader(options: {
  scriptSrc?: string[]
  styleSrc?: string[]
  imgSrc?: string[]
  connectSrc?: string[]
  fontSrc?: string[]
  objectSrc?: string[]
  mediaSrc?: string[]
  frameSrc?: string[]
} = {}): string {
  const directives: string[] = []

  if (options.scriptSrc) {
    directives.push(`script-src ${options.scriptSrc.join(' ')}`)
  } else {
    // In development, Next.js requires 'unsafe-eval' for React Fast Refresh
    const isDevelopment = process.env.NODE_ENV === 'development'
    if (isDevelopment) {
      directives.push("script-src 'self' 'unsafe-inline' 'unsafe-eval'")
    } else {
      directives.push("script-src 'self' 'unsafe-inline'")
    }
  }

  if (options.styleSrc) {
    directives.push(`style-src ${options.styleSrc.join(' ')}`)
  } else {
    directives.push("style-src 'self' 'unsafe-inline'")
  }

  if (options.imgSrc) {
    directives.push(`img-src ${options.imgSrc.join(' ')}`)
  } else {
    directives.push("img-src 'self' data: https:")
  }

  if (options.connectSrc) {
    directives.push(`connect-src ${options.connectSrc.join(' ')}`)
  } else {
    directives.push("connect-src 'self'")
  }

  if (options.fontSrc) {
    directives.push(`font-src ${options.fontSrc.join(' ')}`)
  } else {
    directives.push("font-src 'self'")
  }

  if (options.objectSrc) {
    directives.push(`object-src ${options.objectSrc.join(' ')}`)
  } else {
    directives.push("object-src 'none'")
  }

  if (options.mediaSrc) {
    directives.push(`media-src ${options.mediaSrc.join(' ')}`)
  } else {
    directives.push("media-src 'self'")
  }

  if (options.frameSrc) {
    directives.push(`frame-src ${options.frameSrc.join(' ')}`)
  } else {
    directives.push("frame-src 'none'")
  }

  return directives.join('; ')
}

// Security headers for API responses
export const securityHeaders = {
  'Content-Security-Policy': generateCSPHeader(),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
}

// Rate limiting headers
export function generateRateLimitHeaders(limit: number, remaining: number, resetTime: number, retryAfter?: number) {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': limit.toString(),
    'X-RateLimit-Remaining': remaining.toString(),
    'X-RateLimit-Reset': new Date(resetTime).toUTCString(),
  }

  if (retryAfter) {
    headers['Retry-After'] = retryAfter.toString()
  }

  return headers
}

// Validate file uploads (if implemented in future)
export function validateFileUpload(file: File, options: {
  maxSize?: number // in bytes
  allowedTypes?: string[]
  allowedExtensions?: string[]
} = {}): { valid: boolean; error?: string } {
  // Check file size
  if (options.maxSize && file.size > options.maxSize) {
    return {
      valid: false,
      error: `File size exceeds maximum allowed size of ${options.maxSize} bytes`
    }
  }

  // Check file type
  if (options.allowedTypes && !options.allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: `File type ${file.type} is not allowed`
    }
  }

  // Check file extension
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (options.allowedExtensions && extension && !options.allowedExtensions.includes(extension)) {
    return {
      valid: false,
      error: `File extension .${extension} is not allowed`
    }
  }

  return { valid: true }
}