import { NextRequest, NextResponse } from 'next/server'
import { refreshAccessToken } from '@/lib/token-refresh'
import { rateLimiters, getClientIP } from '@/lib/rate-limiter'

export async function POST(request: NextRequest) {
  try {
    const clientIP = getClientIP(request)
    
    // Apply rate limiting for token refresh
    const rateLimitResult = rateLimiters.api(clientIP)
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        {
          error: 'Too many refresh attempts. Please try again later.',
          retryAfter: Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000)
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': '100',
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': new Date(rateLimitResult.resetTime).toUTCString(),
            'Retry-After': Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000).toString()
          }
        }
      )
    }

    // Attempt to refresh the access token
    const { accessToken, needsReauth } = await refreshAccessToken(request)

    if (needsReauth || !accessToken) {
      return NextResponse.json(
        { error: 'Invalid or expired refresh token' },
        { status: 401 }
      )
    }

    // Set new access token in response
    const response = NextResponse.json(
      { 
        success: true,
        message: 'Token refreshed successfully',
        accessToken: accessToken 
      },
      { status: 200 }
    )

    // Set new access token cookie (refresh token stays the same)
    response.cookies.set('auth-token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 15 * 60, // 15 minutes
      path: '/',
    })

    return response

  } catch (error) {
    console.error('Token refresh error:', error)
    return NextResponse.json(
      { error: 'Token refresh failed' },
      { status: 500 }
    )
  }
}