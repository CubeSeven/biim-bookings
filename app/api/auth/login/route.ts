import { NextResponse } from 'next/server'
import { z } from 'zod'
import { compare } from 'bcryptjs'
import { signJWT } from '@/lib/jwt'
import { rateLimiters, getClientIP } from '@/lib/rate-limiter'
import { setAuthCookies, generateRefreshToken, signRefreshToken } from '@/lib/token-refresh'

import { userLoginSchema } from '@/lib/validations'
import { prisma } from '@/lib/db'

export async function POST(request: Request) {
  try {
    const clientIP = getClientIP(request)
    
    // Apply rate limiting
    const rateLimitResult = rateLimiters.auth(clientIP)
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        {
          error: 'Too many login attempts. Please try again later.',
          retryAfter: Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000)
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': '5',
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': new Date(rateLimitResult.resetTime).toUTCString(),
            'Retry-After': Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000).toString()
          }
        }
      )
    }

    const body = await request.json()
    const { email, password } = userLoginSchema.parse(body)

    // Find user by email with password
    const user = await prisma.user.findUnique({
      where: { email },
    })

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      )
    }

    // Check if user is active
    if (!user.active) {
      return NextResponse.json(
        { error: 'Account is deactivated. Please contact support.' },
        { status: 403 }
      )
    }

    // Check if email is verified
    if (!user.emailVerified) {
      return NextResponse.json(
        { error: 'Please verify your email before logging in.' },
        { status: 403 }
      )
    }

    // Verify password
    if (!(user as any).password) {
      return NextResponse.json(
        { error: 'Invalid credentials. Please use password reset.' },
        { status: 401 }
      )
    }

    const isPasswordValid = await compare(password, (user as any).password)

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      )
    }

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: {
        lastLoginAt: new Date(),
      },
    })

    // Check if user has business setup complete
    const business = await prisma.business.findFirst({
      where: { ownerId: user.id },
      select: { id: true }
    })

    // Generate JWT token and refresh token
    const accessToken = await signJWT({
      userId: user.id.toString(),
      email: user.email,
      role: user.role,
    })

    const refreshToken = await signRefreshToken({
      userId: user.id.toString(),
      email: user.email,
      role: user.role,
      tokenId: generateRefreshToken(),
    })

    // Set secure HTTP-only cookies
    const response = NextResponse.json(
      {
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            emailVerified: user.emailVerified,
            active: user.active,
            businessSetupComplete: !!business,
          },
        },
      },
      { status: 200 }
    )

    // Set both access and refresh tokens
    setAuthCookies(response, accessToken, refreshToken)

    return response
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Login failed. Please try again.' },
      { status: 500 }
    )
  }
}