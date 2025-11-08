import { NextRequest, NextResponse } from 'next/server'
import { verifyJWT, signJWT, type JWTPayload } from './jwt'
import { SignJWT, jwtVerify } from 'jose'
import { randomBytes } from 'crypto'

// Refresh token interface
export interface RefreshTokenPayload {
  userId: string
  email: string
  role: string
  tokenId: string
  iat?: number
  exp?: number
}

// Generate a secure refresh token
export function generateRefreshToken(): string {
  return randomBytes(32).toString('hex')
}

// Sign a refresh token
export async function signRefreshToken(payload: Omit<RefreshTokenPayload, 'iat' | 'exp'>, expiresIn: string = '7d'): Promise<string> {
  try {
    const secret = new TextEncoder().encode(process.env.REFRESH_TOKEN_SECRET || 'fallback-refresh-secret-change-in-production')
    
    return await new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(expiresIn)
      .sign(secret)
  } catch (error) {
    console.error('Error signing refresh token:', error)
    throw new Error('Failed to create refresh token')
  }
}

// Verify a refresh token
export async function verifyRefreshToken(token: string): Promise<RefreshTokenPayload | null> {
  try {
    const secret = new TextEncoder().encode(process.env.REFRESH_TOKEN_SECRET || 'fallback-refresh-secret-change-in-production')
    const { payload } = await jwtVerify(token, secret)
    
    if (typeof payload.userId === 'string' &&
        typeof payload.email === 'string' &&
        typeof payload.role === 'string' &&
        typeof payload.tokenId === 'string') {
      return {
        userId: payload.userId,
        email: payload.email,
        role: payload.role,
        tokenId: payload.tokenId,
        iat: payload.iat,
        exp: payload.exp
      }
    }
    
    return null
  } catch (error) {
    console.error('Refresh token verification failed:', error)
    return null
  }
}

// Refresh access token using refresh token
export async function refreshAccessToken(request: NextRequest): Promise<{ accessToken: string | null; needsReauth: boolean }> {
  try {
    // Get refresh token from cookie
    const refreshTokenCookie = request.cookies.get('refresh-token')
    
    if (!refreshTokenCookie) {
      return { accessToken: null, needsReauth: true }
    }

    // Verify refresh token
    const refreshPayload = await verifyRefreshToken(refreshTokenCookie.value)
    
    if (!refreshPayload) {
      return { accessToken: null, needsReauth: true }
    }

    // Generate new access token
    const accessToken = await signJWT({
      userId: refreshPayload.userId,
      email: refreshPayload.email,
      role: refreshPayload.role,
    })

    return { accessToken, needsReauth: false }
  } catch (error) {
    console.error('Token refresh error:', error)
    return { accessToken: null, needsReauth: true }
  }
}

// Set both access and refresh tokens in response
export function setAuthCookies(response: NextResponse, accessToken: string, refreshToken: string): void {
  // Set access token (short-lived)
  response.cookies.set('auth-token', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 15 * 60, // 15 minutes
    path: '/',
  })

  // Set refresh token (long-lived)
  response.cookies.set('refresh-token', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60, // 7 days
    path: '/',
  })
}

// Clear auth cookies
export function clearAuthCookies(response: NextResponse): void {
  response.cookies.set('auth-token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 0,
    path: '/',
  })

  response.cookies.set('refresh-token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 0,
    path: '/',
  })
}