import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'

// Unified session validation for both API and SSE
export async function validateSession(request: NextRequest) {
  try {
    const session = await auth(request)
    
    if (!session?.user) {
      return { 
        valid: false, 
        error: 'No valid session found',
        userId: null 
      }
    }

    return { 
      valid: true, 
      error: null,
      userId: session.user.userId,
      user: session.user
    }
  } catch (error) {
    console.error('Session validation error:', error)
    return { 
      valid: false, 
      error: 'Session validation failed',
      userId: null 
    }
  }
}

// Extract session token from request for consistent handling
export function extractSessionToken(request: NextRequest): string | null {
  // Try cookie first
  const cookieToken = request.cookies.get('auth-token')?.value
  if (cookieToken) return cookieToken
  
  // Try authorization header
  const authHeader = request.headers.get('authorization')
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.substring(7)
  }
  
  return null
}

// Check if request is from authenticated user
export async function isAuthenticated(request: NextRequest): Promise<boolean> {
  const validation = await validateSession(request)
  return validation.valid
}