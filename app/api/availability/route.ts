import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { z } from 'zod'

import { DatabaseService } from '@/lib/db'

// Schema for availability checking
const availabilityCheckSchema = z.object({
  businessId: z.number().positive(),
  date: z.string().datetime(),
  partySize: z.number().min(1).max(50).optional(),
})

// Schema for generating time slots
const timeSlotsSchema = z.object({
  businessId: z.number().positive(),
  date: z.string().datetime(),
  partySize: z.number().min(1).max(50).optional(),
})

// GET to check availability for a specific time slot
export async function GET(request: NextRequest) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const businessId = parseInt(searchParams.get('businessId') || '')
    const date = searchParams.get('date')
    const partySize = searchParams.get('partySize')
    const startTime = searchParams.get('startTime')
    const endTime = searchParams.get('endTime')

    if (!businessId || !date) {
      return NextResponse.json(
        { error: 'Business ID and date are required' },
        { status: 400 }
      )
    }

    // Get business to verify ownership and get settings
    const business = await DatabaseService.getBusinessById(businessId)

    if (!business || business.ownerId !== parseInt(session.user.userId)) {
      return NextResponse.json(
        { error: 'Business not found or access denied' },
        { status: 403 }
      )
    }

    const targetDate = new Date(date)

    // Check if the date is within operating hours
    const dayOfWeek = targetDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
    const dayHours = (business.settingsHoursJson as any)?.[dayOfWeek]

    if (dayHours?.closed) {
      return NextResponse.json({
        isAvailable: false,
        reason: 'Business is closed on this day',
        timeSlots: [],
      })
    }

    // If specific time range is provided, check that exact slot
    if (startTime && endTime) {
      const slotStart = new Date(startTime)
      const slotEnd = new Date(endTime)

      // Check if the requested time is within business hours
      const [businessOpen, businessClose] = [dayHours.open, dayHours.close].map(time => {
        const [hours, minutes] = time.split(':')
        const date = new Date(targetDate)
        date.setHours(parseInt(hours), parseInt(minutes), 0, 0)
        return date
      })

      if (slotStart < businessOpen || slotEnd > businessClose) {
        return NextResponse.json({
          isAvailable: false,
          reason: 'Requested time is outside business hours',
          businessHours: { open: dayHours.open, close: dayHours.close },
        })
      }

      const timeSlot = slotStart.toTimeString().slice(0, 5) // HH:MM format
      const availability = await DatabaseService.checkAvailability(
        businessId,
        slotStart,
        undefined,
        partySize ? parseInt(partySize) : 1,
        timeSlot
      )

      return NextResponse.json({
        isAvailable: availability.isAvailable,
        reason: availability.isAvailable ? 'Available' : 'Slot is fully booked',
        details: availability,
        businessHours: { open: dayHours.open, close: dayHours.close },
      })
    }

    // Generate available time slots for the entire day
    const timeSlots = await generateTimeSlots(business, targetDate, partySize ? parseInt(partySize) : undefined)

    return NextResponse.json({
      isAvailable: timeSlots.some(slot => slot.available),
      date,
      businessHours: { open: dayHours.open, close: dayHours.close },
      timeSlots,
      settings: {
        slotDurationMinutes: (business.settingsBookingJson as any)?.slotDurationMinutes || 90,
        maxReservations: (business.settingsCapacityJson as any)?.maxReservations || 20,
        maxPeople: (business.settingsCapacityJson as any)?.maxPeople || 50,
      },
    })
  } catch (error) {
    console.error('Error checking availability:', error)
    return NextResponse.json(
      { error: 'Failed to check availability' },
      { status: 500 }
    )
  }
}

// Helper function to generate time slots for a day
async function generateTimeSlots(business: any, date: Date, partySize?: number) {
  const dayOfWeek = date.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
  const dayHours = (business.settingsHoursJson as any)?.[dayOfWeek]

  if (dayHours?.closed) {
    return []
  }

  const [openTime, closeTime] = [dayHours.open, dayHours.close].map(time => {
    const [hours, minutes] = time.split(':')
    const timeDate = new Date(date)
    timeDate.setHours(parseInt(hours), parseInt(minutes), 0, 0)
    return timeDate
  })

  const slotDuration = (business.settingsBookingJson as any)?.slotDurationMinutes || 90
  const maxReservations = (business.settingsCapacityJson as any)?.maxReservations || 20
  const maxPeople = (business.settingsCapacityJson as any)?.maxPeople || 50

  const slots = []
  let currentSlotStart = new Date(openTime)

  while (currentSlotStart < closeTime) {
    const currentSlotEnd = new Date(currentSlotStart)
    currentSlotEnd.setMinutes(currentSlotEnd.getMinutes() + slotDuration)

    // Don't create slots that would extend beyond closing time
    if (currentSlotEnd > closeTime) {
      break
    }

    // Check availability for this slot
    const timeSlot = currentSlotStart.toTimeString().slice(0, 5) // HH:MM format
    const availability = await DatabaseService.checkAvailability(
      business.id,
      currentSlotStart,
      undefined,
      partySize || 1,
      timeSlot
    )

    // Check if party size fits within remaining capacity
    const canAccommodateParty = !partySize ||
      (availability.availablePeople >= partySize && availability.availableReservations > 0)

    slots.push({
      startTime: currentSlotStart.toISOString(),
      endTime: currentSlotEnd.toISOString(),
      available: availability.isAvailable && canAccommodateParty,
      currentReservations: availability.currentReservations,
      maxReservations,
      currentPeople: availability.currentPeople,
      maxPeople,
      availableReservations: availability.availableReservations,
      availablePeople: availability.availablePeople,
      status: availability.isAvailable && canAccommodateParty ? 'available' : 'full',
    })

    currentSlotStart = new Date(currentSlotEnd)
  }

  return slots
}