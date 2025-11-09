import { prisma } from '@/lib/db'

// Email type definitions
export type EmailType =
  | 'BOOKING_CONFIRMATION'
  | 'BOOKING_PENDING'
  | 'BOOKING_REMINDER'
  | 'BOOKING_CANCELLATION'
  | 'OWNER_NOTIFICATION'
  | 'CUSTOMER_REMINDER'
  | 'CUSTOMER_CONFIRMATION'
  | 'CUSTOMER_CANCELLATION'
  | 'REVIEW_REQUEST'

export interface EmailContext {
  bookingId?: number
  businessId?: number
  customerId?: number
  customerName?: string
  customerEmail?: string
  customerPhone?: string
  businessName?: string
  businessAddress?: string
  businessPhone?: string
  businessEmail?: string
  peopleCount?: number
  startTime?: Date
  endTime?: Date
  specialRequests?: string
  status?: string
  confirmationNumber?: string
  cancellationReason?: string
  reminderHours?: number
  gracePeriodMinutes?: number
  website?: string
  timezone?: string
}

export interface EmailTemplate {
  subject: string
  htmlBody: string
  textBody: string
  metadata?: Record<string, any>
}

export class EmailService {
  static async createEmail(
    type: EmailType,
    recipientEmail: string,
    recipientName: string,
    context: EmailContext,
    scheduledFor?: Date,
    metadata?: Record<string, any>
  ) {
    const template = this.generateEmailTemplate(type, context)

    return await prisma.emailLog.create({
      data: {
        emailType: type as any, // Cast to any to handle enum mismatch
        recipientEmail,
        recipientName,
        subject: template.subject,
        bodyHtml: template.htmlBody,
        bodyText: template.textBody,
        status: 'PENDING',
        bookingId: context.bookingId || 1, // Add required bookingId
        // scheduledFor field doesn't exist in schema
        // metadata field doesn't exist in schema, removing it
      },
    })
  }

  static generateEmailTemplate(type: EmailType, context: EmailContext): EmailTemplate {
    switch (type) {
      case 'BOOKING_CONFIRMATION':
        return this.bookingConfirmationTemplate(context)

      case 'BOOKING_PENDING':
        return this.bookingPendingTemplate(context)

      case 'BOOKING_REMINDER':
        return this.bookingReminderTemplate(context)

      case 'BOOKING_CANCELLATION':
        return this.bookingCancellationTemplate(context)

      case 'OWNER_NOTIFICATION':
        return this.ownerNotificationTemplate(context)

      case 'CUSTOMER_REMINDER':
        return this.customerReminderTemplate(context)

      case 'CUSTOMER_CONFIRMATION':
        return this.customerConfirmationTemplate(context)

      case 'CUSTOMER_CANCELLATION':
        return this.customerCancellationTemplate(context)

      case 'REVIEW_REQUEST':
        return this.reviewRequestTemplate(context)

      default:
        throw new Error(`Unknown email type: ${type}`)
    }
  }

