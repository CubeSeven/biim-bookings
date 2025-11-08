import { NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'

import { prisma } from '@/lib/db'
import { userRegisterSchema } from '@/lib/validations'
import { rateLimiters, getClientIP } from '@/lib/rate-limiter'
import { generateSessionToken } from '@/lib/jwt'

// Helper function to generate email verification token
function generateVerificationToken(): string {
  return generateSessionToken()
}

export async function POST(request: Request) {
  try {
    const clientIP = getClientIP(request)
    
    // Apply rate limiting
    const rateLimitResult = rateLimiters.registration(clientIP)
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        {
          error: 'Too many registration attempts. Please try again later.',
          retryAfter: Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000)
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': '3',
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': new Date(rateLimitResult.resetTime).toUTCString(),
            'Retry-After': Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000).toString()
          }
        }
      )
    }

    const body = await request.json()
    const { email, password, name, businessType } = userRegisterSchema.parse(body)
    
    // For testing, allow any business type if not provided
    let selectedBusinessType = businessType
    if (!selectedBusinessType) {
      selectedBusinessType = 'RESTAURANT' // Default to restaurant for testing
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    })

    if (existingUser) {
      return NextResponse.json(
        { error: 'User with this email already exists' },
        { status: 400 }
      )
    }

    // Hash password with proper salt rounds
    const hashedPassword = await bcrypt.hash(password, 12)

    // Create user with password
    const user = await prisma.user.create({
      data: {
        email,
        name,
        role: 'BUSINESS_OWNER',
        emailVerified: false, // Require email verification
        active: true,
        password: hashedPassword, // Store hashed password
        emailVerificationToken: generateVerificationToken(), // Generate verification token
      },
    })

    // Create sample business (optional - user may create this later)
    const defaultBusinessData = {
      name: `${name}'s Restaurant`,
      businessType: businessType || 'RESTAURANT',
      timezone: 'America/New_York',
      contactEmail: email,
      settingsCapacityJson: {
        maxReservations: 20,
        maxPeople: 50,
      },
      settingsHoursJson: {
        monday: { open: '17:00', close: '23:00', closed: false },
        tuesday: { open: '17:00', close: '23:00', closed: false },
        wednesday: { open: '17:00', close: '23:00', closed: false },
        thursday: { open: '17:00', close: '23:00', closed: false },
        friday: { open: '17:00', close: '23:30', closed: false },
        saturday: { open: '17:00', close: '23:30', closed: false },
        sunday: { open: null, close: null, closed: true },
      },
      settingsRemindersJson: {
        reminderHours: 4,
        gracePeriodMinutes: 15,
      },
      settingsBookingJson: {
        slotDurationMinutes: 90,
        advanceBookingDays: 30,
        minPartySize: 1,
        maxPartySize: 12,
        autoConfirm: false,
      },
    }

    // Create business only if user selected one
    if (selectedBusinessType) {
      await prisma.business.create({
        data: {
          ...defaultBusinessData,
          businessType: selectedBusinessType,
          ownerId: user.id,
        },
      })
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          userId: user.id,
          message: 'Registration successful. Please complete your business setup.',
          business: businessType ? 'Sample business created' : null,
        },
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Registration error:', error)
    return NextResponse.json(
      { error: 'Registration failed. Please try again.' },
      { status: 500 }
    )
  }
}