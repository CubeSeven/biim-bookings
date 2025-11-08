import { NextRequest, NextResponse } from 'next/server'

import { prisma } from '@/lib/db'
import { EmailService, EmailContext } from '@/lib/email-service'
import { EmailSender } from '@/lib/email-sender'

// Send booking reminders (can be called by cron job)
export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const apiKey = searchParams.get('key')

    // Simple API key protection for cron jobs
    if (apiKey !== process.env.CRON_API_KEY) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const now = new Date()
    const results = {
      processed: 0,
      sent: 0,
      failed: 0,
      errors: [] as string[],
    }

    // Get bookings that need reminders
    const upcomingBookings = await prisma.booking.findMany({
      where: {
        status: 'CONFIRMED',
        startTime: {
          gte: now,
          lte: new Date(now.getTime() + 24 * 60 * 60 * 1000), // Within 24 hours
        },
        reminderSent: false,
      },
      include: {
        business: {
          select: {
            id: true,
            name: true,
            address: true,
            email: true,
            website: true,
            timezone: true,
            settingsRemindersJson: true,
          },
        },
      },
    })

    for (const booking of upcomingBookings) {
      try {
        results.processed++

        const reminderHours = booking.business.settingsRemindersJson?.reminderHours || 24
        const bookingTime = new Date(booking.startTime)
        const reminderTime = new Date(bookingTime.getTime() - reminderHours * 60 * 60 * 1000)

        // Check if it's time to send reminder
        if (reminderTime <= now) {
          const emailContext: EmailContext = {
            bookingId: booking.id,
            businessId: booking.business.id,
            customerName: booking.customerName,
            customerEmail: booking.customerEmail,
            customerPhone: booking.customerPhone,
            businessName: booking.business.name,
            businessAddress: booking.business.address,
            businessPhone: booking.business.phone,
            businessEmail: booking.business.email,
            website: booking.business.website,
            timezone: booking.business.timezone,
            peopleCount: booking.peopleCount,
            startTime: booking.startTime,
            endTime: booking.endTime,
            specialRequests: booking.specialRequests,
            status: booking.status,
            reminderHours,
            gracePeriodMinutes: booking.business.settingsRemindersJson?.gracePeriodMinutes || 15,
          }

          const result = await EmailSender.sendEmail(
            'BOOKING_REMINDER',
            booking.customerEmail,
            booking.customerName,
            emailContext
          )

          if (result.success) {
            results.sent++

            // Mark reminder as sent
            await prisma.booking.update({
              where: { id: booking.id },
              data: {
                reminderSent: true,
                reminderSentAt: new Date(),
              },
            })
          } else {
            results.failed++
            results.errors.push(`Failed to send reminder for booking ${booking.id}: ${result.error}`)
          }
        }
      } catch (error) {
        results.failed++
        results.errors.push(`Error processing booking ${booking.id}: ${error}`)
      }
    }

    return NextResponse.json({
      message: 'Reminder processing completed',
      results,
    })
  } catch (error) {
    console.error('Error sending reminders:', error)
    return NextResponse.json(
      {
        error: 'Failed to send reminders',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}