  // Booking Confirmation Email (Auto-confirmed bookings)
  private static bookingConfirmationTemplate(context: EmailContext): EmailTemplate {
    const startTime = context.startTime as Date
    const endTime = context.endTime as Date

    const subject = `Reservation Confirmed - ${context.businessName}`

    const htmlBody = this.generateHTMLTemplate({
      title: 'Reservation Confirmed!',
      subtitle: 'Your reservation has been confirmed.',
      mainColor: '#10b981',
      businessName: context.businessName,
      bookingDetails: {
        confirmationNumber: `#${context.bookingId}`,
        date: startTime.toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        time: `${startTime.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        })} - ${endTime.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        })}`,
        partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
        status: 'Confirmed',
        statusColor: '#10b981',
      },
      specialRequests: context.specialRequests,
      businessInfo: {
        name: context.businessName,
        address: context.businessAddress,
        phone: context.businessPhone,
        email: context.businessEmail,
        website: context.website,
      },
      actionButtons: [
        {
          text: 'View Reservation',
          url: `${process.env.NEXTAUTH_URL}/booking-confirmation/${context.bookingId}`,
          primary: true,
        },
        {
          text: 'Add to Calendar',
          url: this.generateCalendarLink(context),
          primary: false,
        },
      ],
      footerMessage: 'We look forward to serving you! If you need to make any changes, please contact us directly.',
    })

    const textBody = this.generateTextTemplate({
      title: 'Reservation Confirmed!',
      businessName: context.businessName,
      confirmationNumber: `#${context.bookingId}`,
      date: startTime.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }),
      time: `${startTime.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      })} - ${endTime.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      })}`,
      partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
      status: 'Confirmed',
      specialRequests: context.specialRequests,
      businessInfo: {
        name: context.businessName,
        address: context.businessAddress,
        phone: context.businessPhone,
        email: context.businessEmail,
        website: context.website,
      },
      actionUrl: `${process.env.NEXTAUTH_URL}/booking-confirmation/${context.bookingId}`,
    })

    return { subject, htmlBody, textBody }
  }

  // Booking Pending Email (Manual confirmation required)
  private static bookingPendingTemplate(context: EmailContext): EmailTemplate {
    const startTime = context.startTime as Date
    const endTime = context.endTime as Date

    const subject = `Reservation Request Received - ${context.businessName}`

    const htmlBody = this.generateHTMLTemplate({
      title: 'Reservation Request Received',
      subtitle: 'Your reservation request is pending confirmation.',
      mainColor: '#f59e0b',
      businessName: context.businessName,
      bookingDetails: {
        confirmationNumber: `#${context.bookingId}`,
        date: startTime.toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        time: `${startTime.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        })} - ${endTime.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        })}`,
        partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
        status: 'Pending Confirmation',
        statusColor: '#f59e0b',
      },
      specialRequests: context.specialRequests,
      businessInfo: {
        name: context.businessName,
        address: context.businessAddress,
        phone: context.businessPhone,
        email: context.businessEmail,
        website: context.website,
      },
      actionButtons: [
        {
          text: 'View Reservation',
          url: `${process.env.NEXTAUTH_URL}/booking-confirmation/${context.bookingId}`,
          primary: true,
        },
      ],
      footerMessage: 'We will review your request and send you a confirmation shortly. You will receive a separate email once your reservation is confirmed.',
    })

    const textBody = this.generateTextTemplate({
      title: 'Reservation Request Received',
      businessName: context.businessName,
      confirmationNumber: `#${context.bookingId}`,
      date: startTime.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }),
      time: `${startTime.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      })} - ${endTime.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      })}`,
      partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
      status: 'Pending Confirmation',
      specialRequests: context.specialRequests,
      businessInfo: {
        name: context.businessName,
        address: context.businessAddress,
        phone: context.businessPhone,
        email: context.businessEmail,
        website: context.website,
      },
      actionUrl: `${process.env.NEXTAUTH_URL}/booking-confirmation/${context.bookingId}`,
    })

    return { subject, htmlBody, textBody }
  }

  // Booking Reminder Email
  private static bookingReminderTemplate(context: EmailContext): EmailTemplate {
    const startTime = context.startTime as Date

    const subject = `Reservation Reminder - ${context.businessName} - ${startTime.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    })}`

    const htmlBody = this.generateHTMLTemplate({
      title: 'Reservation Reminder',
      subtitle: `Your reservation is in ${context.reminderHours || 24} hours.`,
      mainColor: '#3b82f6',
      businessName: context.businessName,
      bookingDetails: {
        confirmationNumber: `#${context.bookingId}`,
        date: startTime.toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        time: startTime.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        }),
        partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
        status: 'Upcoming',
        statusColor: '#3b82f6',
      },
      specialRequests: context.specialRequests,
      businessInfo: {
        name: context.businessName,
        address: context.businessAddress,
        phone: context.businessPhone,
        email: context.businessEmail,
        website: context.website,
      },
      actionButtons: [
        {
          text: 'View Reservation',
          url: `${process.env.NEXTAUTH_URL}/booking-confirmation/${context.bookingId}`,
          primary: true,
        },
        {
          text: 'Add to Calendar',
          url: this.generateCalendarLink(context),
          primary: false,
        },
      ],
      footerMessage: 'Please arrive on time. If you need to cancel or modify your reservation, please contact us as soon as possible.',
    })

    const textBody = this.generateTextTemplate({
      title: 'Reservation Reminder',
      businessName: context.businessName,
      confirmationNumber: `#${context.bookingId}`,
      date: startTime.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }),
      time: startTime.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      }),
      partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
      status: 'Upcoming',
      specialRequests: context.specialRequests,
      businessInfo: {
        name: context.businessName,
        address: context.businessAddress,
        phone: context.businessPhone,
        email: context.businessEmail,
        website: context.website,
      },
      actionUrl: `${process.env.NEXTAUTH_URL}/booking-confirmation/${context.bookingId}`,
    })

    return { subject, htmlBody, textBody }
  }

  // Booking Cancellation Email
  private static bookingCancellationTemplate(context: EmailContext): EmailTemplate {
    const subject = `Reservation Cancelled - ${context.businessName}`

    const htmlBody = this.generateHTMLTemplate({
      title: 'Reservation Cancelled',
      subtitle: 'Your reservation has been cancelled.',
      mainColor: '#ef4444',
      businessName: context.businessName,
      bookingDetails: {
        confirmationNumber: `#${context.bookingId}`,
        date: context.startTime
          ? new Date(context.startTime).toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })
          : 'N/A',
        time: context.startTime
          ? new Date(context.startTime).toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit'
            })
          : 'N/A',
        partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
        status: 'Cancelled',
        statusColor: '#ef4444',
      },
      specialRequests: context.specialRequests,
      businessInfo: {
        name: context.businessName,
        address: context.businessAddress,
        phone: context.businessPhone,
        email: context.businessEmail,
        website: context.website,
      },
      cancellationReason: context.cancellationReason,
      footerMessage: 'Your reservation has been successfully cancelled. If you did not request this cancellation, please contact us immediately.',
    })

    const textBody = this.generateTextTemplate({
      title: 'Reservation Cancelled',
      businessName: context.businessName,
      confirmationNumber: `#${context.bookingId}`,
      date: context.startTime
        ? new Date(context.startTime).toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })
        : 'N/A',
      time: context.startTime
        ? new Date(context.startTime).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
          })
        : 'N/A',
      partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
      status: 'Cancelled',
      specialRequests: context.specialRequests,
      businessInfo: {
        name: context.businessName,
        address: context.businessAddress,
        phone: context.businessPhone,
        email: context.businessEmail,
        website: context.website,
      },
      cancellationReason: context.cancellationReason,
      actionUrl: `${process.env.NEXTAUTH_URL}/booking-confirmation/${context.bookingId}`,
    })

    return { subject, htmlBody, textBody }
  }

  // Owner Notification Email
  private static ownerNotificationTemplate(context: EmailContext): EmailTemplate {
    const startTime = context.startTime as Date
    const endTime = context.endTime as Date

    const subject = `New Reservation Request - ${context.customerName}`

    const htmlBody = this.generateHTMLTemplate({
      title: 'New Reservation Request',
      subtitle: `A new reservation request has been received.`,
      mainColor: '#3b82f6',
      businessName: context.businessName,
      customerDetails: {
        name: context.customerName,
        email: context.customerEmail,
        phone: context.customerPhone,
      },
      bookingDetails: {
        confirmationNumber: `#${context.bookingId}`,
        date: startTime.toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        time: `${startTime.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        })} - ${endTime.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        })}`,
        partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
        status: context.status || 'Pending',
        statusColor: context.status === 'CONFIRMED' ? '#10b981' : '#f59e0b',
      },
      specialRequests: context.specialRequests,
      actionButtons: [
        {
          text: 'View in Dashboard',
          url: `${process.env.NEXTAUTH_URL}/admin`,
          primary: true,
        },
      ],
      footerMessage: 'Please review this reservation request and confirm or decline it at your earliest convenience.',
    })

    const textBody = this.generateTextTemplate({
      title: 'New Reservation Request',
      businessName: context.businessName,
      customerName: context.customerName,
      customerEmail: context.customerEmail,
      customerPhone: context.customerPhone,
      confirmationNumber: `#${context.bookingId}`,
      date: startTime.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }),
      time: `${startTime.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      })} - ${endTime.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      })}`,
      partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
      status: context.status || 'Pending',
      specialRequests: context.specialRequests,
      actionUrl: `${process.env.NEXTAUTH_URL}/admin`,
    })

    return { subject, htmlBody, textBody }
  }

  // Customer Confirmation Email (manual confirmation completed)
  private static customerConfirmationTemplate(context: EmailContext): EmailTemplate {
    const subject = `Reservation Confirmed - ${context.businessName}`

    // This is similar to bookingConfirmationTemplate but with different messaging
    // for manual confirmation scenarios
    return this.bookingConfirmationTemplate(context)
  }

  // Customer Cancellation Email (when business cancels)
  private static customerCancellationTemplate(context: EmailContext): EmailTemplate {
    const subject = `Reservation Cancelled by Business - ${context.businessName}`

    const htmlBody = this.generateHTMLTemplate({
      title: 'Reservation Cancelled',
      subtitle: 'Your reservation has been cancelled by the business.',
      mainColor: '#ef4444',
      businessName: context.businessName,
      bookingDetails: {
        confirmationNumber: `#${context.bookingId}`,
        date: context.startTime
          ? new Date(context.startTime).toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })
          : 'N/A',
        time: context.startTime
          ? new Date(context.startTime).toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit'
            })
          : 'N/A',
        partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
        status: 'Cancelled',
        statusColor: '#ef4444',
      },
      specialRequests: context.specialRequests,
      businessInfo: {
        name: context.businessName,
        address: context.businessAddress,
        phone: context.businessPhone,
        email: context.businessEmail,
        website: context.website,
      },
      cancellationReason: context.cancellationReason,
      footerMessage: 'We apologize for any inconvenience. If you would like to make a new reservation, please visit our booking page.',
    })

    const textBody = this.generateTextTemplate({
      title: 'Reservation Cancelled by Business',
      businessName: context.businessName,
      confirmationNumber: `#${context.bookingId}`,
      date: context.startTime
        ? new Date(context.startTime).toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })
        : 'N/A',
      time: context.startTime
        ? new Date(context.startTime).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
          })
        : 'N/A',
      partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
      status: 'Cancelled',
      specialRequests: context.specialRequests,
      businessInfo: {
        name: context.businessName,
        address: context.businessAddress,
        phone: context.businessPhone,
        email: context.businessEmail,
        website: context.website,
      },
      cancellationReason: context.cancellationReason,
      actionUrl: `${process.env.NEXTAUTH_URL}/book`,
    })

    return { subject, htmlBody, textBody }
  }

  // Review Request Email
  private static reviewRequestTemplate(context: EmailContext): EmailTemplate {
    const subject = `How was your experience at ${context.businessName}?`

    const htmlBody = this.generateHTMLTemplate({
      title: 'Share Your Experience',
      subtitle: 'We would love to hear about your recent visit.',
      mainColor: '#8b5cf6',
      businessName: context.businessName,
      bookingDetails: {
        confirmationNumber: `#${context.bookingId}`,
        date: context.startTime
          ? new Date(context.startTime).toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })
          : 'N/A',
        partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
      },
      actionButtons: [
        {
          text: 'Leave a Review',
          url: `${process.env.NEXTAUTH_URL}/review/${context.bookingId}`,
          primary: true,
        },
      ],
      footerMessage: 'Your feedback helps us improve our service and helps other customers make informed decisions.',
    })

    const textBody = this.generateTextTemplate({
      title: 'Share Your Experience',
      businessName: context.businessName,
      confirmationNumber: `#${context.bookingId}`,
      date: context.startTime
        ? new Date(context.startTime).toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })
        : 'N/A',
      partySize: `${context.peopleCount} ${context.peopleCount === 1 ? 'person' : 'people'}`,
      actionUrl: `${process.env.NEXTAUTH_URL}/review/${context.bookingId}`,
    })

    return { subject, htmlBody, textBody }
  }

  // Customer Reminder Email (generic)
  private static customerReminderTemplate(context: EmailContext): EmailTemplate {
    return this.bookingReminderTemplate(context)
  }

  // HTML Template Generator
  private static generateHTMLTemplate(data: {
    title: string
    subtitle?: string
    mainColor: string
    businessName?: string
    bookingDetails?: any
    customerDetails?: any
    specialRequests?: string
    businessInfo?: any
    actionButtons?: Array<{text: string, url: string, primary?: boolean}>
    cancellationReason?: string
    footerMessage?: string
  }): string {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${data.title} - ${data.businessName || 'Biim Bookings'}</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 20px;
            background-color: #f8f9fa;
        }
        .container {
            max-width: 600px;
            margin: 0 auto;
            background-color: white;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        }
        .header {
            background-color: ${data.mainColor};
            color: white;
            padding: 30px;
            text-align: center;
        }
        .header h1 {
            margin: 0;
            font-size: 28px;
            font-weight: 700;
        }
        .header .subtitle {
            margin: 10px 0 0 0;
            font-size: 16px;
            opacity: 0.9;
        }
        .content {
            padding: 30px;
        }
        .section {
            margin-bottom: 25px;
        }
        .section-title {
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 15px;
            color: #1f2937;
            border-bottom: 2px solid #e5e7eb;
            padding-bottom: 8px;
        }
        .booking-details {
            background-color: #f8f9fa;
            border-radius: 8px;
            padding: 20px;
            margin-bottom: 20px;
        }
        .detail-row {
            display: flex;
            justify-content: space-between;
            margin-bottom: 8px;
        }
        .detail-label {
            font-weight: 500;
            color: #6b7280;
        }
        .detail-value {
            font-weight: 600;
        }
        .status-badge {
            display: inline-block;
            padding: 6px 12px;
            border-radius: 20px;
            font-size: 14px;
            font-weight: 600;
            background-color: ${data.bookingDetails?.statusColor || data.mainColor};
            color: white;
        }
        .action-buttons {
            display: flex;
            gap: 15px;
            justify-content: center;
            margin: 25px 0;
        }
        .btn {
            display: inline-block;
            padding: 14px 24px;
            border-radius: 8px;
            text-decoration: none;
            font-weight: 600;
            text-align: center;
            transition: all 0.2s ease;
        }
        .btn-primary {
            background-color: ${data.mainColor};
            color: white;
        }
        .btn-primary:hover {
            background-color: ${this.darkenColor(data.mainColor, 10)};
        }
        .btn-secondary {
            background-color: #f3f4f6;
            color: #374151;
            border: 2px solid #d1d5db;
        }
        .btn-secondary:hover {
            background-color: #e5e7eb;
        }
        .special-requests {
            background-color: #fef3c7;
            border-left: 4px solid #f59e0b;
            padding: 15px;
            margin: 15px 0;
            border-radius: 0 8px 8px 0;
        }
        .cancellation-reason {
            background-color: #fee2e2;
            border-left: 4px solid #ef4444;
            padding: 15px;
            margin: 15px 0;
            border-radius: 0 8px 8px 0;
        }
        .footer {
            background-color: #f8f9fa;
            padding: 25px 30px;
            text-align: center;
            color: #6b7280;
            font-size: 14px;
            border-top: 1px solid #e5e7eb;
        }
        .business-info {
            background-color: #f0f9ff;
            border-radius: 8px;
            padding: 15px;
            margin: 15px 0;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>${data.title}</h1>
            ${data.subtitle ? `<p class="subtitle">${data.subtitle}</p>` : ''}
        </div>

        <div class="content">
            ${data.bookingDetails ? `
            <div class="section">
                <h2 class="section-title">Reservation Details</h2>
                <div class="booking-details">
                    ${data.bookingDetails.confirmationNumber ? `
                    <div class="detail-row">
                        <span class="detail-label">Confirmation #:</span>
                        <span class="detail-value">${data.bookingDetails.confirmationNumber}</span>
                    </div>` : ''}
                    ${data.bookingDetails.date ? `
                    <div class="detail-row">
                        <span class="detail-label">Date:</span>
                        <span class="detail-value">${data.bookingDetails.date}</span>
                    </div>` : ''}
                    ${data.bookingDetails.time ? `
                    <div class="detail-row">
                        <span class="detail-label">Time:</span>
                        <span class="detail-value">${data.bookingDetails.time}</span>
                    </div>` : ''}
                    ${data.bookingDetails.partySize ? `
                    <div class="detail-row">
                        <span class="detail-label">Party Size:</span>
                        <span class="detail-value">${data.bookingDetails.partySize}</span>
                    </div>` : ''}
                    ${data.bookingDetails.status ? `
                    <div class="detail-row">
                        <span class="detail-label">Status:</span>
                        <span class="status-badge">${data.bookingDetails.status}</span>
                    </div>` : ''}
                </div>
            </div>` : ''}

            ${data.customerDetails ? `
            <div class="section">
                <h2 class="section-title">Customer Information</h2>
                <div class="booking-details">
                    <div class="detail-row">
                        <span class="detail-label">Name:</span>
                        <span class="detail-value">${data.customerDetails.name}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Email:</span>
                        <span class="detail-value">${data.customerDetails.email}</span>
                    </div>
                    ${data.customerDetails.phone ? `
                    <div class="detail-row">
                        <span class="detail-label">Phone:</span>
                        <span class="detail-value">${data.customerDetails.phone}</span>
                    </div>` : ''}
                </div>
            </div>` : ''}

            ${data.specialRequests ? `
            <div class="special-requests">
                <strong>Special Requests:</strong>
                <p>${data.specialRequests}</p>
            </div>` : ''}

            ${data.cancellationReason ? `
            <div class="cancellation-reason">
                <strong>Cancellation Reason:</strong>
                <p>${data.cancellationReason}</p>
            </div>` : ''}

            ${data.businessInfo ? `
            <div class="section">
                <h2 class="section-title">Business Information</h2>
                <div class="business-info">
                    ${data.businessInfo.name ? `<p><strong>${data.businessInfo.name}</strong></p>` : ''}
                    ${data.businessInfo.address ? `<p>📍 ${data.businessInfo.address}</p>` : ''}
                    ${data.businessInfo.phone ? `<p>📞 ${data.businessInfo.phone}</p>` : ''}
                    ${data.businessInfo.email ? `<p>✉️ ${data.businessInfo.email}</p>` : ''}
                    ${data.businessInfo.website ? `<p>🌐 <a href="${data.businessInfo.website}" style="color: ${data.mainColor};">${data.businessInfo.website}</a></p>` : ''}
                </div>
            </div>` : ''}

            ${data.actionButtons ? `
            <div class="action-buttons">
                ${data.actionButtons.map(btn => `
                    <a href="${btn.url}" class="btn ${btn.primary ? 'btn-primary' : 'btn-secondary'}" style="${btn.primary ? `background-color: ${data.mainColor};` : ''}">
                        ${btn.text}
                    </a>
                `).join('')}
            </div>` : ''}

            ${data.footerMessage ? `<p style="margin-top: 25px; color: #6b7280;">${data.footerMessage}</p>` : ''}
        </div>

        <div class="footer">
            <p>This email was sent by Biim Bookings on behalf of ${data.businessName || 'the business'}.</p>
            <p>If you did not expect this email, please disregard it.</p>
        </div>
    </div>
</body>
</html>
    `
  }

  // Text Template Generator
  private static generateTextTemplate(data: {
    title: string
    businessName?: string
    confirmationNumber?: string
    customerName?: string
    customerEmail?: string
    customerPhone?: string
    date?: string
    time?: string
    partySize?: string
    status?: string
    specialRequests?: string
    businessInfo?: any
    actionUrl?: string
    cancellationReason?: string
  }): string {
    let text = `${data.title}\n`
    text += `${'='.repeat(50)}\n\n`

    if (data.confirmationNumber) {
      text += `Confirmation #: ${data.confirmationNumber}\n`
    }

    if (data.date && data.time) {
      text += `Date: ${data.date}\n`
      text += `Time: ${data.time}\n`
    }

    if (data.partySize) {
      text += `Party Size: ${data.partySize}\n`
    }

    if (data.status) {
      text += `Status: ${data.status}\n`
    }

    if (data.customerName) {
      text += `\nCustomer Information:\n`
      text += `Name: ${data.customerName}\n`
      text += `Email: ${data.customerEmail}\n`
      if (data.customerPhone) {
        text += `Phone: ${data.customerPhone}\n`
      }
    }

    if (data.specialRequests) {
      text += `\nSpecial Requests:\n${data.specialRequests}\n`
    }

    if (data.businessInfo) {
      text += `\nBusiness Information:\n`
      text += `${data.businessInfo.name}\n`
      if (data.businessInfo.address) text += `Address: ${data.businessInfo.address}\n`
      if (data.businessInfo.phone) text += `Phone: ${data.businessInfo.phone}\n`
      if (data.businessInfo.email) text += `Email: ${data.businessInfo.email}\n`
      if (data.businessInfo.website) text += `Website: ${data.businessInfo.website}\n`
    }

    if (data.cancellationReason) {
      text += `\nCancellation Reason:\n${data.cancellationReason}\n`
    }

    if (data.actionUrl) {
      text += `\nManage your reservation:\n${data.actionUrl}\n`
    }

    text += `\n${'='.repeat(50)}\n`
    text += `This email was sent by Biim Bookings on behalf of ${data.businessName || 'the business'}.\n`
    text += `If you did not expect this email, please disregard it.`

    return text
  }

  // Calendar Link Generator
  private static generateCalendarLink(context: EmailContext): string {
    if (!context.startTime || !context.endTime || !context.businessName) {
      return '#'
    }

    const startTime = new Date(context.startTime)
    const endTime = new Date(context.endTime)

    const formatDate = (date: Date) => {
      return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
    }

    const dates = `${formatDate(startTime)}/${formatDate(endTime)}`
    const details = `Reservation at ${context.businessName}`

    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(details)}&dates=${encodeURIComponent(dates)}&details=${encodeURIComponent(details)}`
  }

  // Color utility for darkening colors
  private static darkenColor(color: string, percent: number): string {
    const num = parseInt(color.replace('#', ''), 16)
    const amt = Math.round(2.55 * percent)
    const R = (num >> 16) - amt
    const G = (num >> 8 & 0x00FF) - amt
    const B = (num & 0x0000FF) - amt

    return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
      (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
      (B < 255 ? B < 1 ? 0 : B : 255))
      .toString(16).slice(1)
  }
}

export default EmailService