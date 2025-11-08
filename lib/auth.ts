import { PrismaClient } from '@prisma/client'
import { verifyJWT, type JWTPayload } from './jwt'
import { NextRequest } from 'next/server'

import { prisma } from '@/lib/db'

// Real authentication with JWT verification
export async function auth(request?: NextRequest): Promise<{ user: JWTPayload | null }> {
  try {
    if (!request) {
      return { user: null }
    }

    // Get token from Authorization header or cookie
    const authHeader = request.headers.get('authorization')
    const cookieHeader = request.headers.get('cookie')
    
    let token = null
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7)
    } else if (cookieHeader) {
      const cookies = cookieHeader.split(';').reduce((acc, cookie) => {
        const [key, value] = cookie.trim().split('=')
        acc[key] = value
        return acc
      }, {} as Record<string, string>)
      
      token = cookies['auth-token']
    }

    if (!token) {
      return { user: null }
    }

    // Verify JWT token
    const payload = await verifyJWT(token)
    
    if (!payload) {
      return { user: null }
    }

    // Additional check: verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: {
        id: parseInt(payload.userId),
        email: payload.email,
        active: true
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        active: true
      }
    })

    if (!user) {
      return { user: null }
    }

    return {
      user: {
        userId: user.id.toString(),
        email: user.email,
        role: user.role,
      }
    }
  } catch (error) {
    console.error('Authentication error:', error)
    return { user: null }
  }
}

// Helper function to get user from request
export async function getUserFromRequest(request: NextRequest) {
  const { user } = await auth(request)
  return user
}

// Check if user has specific role
export function hasRole(user: JWTPayload | null, role: string): boolean {
  return user?.role === role
}

// Check if user owns a resource
export async function ownsResource(
  user: JWTPayload | null,
  resourceType: 'business' | 'booking',
  resourceId: number
): Promise<boolean> {
  if (!user) return false

  try {
    switch (resourceType) {
      case 'business':
        const business = await prisma.business.findUnique({
          where: { id: resourceId },
          select: { ownerId: true }
        })
        return business?.ownerId.toString() === user.userId

      case 'booking':
        const booking = await prisma.booking.findUnique({
          where: { id: resourceId },
          include: { business: { select: { ownerId: true } } }
        })
        return booking?.business.ownerId.toString() === user.userId

      default:
        return false
    }
  } catch (error) {
    console.error('Error checking resource ownership:', error)
    return false
  }
}

export { prisma }