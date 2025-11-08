import { prisma } from './postgres-db'

// Export: prisma client
export { prisma }

// Database utility functions
export class DatabaseService {
  static async healthCheck() {
    try {
      await prisma.$queryRaw`SELECT 1`
      return { status: 'healthy', message: 'Database connection successful' }
    } catch (error) {
      return { status: 'unhealthy', message: 'Database connection failed', error }
    }
  }

  static async executeWithRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number = 3,
    delay: number = 1000
  ): Promise<T> {
    let lastError: Error

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation()
      } catch (error) {
        lastError = error as Error

        if (attempt === maxRetries) {
          throw lastError
        }

        // Log retry attempt
        console.warn(`Database operation failed, attempt ${attempt}/${maxRetries}:`, error)

        // Wait before retry (with exponential backoff)
        await new Promise(resolve => setTimeout(resolve, delay * attempt))
      }
    }

    // This should never be reached
    throw lastError!
  }

  static async getBusinessWithDetails(businessId: number) {
    return await prisma.business.findUnique({
      where: { id: businessId },
      include: {
        owner: {
          select: {
            id: true,
            email: true,
            name: true,
          }
        },
        _count: {
          select: {
            bookings: true,
          }
        },
      },
    })
  }

  static async checkAvailability(
    businessId: number,
    startTime: Date,
    endTime?: Date,
    peopleCount?: number,
    timeSlot?: string
  ) {
    const business = await prisma.business.findUnique({
      where: { id: businessId },
      select: {
        settingsCapacityJson: true,
        timezone: true,
        settingsHoursJson: true,
      },
    })

    if (!business) {
      throw new Error('Business not found')
    }

    const settingsCapacity = business.settingsCapacityJson as any || {}
    const maxReservations = settingsCapacity.maxReservations || 20
    const maxPeople = settingsCapacity.maxPeople || 50

    // Calculate time slot range
    const slotStart = new Date(startTime)
    const [hours, minutes] = timeSlot ? timeSlot.split(':').map(Number) : [0, 0]
    slotStart.setHours(hours, minutes, 0, 0)
    const slotEnd = endTime || new Date(slotStart.getTime() + 90 * 60000) // 90 minutes later

    // Count existing bookings for this slot
    const existingBookings = await prisma.booking.findMany({
      where: {
        businessId,
        status: {
          in: ['CONFIRMED', 'PENDING'],
        },
        startTime: {
          gte: slotStart,
          lt: slotEnd,
        },
        OR: [
          {
            // Handle bookings that overlap the current slot
            startTime: {
              lt: slotStart,
              gte: new Date(slotStart.getTime() - 90 * 60000), // Started within previous slot
            },
            endTime: {
              gt: slotStart,
              lte: new Date(slotStart.getTime() + 90 * 60000), // Extends into current slot
            },
          },
        ],
      },
    })

    // Calculate current usage
    const reservationCount = existingBookings.length
    const peopleCountUsed = existingBookings.reduce((sum, booking) => sum + booking.peopleCount, 0)

    // Check against limits
    const availableReservations = maxReservations - reservationCount
    const availablePeople = maxPeople - peopleCountUsed

    return {
      isAvailable: availableReservations > 0 && availablePeople >= (peopleCount || 0),
      availableReservations,
      availablePeople,
      currentReservations: reservationCount,
      currentPeople: peopleCountUsed,
      slotStart,
      slotEnd,
    }
  }

  // Optimized batch availability check for multiple time slots
  static async checkBatchAvailability(
    businessId: number,
    timeSlots: { startTime: Date, endTime: Date }[],
    peopleCount?: number
  ) {
    const business = await prisma.business.findUnique({
      where: { id: businessId },
      select: {
        settingsCapacityJson: true,
        timezone: true,
        settingsHoursJson: true,
      },
    })

    if (!business) {
      throw new Error('Business not found')
    }

    const settingsCapacity = business.settingsCapacityJson as any || {}
    const maxReservations = settingsCapacity.maxReservations || 20
    const maxPeople = settingsCapacity.maxPeople || 50

    // Get the earliest and latest times to fetch all relevant bookings in one query
    const earliestTime = new Date(Math.min(...timeSlots.map(slot => slot.startTime.getTime())))
    const latestTime = new Date(Math.max(...timeSlots.map(slot => slot.endTime.getTime())))

    // Fetch all bookings that could overlap with any of the time slots
    const allBookings = await prisma.booking.findMany({
      where: {
        businessId,
        status: {
          in: ['CONFIRMED', 'PENDING'],
        },
        OR: [
          // Bookings that start within any slot
          {
            startTime: {
              gte: earliestTime,
              lt: latestTime,
            },
          },
          // Bookings that overlap with any slot
          ...timeSlots.map(slot => ({
            startTime: {
              lt: slot.startTime,
              gte: new Date(slot.startTime.getTime() - 90 * 60000), // Started within previous slot
            },
            endTime: {
              gt: slot.startTime,
              lte: new Date(slot.startTime.getTime() + 90 * 60000), // Extends into current slot
            },
          }))
        ],
      },
    })

    // Calculate availability for each slot
    return timeSlots.map(slot => {
      // Find bookings that overlap with this specific slot
      const overlappingBookings = allBookings.filter(booking => {
        const bookingStart = new Date(booking.startTime)
        const bookingEnd = new Date(booking.endTime)
        
        // Check if booking overlaps with this slot
        return (
          (bookingStart >= slot.startTime && bookingStart < slot.endTime) ||
          (bookingStart < slot.startTime && bookingEnd > slot.startTime)
        )
      })

      const reservationCount = overlappingBookings.length
      const peopleCountUsed = overlappingBookings.reduce((sum, booking) => sum + booking.peopleCount, 0)

      const availableReservations = maxReservations - reservationCount
      const availablePeople = maxPeople - peopleCountUsed

      return {
        isAvailable: availableReservations > 0 && availablePeople >= (peopleCount || 0),
        availableReservations,
        availablePeople,
        currentReservations: reservationCount,
        currentPeople: peopleCountUsed,
        slotStart: slot.startTime,
        slotEnd: slot.endTime,
      }
    })
  }

  static async createBooking(bookingData: {
    businessId: number
    startTime: Date
    peopleCount: number
    customerName: string
    customerEmail: string
    customerPhone?: string
    notes?: string
    clientDataJson?: any
  }) {
    // Check availability first
    const availability = await this.checkAvailability(
      bookingData.businessId,
      bookingData.startTime,
      undefined,
      bookingData.peopleCount
    )

    if (!availability.isAvailable) {
      throw new Error('Time slot not available or insufficient capacity')
    }

    // Create booking in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create the booking
      const booking = await tx.booking.create({
        data: {
          businessId: bookingData.businessId,
          startTime: bookingData.startTime,
          endTime: new Date(new Date(bookingData.startTime).getTime() + 90 * 60000),
          peopleCount: bookingData.peopleCount,
          customerName: bookingData.customerName,
          customerEmail: bookingData.customerEmail,
          customerPhone: bookingData.customerPhone,
          notes: bookingData.notes,
          clientDataJson: bookingData.clientDataJson || {},
          status: 'PENDING',
        },
      })

      // Create email logs for notifications
      await tx.emailLog.createMany({
        data: [
          {
            bookingId: booking.id,
            emailType: 'BOOKING_CONFIRMATION',
            recipientEmail: bookingData.customerEmail,
            recipientName: bookingData.customerName,
            subject: 'Reservation Request Received',
            bodyHtml: this.generateConfirmationEmailHtml(bookingData),
            bodyText: this.generateConfirmationEmailText(bookingData),
            status: 'PENDING',
          },
          {
            bookingId: booking.id,
            emailType: 'OWNER_NOTIFICATION',
            recipientEmail: (await tx.business.findUnique({
              where: { id: bookingData.businessId },
              select: { contactEmail: true },
            }))?.contactEmail || '',
            recipientName: 'Business Owner',
            subject: 'New Reservation Request',
            bodyHtml: this.generateOwnerNotificationHtml(bookingData),
            bodyText: this.generateOwnerNotificationText(bookingData),
            status: 'PENDING',
          },
        ],
      })

      return booking
    })

    return result
  }

  private static generateConfirmationEmailHtml(bookingData: any): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
          <h1 style="color: #3b82f6; margin-bottom: 20px;">Reservation Request Received</h1>
          <p>Thank you ${bookingData.customerName} for your reservation request!</p>

          <div style="background-color: #ffffff; padding: 15px; border-radius: 6px; margin: 20px 0;">
            <h3 style="color: #333; margin-bottom: 10px;">Reservation Details:</h3>
            <p><strong>Date:</strong> ${new Date(bookingData.startTime).toLocaleDateString()}</p>
            <p><strong>Time:</strong> ${new Date(bookingData.startTime).toLocaleTimeString()}</p>
            <p><strong>Party Size:</strong> ${bookingData.peopleCount} people</p>
            <p><strong>Status:</strong> <span style="color: #f59e0b;">Pending Confirmation</span></p>
          </div>

          <p style="color: #666; margin-top: 20px;">
            We will review your request and send you a confirmation shortly.
            You will receive a separate email once your reservation is confirmed.
          </p>
        </div>
      </div>
    `
  }

  private static generateConfirmationEmailText(bookingData: any): string {
    return `
