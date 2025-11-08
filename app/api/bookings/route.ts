import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyCSRFToken } from '@/lib/csrf'
import { validateSession } from '@/lib/session-utils'

import { bookingCreateSchema } from '@/lib/validations'
import { DatabaseService } from '@/lib/db'
import { triggerBookingUpdate } from '@/lib/booking-stream-utils'

// GET all bookings for the authenticated user's business
export async function GET(request: NextRequest) {
  const sessionValidation = await validateSession(request)

  if (!sessionValidation.valid) {
    return NextResponse.json({ error: sessionValidation.error }, { status: 401 })
  }

  // Verify CSRF token for GET requests (optional but good practice)
  const csrfToken = request.headers.get('x-csrf-token')
  if (csrfToken && !verifyCSRFToken(request)) {
    return NextResponse.json({ error: 'Invalid CSRF token' }, { status: 403 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const date = searchParams.get('date')
    const status = searchParams.get('status')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')

    // Build filter conditions
    const where: any = {
      business: {
        ownerId: parseInt(sessionValidation.userId!),
      },
    }

    if (date) {
      const targetDate = new Date(date)
      const nextDay = new Date(targetDate)
      nextDay.setDate(nextDay.getDate() + 1)

      where.startTime = {
        gte: targetDate,
        lt: nextDay,
      }
    }

    if (status) {
      where.status = status.toUpperCase()
    }

    // Get total count for pagination
    const total = await DatabaseService.countBookings(where)

    // Get bookings with pagination
    const bookings = await DatabaseService.getBookings({
      where,
      include: {
        business: {
          select: {
            id: true,
            name: true,
          },
        },
        emailLogs: {
          select: {
            id: true,
            emailType: true,
            status: true,
            createdAt: true,
            sentAt: true,
            failedAt: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
      orderBy: {
        startTime: 'asc',
      },
      skip: (page - 1) * limit,
      take: limit,
    })

    return NextResponse.json({
      data: bookings,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error('Error fetching bookings:', error)
    return NextResponse.json(
      { error: 'Failed to fetch bookings' },
      { status: 500 }
    )
  }
}

// POST to create a new booking
export async function POST(request: NextRequest) {
  const sessionValidation = await validateSession(request)

  if (!sessionValidation.valid) {
    return NextResponse.json({ error: sessionValidation.error }, { status: 401 })
  }

  // Verify CSRF token for state-changing operations
  const csrfToken = request.headers.get('x-csrf-token')
  if (!csrfToken || !verifyCSRFToken(request)) {
    return NextResponse.json({ error: 'Invalid or missing CSRF token' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const validatedData = bookingCreateSchema.parse(body)

    // Get business settings to validate booking rules
    const business = await DatabaseService.getBusinessById(validatedData.businessId)

    if (!business || business.ownerId.toString() !== sessionValidation.userId) {
      return NextResponse.json(
        { error: 'Business not found or access denied' },
        { status: 403 }
      )
    }

    // Parse business settings JSON if it's a string
    const bookingSettings = typeof business.settingsBookingJson === 'string' 
      ? JSON.parse(business.settingsBookingJson)
      : business.settingsBookingJson || {}

    // Check if booking date is within allowed advance booking period
    const now = new Date()
    const maxAdvanceDate = new Date()
    maxAdvanceDate.setDate(maxAdvanceDate.getDate() + (bookingSettings.advanceBookingDays || 30))

    if (new Date(validatedData.startTime) > maxAdvanceDate) {
      return NextResponse.json(
        { error: 'Booking date exceeds maximum advance booking period' },
        { status: 400 }
      )
    }

    // Check party size constraints
    const minPartySize = bookingSettings.minPartySize || 1
    const maxPartySize = bookingSettings.maxPartySize || 10

    if (validatedData.peopleCount < minPartySize || validatedData.peopleCount > maxPartySize) {
      return NextResponse.json(
        { error: `Party size must be between ${minPartySize} and ${maxPartySize}` },
        { status: 400 }
      )
    }

    // Check availability for the requested time slot
    const startTimeDate = new Date(validatedData.startTime)
    const endTimeDate = new Date(startTimeDate.getTime() + 90 * 60000) // Default 90 minutes duration

    const availability = await DatabaseService.checkAvailability(
      validatedData.businessId,
      startTimeDate,
      endTimeDate
    )

    if (!availability.isAvailable) {
      return NextResponse.json(
        {
          error: 'Time slot not available',
          details: availability,
        },
        { status: 409 }
      )
    }

    // Create customer record if it doesn't exist
    let customer = await DatabaseService.findCustomerByEmail(validatedData.customerEmail)

    if (!customer) {
      customer = await DatabaseService.createCustomer({
        name: validatedData.customerName,
        email: validatedData.customerEmail,
        phone: validatedData.customerPhone || '',
      })
    }

    // Determine booking status based on business settings
    const bookingStatus = bookingSettings.autoConfirm ? 'CONFIRMED' : 'PENDING'

    // Create booking
    const booking = await DatabaseService.createBooking({
      businessId: validatedData.businessId,
      startTime: startTimeDate,
      peopleCount: validatedData.peopleCount,
      customerName: validatedData.customerName,
      customerEmail: validatedData.customerEmail,
      customerPhone: validatedData.customerPhone || '',
      notes: validatedData.specialRequests,
      clientDataJson: { source: 'ADMIN_PANEL' },
    })

    // Trigger real-time update to admin dashboard
    console.log(`[API] Booking created successfully, triggering real-time update for business ${validatedData.businessId}`)
    
    // Use a small delay to ensure the database transaction is fully committed
    setTimeout(() => {
      triggerBookingUpdate(validatedData.businessId, {
        action: 'created',
        booking: booking
      })
    }, 100)

    return NextResponse.json({
      data: booking,
      message: `Booking ${bookingStatus.toLowerCase()} successfully`,
    })
  } catch (error) {
    console.error('Error creating booking:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.issues },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to create booking' },
      { status: 500 }
    )
  }
}