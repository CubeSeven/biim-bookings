import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { generateCSRFToken, setCSRFCookie, addCSRFHeaders } from '@/lib/csrf'

export async function GET(request: NextRequest) {
  try {
    const session = await auth(request)

    if (!session?.user) {
      return NextResponse.json({ user: null }, { status: 200 })
    }

    // Get additional user details from database
    const { prisma } = await import('@/lib/db')
    
    const user = await prisma.user.findUnique({
      where: { id: parseInt(session.user.userId) },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        emailVerified: true,
        active: true,
        phone: true,
        avatarUrl: true,
        createdAt: true,
        lastLoginAt: true,
      }
    })

    if (!user || !user.active) {
      return NextResponse.json({ user: null }, { status: 200 })
    }

    // Check if user has business setup complete
    const business = await prisma.business.findFirst({
      where: { ownerId: user.id },
      select: { id: true }
    })

    const userWithBusinessSetup = {
      ...user,
      businessSetupComplete: !!business,
    }

    // Generate and set CSRF token
    const csrfToken = generateCSRFToken()
    console.log('Session API: User found:', userWithBusinessSetup)
    console.log('Session API: Generated CSRF token:', csrfToken)
    
    const response = NextResponse.json({
      user: userWithBusinessSetup
    }, { status: 200 })
    
    // Set CSRF token in cookie and headers
    setCSRFCookie(response, csrfToken)
    addCSRFHeaders(response, csrfToken)
    console.log('Session API: CSRF cookie and header set in response')
    
    return response

  } catch (error) {
    console.error('Session check error:', error)
    return NextResponse.json({ user: null }, { status: 200 })
  }
}