Reservation Request Received

Thank you ${bookingData.customerName} for your reservation request!

Reservation Details:
Date: ${new Date(bookingData.startTime).toLocaleDateString()}
Time: ${new Date(bookingData.startTime).toLocaleTimeString()}
Party Size: ${bookingData.peopleCount} people
Status: Pending Confirmation

We will review your request and send you a confirmation shortly.
You will receive a separate email once your reservation is confirmed.
    `
  }

  private static generateOwnerNotificationHtml(bookingData: any): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
          <h1 style="color: #3b82f6; margin-bottom: 20px;">New Reservation Request</h1>
          <p>You have received a new reservation request!</p>

          <div style="background-color: #ffffff; padding: 15px; border-radius: 6px; margin: 20px 0;">
            <h3 style="color: #333; margin-bottom: 10px;">Reservation Details:</h3>
            <p><strong>Customer:</strong> ${bookingData.customerName}</p>
            <p><strong>Email:</strong> ${bookingData.customerEmail}</p>
            <p><strong>Phone:</strong> ${bookingData.customerPhone || 'Not provided'}</p>
            <p><strong>Date:</strong> ${new Date(bookingData.startTime).toLocaleDateString()}</p>
            <p><strong>Time:</strong> ${new Date(bookingData.startTime).toLocaleTimeString()}</p>
            <p><strong>Party Size:</strong> ${bookingData.peopleCount} people</p>
          </div>

          <p style="color: #666; margin-top: 20px;">
            Please log in to your admin dashboard to review and confirm this reservation.
          </p>
        </div>
      </div>
    `
  }

  private static generateOwnerNotificationText(bookingData: any): string {
    return `
New Reservation Request

You have received a new reservation request!

Reservation Details:
Customer: ${bookingData.customerName}
Email: ${bookingData.customerEmail}
Phone: ${bookingData.customerPhone || 'Not provided'}
Date: ${new Date(bookingData.startTime).toLocaleDateString()}
Time: ${new Date(bookingData.startTime).toLocaleTimeString()}
Party Size: ${bookingData.peopleCount} people

Please log in to your admin dashboard to review and confirm this reservation.
    `
  }

  // Additional methods for booking management

  static async getBusinessById(businessId: number) {
    return await prisma.business.findUnique({
      where: { id: businessId },
      select: {
        id: true,
        name: true,
        description: true,
        address: true,
        contactPhone: true,
        contactEmail: true,
        website: true,
        timezone: true,
        businessType: true,
        settingsCapacityJson: true,
        settingsHoursJson: true,
        settingsBookingJson: true,
        settingsRemindersJson: true,
        settingsUiJson: true,
        ownerId: true,
      },
    })
  }

  static async getBusinessWithFullDetails(businessId: number) {
    return await prisma.business.findUnique({
      where: { id: businessId },
      include: {
        owner: true,
        bookings: true,
      },
    })
  }

  static async getBookings(options: {
    where?: any
    include?: any
    orderBy?: any
    skip?: number
    take?: number
  }) {
    return await prisma.booking.findMany({
      where: options.where,
      include: options.include,
      orderBy: options.orderBy,
      skip: options.skip,
      take: options.take,
    })
  }

  static async countBookings(where?: any) {
    return await prisma.booking.count({ where })
  }

  static async findCustomerByEmail(email: string) {
    return await prisma.user.findFirst({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
      },
    })
  }

  static async createCustomer(customerData: {
    name: string
    email: string
    phone?: string
  }) {
    return await prisma.user.create({
      data: {
        ...customerData,
        role: 'CUSTOMER' as any,
        emailVerified: true,
      },
    })
  }

  static async updateBooking(bookingId: number, updates: {
    status?: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW'
    notes?: string
    cancellationReason?: string
    cancelledAt?: Date
    completedAt?: Date
    reminderSent?: boolean
  }) {
    try {
      const updatedBooking = await prisma.booking.update({
        where: { id: bookingId },
        data: updates,
      })

      return updatedBooking
    } catch (error) {
      console.error('Error updating booking:', error)
      throw new Error('Failed to update booking')
    }
  }

  static async createEmailLog(emailData: {
    bookingId: number
    emailType: string
    recipientEmail: string
    recipientName?: string
    subject: string
    bodyHtml: string
    bodyText?: string
    status?: string
  }) {
    try {
      const emailLog = await prisma.emailLog.create({
        data: {
          bookingId: emailData.bookingId,
          emailType: emailData.emailType as any,
          recipientEmail: emailData.recipientEmail,
          recipientName: emailData.recipientName || '',
          subject: emailData.subject,
          bodyHtml: emailData.bodyHtml,
          bodyText: emailData.bodyText || '',
          status: (emailData.status as any) || 'PENDING',
        },
      })

      return emailLog
    } catch (error) {
      console.error('Error creating email log:', error)
      throw new Error('Failed to create email log')
    }
  }

  static async deleteBooking(bookingId: number) {
    try {
      await prisma.booking.delete({
        where: { id: bookingId },
      })

      return { success: true }
    } catch (error) {
      console.error('Error deleting booking:', error)
      throw new Error('Failed to delete booking')
    }
  }
}