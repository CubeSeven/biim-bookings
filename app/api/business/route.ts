import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { businessCreateSchema } from '@/lib/validations'
import { z } from 'zod'

import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  const session = await auth(request)

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Get user's business
    const business = await prisma.business.findFirst({
      where: { ownerId: parseInt(session.user.userId) },
    })

    if (!business) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 })
    }

    return NextResponse.json({
      data: business,
    })
  } catch (error) {
    console.error('Error fetching business:', error)
    return NextResponse.json(
      { error: 'Failed to fetch business' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const session = await auth(request)

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json()
    console.log('Business creation request body:', body)
    const validatedData = businessCreateSchema.parse(body)

    console.log('Validated business data:', validatedData)
    console.log('Creating business for user ID:', session.user.userId)

    // Create business for the authenticated user
    const business = await prisma.business.create({
      data: {
        name: validatedData.name,
        businessType: validatedData.businessType,
        description: validatedData.description,
        address: validatedData.address,
        contactEmail: validatedData.contactEmail,
        contactPhone: validatedData.contactPhone,
        website: validatedData.website,
        timezone: validatedData.timezone,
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
        ownerId: parseInt(session.user.userId),
      },
    })

    console.log('Business created successfully:', business)

    return NextResponse.json({
      success: true,
      data: business,
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating business:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || 'Invalid business data' },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { error: 'Failed to create business' },
      { status: 500 }
    )
  }
}