import { EmailService, EmailContext } from './email-service'
import { EmailSender } from './email-sender'
import { prisma } from './db'

export class BookingEmailService {
  static async sendBookingConfirmationEmails(bookingId: number): Promise<void> {
    try {
      // Get booking with business details
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
          business: {
            select: {
              id: true,
              name: true,
              address: true,
              contactPhone: true,
              contactEmail: true,
              website: true,
              timezone: true,
              settingsBookingJson: true,
            },
          },
        },
      })

      if (!booking) {
        console.error(`Booking ${bookingId} not found for email confirmation`)
        return
      }

      const business = booking.business
      const isAutoConfirmed = business.settingsBookingJson?.autoConfirm || false

      // Send customer confirmation email
      const customerContext: EmailContext = {
        bookingId: booking.id,
        businessId: business.id,
        customerName: booking.customerName,
        customerEmail: booking.customerEmail,
        customerPhone: booking.customerPhone,
        businessName: business.name,
        businessAddress: business.address,
        businessPhone: business.contactPhone,
        businessEmail: business.contactEmail,
        website: business.website,
        timezone: business.timezone,
        peopleCount: booking.peopleCount,
        startTime: booking.startTime,
        endTime: booking.endTime,
        specialRequests: booking.specialRequests,
        status: booking.status,
      }

      const customerEmailType = isAutoConfirmed ? 'BOOKING_CONFIRMATION' : 'BOOKING_PENDING'
      await EmailSender.sendEmail(
        customerEmailType,
        booking.customerEmail,
        booking.customerName,
        customerContext
      )

      // Send owner notification email
      const ownerContext: EmailContext = {
        ...customerContext,
        customerName: booking.customerName,
        customerEmail: booking.customerEmail,
        customerPhone: booking.customerPhone,
      }

      await EmailSender.sendEmail(
        'OWNER_NOTIFICATION',
        business.contactEmail,
        business.name,
        ownerContext
      )

      console.log(`Booking confirmation emails sent for booking ${bookingId}`)
    } catch (error) {
      console.error(`Failed to send booking confirmation emails for booking ${bookingId}:`, error)
    }
  }

  static async sendBookingReminderEmails(bookingId: number): Promise<void> {
    try {
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
          business: {
            select: {
              id: true,
              name: true,
              address: true,
              contactPhone: true,
              contactEmail: true,
              website: true,
              timezone: true,
              settingsRemindersJson: true,
            },
          },
        },
      })

      if (!booking) {
        console.error(`Booking ${bookingId} not found for reminder`)
        return
      }

      const business = booking.business
      const reminderHours = business.settingsRemindersJson?.reminderHours || 24

      const customerContext: EmailContext = {
        bookingId: booking.id,
        businessId: business.id,
        customerName: booking.customerName,
        customerEmail: booking.customerEmail,
        customerPhone: booking.customerPhone,
        businessName: business.name,
        businessAddress: business.address,
        businessPhone: business.contactPhone,
        businessEmail: business.contactEmail,
        website: business.website,
        timezone: business.timezone,
        peopleCount: booking.peopleCount,
        startTime: booking.startTime,
        endTime: booking.endTime,
        specialRequests: booking.specialRequests,
        status: booking.status,
        reminderHours,
        gracePeriodMinutes: business.settingsRemindersJson?.gracePeriodMinutes || 15,
      }

      await EmailSender.sendEmail(
        'BOOKING_REMINDER',
        booking.customerEmail,
        booking.customerName,
        customerContext
      )

      console.log(`Booking reminder email sent for booking ${bookingId}`)
    } catch (error) {
      console.error(`Failed to send booking reminder email for booking ${bookingId}:`, error)
    }
  }

  static async sendBookingCancellationEmails(bookingId: number, cancelledBy: 'customer' | 'business', reason?: string): Promise<void> {
    try {
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
          business: {
            select: {
              id: true,
              name: true,
              address: true,
              contactPhone: true,
              contactEmail: true,
              website: true,
              timezone: true,
            },
          },
        },
      })

      if (!booking) {
        console.error(`Booking ${bookingId} not found for cancellation`)
        return
      }

      const business = booking.business

      if (cancelledBy === 'customer') {
        // Send cancellation confirmation to customer
        const customerContext: EmailContext = {
          bookingId: booking.id,
          businessId: business.id,
          customerName: booking.customerName,
          customerEmail: booking.customerEmail,
          businessName: business.name,
          businessAddress: business.address,
          businessPhone: business.contactPhone,
          businessEmail: business.contactEmail,
          website: business.website,
          peopleCount: booking.peopleCount,
          startTime: booking.startTime,
          endTime: booking.endTime,
          specialRequests: booking.specialRequests,
          cancellationReason: reason,
        }

        await EmailSender.sendEmail(
          'BOOKING_CANCELLATION',
          booking.customerEmail,
          booking.customerName,
          customerContext
        )
      } else {
        // Send cancellation notification to customer (cancelled by business)
        const customerContext: EmailContext = {
          bookingId: booking.id,
          businessId: business.id,
          customerName: booking.customerName,
          customerEmail: booking.customerEmail,
          businessName: business.name,
          businessAddress: business.address,
          businessPhone: business.contactPhone,
          businessEmail: business.contactEmail,
          website: business.website,
          peopleCount: booking.peopleCount,
          startTime: booking.startTime,
          endTime: booking.endTime,
          specialRequests: booking.specialRequests,
          cancellationReason: reason,
        }

        await EmailSender.sendEmail(
          'CUSTOMER_CANCELLATION',
          booking.customerEmail,
          booking.customerName,
          customerContext
        )
      }

      // Send notification to business about cancellation
      const ownerContext: EmailContext = {
        bookingId: booking.id,
        businessId: business.id,
        customerName: booking.customerName,
        customerEmail: booking.customerEmail,
        businessName: business.name,
        peopleCount: booking.peopleCount,
        startTime: booking.startTime,
        endTime: booking.endTime,
        cancellationReason: reason,
      }

      await EmailSender.sendEmail(
        'OWNER_NOTIFICATION',
        business.contactEmail,
        business.name,
        {
          ...ownerContext,
          subject: `Booking Cancelled - ${booking.customerName}`,
        }
      )

      console.log(`Booking cancellation emails sent for booking ${bookingId} (cancelled by: ${cancelledBy})`)
    } catch (error) {
      console.error(`Failed to send booking cancellation emails for booking ${bookingId}:`, error)
    }
  }

  static async sendBookingConfirmationUpdateEmail(bookingId: number, newStatus: 'CONFIRMED' | 'CANCELLED'): Promise<void> {
    try {
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
          business: {
            select: {
              name: true,
              address: true,
              contactPhone: true,
              contactEmail: true,
              website: true,
              timezone: true,
            },
          },
        },
      })

      if (!booking) {
        console.error(`Booking ${bookingId} not found for status update`)
        return
      }

      if (newStatus === 'CONFIRMED') {
        const business = booking.business
        const customerContext: EmailContext = {
          bookingId: booking.id,
          businessId: business.id,
          customerName: booking.customerName,
          customerEmail: booking.customerEmail,
          customerPhone: booking.customerPhone,
          businessName: business.name,
          businessAddress: business.address,
          businessPhone: business.contactPhone,
          businessEmail: business.contactEmail,
          website: business.website,
          timezone: business.timezone,
          peopleCount: booking.peopleCount,
          startTime: booking.startTime,
          endTime: booking.endTime,
          specialRequests: booking.specialRequests,
          status: 'CONFIRMED',
        }

        await EmailSender.sendEmail(
          'CUSTOMER_CONFIRMATION',
          booking.customerEmail,
          booking.customerName,
          customerContext
        )
      }

      console.log(`Booking status update email sent for booking ${bookingId} (new status: ${newStatus})`)
    } catch (error) {
      console.error(`Failed to send booking status update email for booking ${bookingId}:`, error)
    }
  }

  static async sendReviewRequestEmail(bookingId: number): Promise<void> {
    try {
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
          business: {
            select: {
              id: true,
              name: true,
              address: true,
              contactPhone: true,
              contactEmail: true,
              website: true,
              timezone: true,
            },
          },
        },
      })

      if (!booking) {
        console.error(`Booking ${bookingId} not found for review request`)
        return
      }

      const business = booking.business
      const customerContext: EmailContext = {
        bookingId: booking.id,
        businessId: business.id,
        customerName: booking.customerName,
        customerEmail: booking.customerEmail,
        businessName: business.name,
        businessAddress: business.address,
        businessPhone: business.contactPhone,
        businessEmail: business.contactEmail,
        website: business.website,
        timezone: business.timezone,
        peopleCount: booking.peopleCount,
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: 'COMPLETED',
      }

      await EmailSender.sendEmail(
        'REVIEW_REQUEST',
        booking.customerEmail,
        booking.customerName,
        customerContext
      )

      // Mark review request as sent in database
      await prisma.booking.update({
        where: { id: bookingId },
        data: {
          reviewRequestedAt: new Date(),
        },
      })

      console.log(`Review request email sent for booking ${bookingId}`)
    } catch (error) {
      console.error(`Failed to send review request email for booking ${bookingId}:`, error)
    }
  }

  // Process all pending emails in the queue
  static async processPendingEmails(): Promise<void> {
    try {
      await EmailSender.processScheduledEmails()
      console.log('Processed pending emails from queue')
    } catch (error) {
      console.error('Error processing pending emails:', error)
    }
  }

  // Send immediate notifications for booking status changes
  static async sendBookingStatusNotification(bookingId: number, previousStatus: string, newStatus: string): Promise<void> {
    // Only send certain types of status notifications
    const notificationStatuses = ['CONFIRMED', 'CANCELLED']

    if (notificationStatuses.includes(newStatus) && previousStatus !== newStatus) {
      if (newStatus === 'CONFIRMED') {
        await this.sendBookingConfirmationUpdateEmail(bookingId, 'CONFIRMED')
      } else if (newStatus === 'CANCELLED') {
        await this.sendBookingConfirmationUpdateEmail(bookingId, 'CANCELLED')
      }
    }
  }
}

export default BookingEmailService