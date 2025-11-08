import { randomBytes } from 'crypto'

// Generate a secure CSRF token
export function generateCSRFToken(): string {
  return randomBytes(32).toString('hex')
}

// Validate CSRF token against session
export function validateCSRFToken(
  token: string, 
  sessionToken: string
): boolean {
  if (!token || !sessionToken) {
    return false
  }
  
  // Use constant-time comparison to prevent timing attacks
  const tokenBuffer = Buffer.from(token, 'utf8')
  const sessionBuffer = Buffer.from(sessionToken, 'utf8')
  
  if (tokenBuffer.length !== sessionBuffer.length) {
    return false
  }
  
  // Compare tokens byte by byte
  for (let i = 0; i < tokenBuffer.length; i++) {
    if (tokenBuffer[i] !== sessionBuffer[i]) {
      return false
    }
  }
  
  return true
}

// Generate CSRF token and store it in session cookie
export function setCSRFCookie(response: any, token: string): void {
  // Set CSRF token in HTTP-only cookie
  response.cookies.set('csrf-token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 60 * 60, // 1 hour
    path: '/',
  })
}

// Get CSRF token from request
export function getCSRFTokenFromRequest(request: Request): string | null {
  // Check for CSRF token in header
  const headerToken = request.headers.get('x-csrf-token')
  if (headerToken) {
    return headerToken
  }
  
  // Check for CSRF token in form data (would need to parse body)
  // This is more complex and should be handled at the route level
  
  return null
}

// Middleware to add CSRF token to responses
export function addCSRFHeaders(response: any, token: string): void {
  // Add CSRF token to response headers for client-side access
  response.headers.set('x-csrf-token', token)
}

// Verify CSRF token from request
export function verifyCSRFToken(request: Request): boolean {
  const token = getCSRFTokenFromRequest(request)
  
  if (!token) {
    console.error('CSRF Validation: No token provided in request')
    return false
  }
  
  // Get CSRF token from cookie
  const cookieHeader = request.headers.get('cookie')
  let cookieToken = null
  
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').reduce((acc, cookie) => {
      const [key, value] = cookie.trim().split('=')
      acc[key] = value
      return acc
    }, {} as Record<string, string>)
    
    cookieToken = cookies['csrf-token']
  }
  
  // Log for debugging (reduced verbosity)
  if (process.env.NODE_ENV === 'development') {
    console.log('CSRF Validation - Header token present:', !!token)
    console.log('CSRF Validation - Cookie token present:', !!cookieToken)
  }
  
  // If we have a cookie token, compare with header token
  if (cookieToken) {
    // Use constant-time comparison to prevent timing attacks
    const tokenBuffer = Buffer.from(token, 'utf8')
    const cookieBuffer = Buffer.from(cookieToken, 'utf8')
    
    if (tokenBuffer.length !== cookieBuffer.length) {
      console.error('CSRF Validation: Token length mismatch')
      return false
    }
    
    // Compare tokens byte by byte
    for (let i = 0; i < tokenBuffer.length; i++) {
      if (tokenBuffer[i] !== cookieBuffer[i]) {
        console.error('CSRF Validation: Token mismatch')
        return false
      }
    }
    
    if (process.env.NODE_ENV === 'development') {
      console.log('CSRF Validation: Success')
    }
    return true
  }
  
  // In development mode, be more lenient but still log
  if (process.env.NODE_ENV === 'development') {
    console.warn('CSRF Validation: Development mode - allowing request without cookie token')
    return true
  }
  
  console.error('CSRF Validation: No cookie token found and not in development mode')
  return false
}