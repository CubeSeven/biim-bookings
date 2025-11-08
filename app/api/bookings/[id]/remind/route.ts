import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { DatabaseService } from '@/lib/db'
import { triggerBookingUpdate } from '@/lib/booking-stream-utils'

// POST to send reminder for a booking
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { id } = await params
    const bookingId = parseInt(id)

    // Get booking to verify ownership and get details
    const booking = await DatabaseService.getBookings({
      where: {
        id: bookingId,
        business: {
          ownerId: parseInt(session.user.userId),
        },
      },
      include: {
        business: true,
      },
    })

    if (!booking || booking.length === 0) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    const bookingData = booking[0]

    // Create reminder email log
    await DatabaseService.createEmailLog({
      bookingId,
      emailType: 'REMINDER_CLIENT',
      recipientEmail: bookingData.customerEmail,
      recipientName: bookingData.customerName,
      subject: 'Reservation Reminder',
      bodyHtml: generateReminderEmailHtml(bookingData),
      bodyText: generateReminderEmailText(bookingData),
      status: 'PENDING',
    })

    // Update booking to mark reminder as sent
    const updatedBooking = await DatabaseService.updateBooking(bookingId, {
      reminderSent: true,
    })

    // Trigger real-time update to admin dashboard
    triggerBookingUpdate(bookingData.businessId, {
      action: 'updated',
      booking: updatedBooking
    })

    return NextResponse.json({
      message: 'Reminder sent successfully',
    })
  } catch (error) {
    console.error('Error sending reminder:', error)
    return NextResponse.json(
      { error: 'Failed to send reminder' },
      { status: 500 }
    )
  }
}

function generateReminderEmailHtml(booking: any): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h1 style="color: #3b82f6; margin-bottom: 20px;">Reservation Reminder</h1>
        <p>Hi ${booking.customerName},</p>
        <p>This is a friendly reminder about your upcoming reservation:</p>

        <div style="background-color: #ffffff; padding: 15px; border-radius: 6px; margin: 20px 0;">
          <h3 style="color: #333; margin-bottom: 10px;">Reservation Details:</h3>
          <p><strong>Date:</strong> ${new Date(booking.startTime).toLocaleDateString()}</p>
          <p><strong>Time:</strong> ${new Date(booking.startTime).toLocaleTimeString()}</p>
          <p><strong>Party Size:</strong> ${booking.peopleCount} people</p>
          <p><strong>Status:</strong> <span style="color: #3b82f6;">Confirmed</span></p>
        </div>

        <p style="color: #666; margin-top: 20px;">
          We look forward to seeing you! If you need to make any changes to your reservation, please contact us as soon as possible.
        </p>
      </div>
    </div>
  `
}

function generateReminderEmailText(booking: any): string {
  return `
Reservation Reminder

Hi ${booking.customerName},

This is a friendly reminder about your upcoming reservation:

Reservation Details:
Date: ${new Date(booking.startTime).toLocaleDateString()}
Time: ${new Date(booking.startTime).toLocaleTimeString()}
Party Size: ${booking.peopleCount} people
Status: Confirmed

We look forward to seeing you! If you need to make any changes to your reservation, please contact us as soon as possible.
  `
}