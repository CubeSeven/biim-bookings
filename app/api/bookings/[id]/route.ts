import { NextRequest, NextResponse } from 'next/server'
import { DatabaseService } from '@/lib/db'
import { verifyCSRFToken } from '@/lib/csrf'
import { validateSession } from '@/lib/session-utils'
import { triggerBookingUpdate } from '@/lib/booking-stream-utils'

// GET a single booking
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const sessionValidation = await validateSession(request)

  if (!sessionValidation.valid) {
    return NextResponse.json({ error: sessionValidation.error }, { status: 401 })
  }

  try {
    const { id } = await params
    const bookingId = parseInt(id)

    const bookings = await DatabaseService.getBookings({
      where: {
        id: bookingId,
        business: {
          ownerId: parseInt(sessionValidation.userId!),
        },
      },
      include: {
        business: true,
        emailLogs: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    })

    if (!bookings || bookings.length === 0) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    return NextResponse.json({
      data: bookings[0],
    })
  } catch (error) {
    console.error('Error fetching booking:', error)
    return NextResponse.json(
      { error: 'Failed to fetch booking' },
      { status: 500 }
    )
  }
}

// PUT to update a booking
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Verify CSRF token
  const csrfToken = request.headers.get('x-csrf-token')
  if (!csrfToken || !verifyCSRFToken(request)) {
    return NextResponse.json({ error: 'Invalid or missing CSRF token' }, { status: 403 })
  }

  const sessionValidation = await validateSession(request)

  if (!sessionValidation.valid) {
    console.error(`PUT /api/bookings/[id] - ${sessionValidation.error}`)
    return NextResponse.json({ error: sessionValidation.error }, { status: 401 })
  }

  try {
    const { id } = await params
    const bookingId = parseInt(id)
    const body = await request.json()

    // Verify booking ownership
    const existingBookings = await DatabaseService.getBookings({
      where: {
        id: bookingId,
        business: {
          ownerId: parseInt(sessionValidation.userId!),
        },
      },
    })

    if (!existingBookings || existingBookings.length === 0) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    const updatedBooking = await DatabaseService.updateBooking(bookingId, body)

    // Only trigger real-time update if the database operation was successful
    // and we have the business information
    if (existingBookings[0] && updatedBooking) {
      console.log(`[API] Booking ${bookingId} updated successfully, triggering real-time update`)
      
      // Use a small delay to ensure the database transaction is fully committed
      setTimeout(() => {
        triggerBookingUpdate(existingBookings[0].businessId, {
          action: 'updated',
          booking: updatedBooking
        })
      }, 100)
    } else {
      console.error(`[API] Failed to update booking ${bookingId} or missing business information`)
    }

    return NextResponse.json({
      data: updatedBooking,
      message: 'Booking updated successfully',
    })
  } catch (error) {
    console.error('Error updating booking:', error)
    return NextResponse.json(
      { error: 'Failed to update booking' },
      { status: 500 }
    )
  }
}

// DELETE a booking
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Verify CSRF token
  const csrfToken = request.headers.get('x-csrf-token')
  if (!csrfToken || !verifyCSRFToken(request)) {
    return NextResponse.json({ error: 'Invalid or missing CSRF token' }, { status: 403 })
  }

  const sessionValidation = await validateSession(request)

  if (!sessionValidation.valid) {
    console.error(`DELETE /api/bookings/[id] - ${sessionValidation.error}`)
    return NextResponse.json({ error: sessionValidation.error }, { status: 401 })
  }

  try {
    const { id } = await params
    const bookingId = parseInt(id)

    // Verify booking ownership
    const existingBookings = await DatabaseService.getBookings({
      where: {
        id: bookingId,
        business: {
          ownerId: parseInt(sessionValidation.userId!),
        },
      },
    })

    if (!existingBookings || existingBookings.length === 0) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }
    // Store business ID before deletion for triggering update
    const businessId = existingBookings[0].businessId

    // Delete the booking (this will cascade delete email logs due to the relation)
    await DatabaseService.deleteBooking(bookingId)
    
    console.log(`[API] Booking ${bookingId} deleted successfully, triggering real-time update`)
    
    // Trigger real-time update to admin dashboard after successful deletion
    // Use a small delay to ensure the database transaction is fully committed
    setTimeout(() => {
      triggerBookingUpdate(businessId, {
        action: 'deleted',
        booking: { id: bookingId, businessId }
      })
    }, 100)

    return NextResponse.json({
      message: 'Booking deleted successfully',
    })
  } catch (error) {
    console.error('Error deleting booking:', error)
    
    // Handle specific Prisma error for record not found (P2025)
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2025') {
      // For P2025 errors, we need to extract the booking info from the error or try to get it
      // Since the booking was already deleted, we can consider this a success
      return NextResponse.json({
        message: 'Booking deleted successfully',
      })
    }
    
    return NextResponse.json(
      { error: 'Failed to delete booking' },
      { status: 500 }
    )
  }
}