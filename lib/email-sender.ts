import { EmailService, EmailContext } from './email-service'
import { prisma } from './db'

export interface EmailProvider {
  name: string
  sendEmail: (to: string, subject: string, html: string, text: string) => Promise<boolean>
  testConnection: () => Promise<boolean>
}

// Mock Email Provider for development
export class MockEmailProvider implements EmailProvider {
  name = 'Mock Email Provider'

  async sendEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
    // In development, just log the email
    console.log('=== EMAIL SENT ===')
    console.log(`To: ${to}`)
    console.log(`Subject: ${subject}`)
    console.log(`HTML: ${html}`)
    console.log(`Text: ${text}`)
    console.log('==================')

    // Simulate sending delay
    await new Promise(resolve => setTimeout(resolve, 100))

    return true
  }

  async testConnection(): Promise<boolean> {
    return true
  }
}

// Vercel Email Provider (production-ready)
export class VercelEmailProvider implements EmailProvider {
  name = 'Vercel Email'

  async sendEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.FROM_EMAIL || 'noreply@biimbookings.com',
          to: [to],
          subject,
          html,
          text,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        console.error('Email sending failed:', errorData)
        return false
      }

      return true
    } catch (error) {
      console.error('Email sending error:', error)
      return false
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await fetch('https://api.resend.com/domains', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        },
      })

      return response.ok
    } catch (error) {
      console.error('Connection test failed:', error)
      return false
    }
  }
}

// SendGrid Email Provider
export class SendGridEmailProvider implements EmailProvider {
  name = 'SendGrid'

  async sendEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
    try {
      const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.SENDGRID_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{
            to: [{ email: to }],
          }],
          from: {
            email: process.env.FROM_EMAIL || 'noreply@biimbookings.com',
            name: 'Biim Bookings',
          },
          subject,
          content: [
            { type: 'text/plain', value: text },
            { type: 'text/html', value: html },
          ],
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        console.error('SendGrid sending failed:', errorData)
        return false
      }

      return true
    } catch (error) {
      console.error('SendGrid sending error:', error)
      return false
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await fetch('https://api.sendgrid.com/v3/user/profile', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${process.env.SENDGRID_API_KEY}`,
        },
      })

      return response.ok
    } catch (error) {
      console.error('SendGrid connection test failed:', error)
      return false
    }
  }
}

// Nodemailer with SMTP
export class SMTPEmailProvider implements EmailProvider {
  name = 'SMTP Email'

  async sendEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
    // This would require a backend implementation since Nodemailer is Node.js specific
    // For now, we'll use a fetch-based approach that would work with most email services
    try {
      // Generic email sending API endpoint
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to,
          subject,
          html,
          text,
        }),
      })

      return response.ok
    } catch (error) {
      console.error('SMTP sending error:', error)
      return false
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await fetch('/api/test-email', {
        method: 'POST',
      })

      return response.ok
    } catch (error) {
      console.error('SMTP connection test failed:', error)
      return false
    }
  }
}

export class EmailSender {
  private static provider: EmailProvider

  static {
    // Initialize the email provider based on environment variables
    if (process.env.NODE_ENV === 'development') {
      this.provider = new MockEmailProvider()
    } else if (process.env.RESEND_API_KEY) {
      this.provider = new VercelEmailProvider()
    } else if (process.env.SENDGRID_API_KEY) {
      this.provider = new SendGridEmailProvider()
    } else if (process.env.SMTP_HOST) {
      this.provider = new SMTPEmailProvider()
    } else {
      // Default to mock provider for safety
      this.provider = new MockEmailProvider()
      console.warn('No email provider configured, using mock provider')
    }
  }

  static async sendEmail(
    type: string,
    recipientEmail: string,
    recipientName: string,
    context: EmailContext,
    options?: {
      scheduledFor?: Date
      priority?: 'high' | 'normal' | 'low'
    }
  ): Promise<{ success: boolean; emailId?: number; error?: string }> {
    try {
      // Create email log entry
      const emailLog = await EmailService.createEmail(
        type as any,
        recipientEmail,
        recipientName,
        context,
        options?.scheduledFor
      )

      // Send the email
      const success = await this.provider.sendEmail(
        recipientEmail,
        emailLog.subject,
        emailLog.bodyHtml,
        emailLog.bodyText
      )

      if (success) {
        // Update email log to sent status
        await prisma.emailLog.update({
          where: { id: emailLog.id },
          data: {
            status: 'SENT',
            sentAt: new Date(),
          },
        })

        return {
          success: true,
          emailId: emailLog.id,
        }
      } else {
        // Update email log to failed status
        await prisma.emailLog.update({
          where: { id: emailLog.id },
          data: {
            status: 'FAILED',
            errorMessage: 'Email provider failed to send',
          },
        })

        return {
          success: false,
          emailId: emailLog.id,
          error: 'Failed to send email via provider',
        }
      }
    } catch (error) {
      console.error('Email sending error:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      }
    }
  }

  static async sendBatchEmails(
    emails: Array<{
      type: string
      recipientEmail: string
      recipientName: string
      context: EmailContext
    }>
  ): Promise<Array<{ success: boolean; emailId?: number; error?: string }>> {
    const results = []

    for (const email of emails) {
      const result = await this.sendEmail(
        email.type,
        email.recipientEmail,
        email.recipientName,
        email.context
      )
      results.push(result)

      // Add small delay between sends to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100))
    }

    return results
  }

  static async testConnection(): Promise<{ success: boolean; provider: string; error?: string }> {
    try {
      const success = await this.provider.testConnection()
      return {
        success,
        provider: this.provider.name,
      }
    } catch (error) {
      return {
        success: false,
        provider: this.provider.name,
        error: error instanceof Error ? error.message : 'Connection test failed',
      }
    }
  }

  // Trigger scheduled emails
  static async processScheduledEmails(): Promise<void> {
    try {
      const scheduledEmails = await prisma.emailLog.findMany({
        where: {
          status: 'PENDING',
          scheduledFor: {
            lte: new Date(),
          },
        },
        orderBy: {
          scheduledFor: 'asc',
        },
      })

      for (const emailLog of scheduledEmails) {
        const success = await this.provider.sendEmail(
          emailLog.recipientEmail,
          emailLog.subject,
          emailLog.bodyHtml,
          emailLog.bodyText
        )

        if (success) {
          await prisma.emailLog.update({
            where: { id: emailLog.id },
            data: {
              status: 'SENT',
              sentAt: new Date(),
            },
          })
        } else {
          await prisma.emailLog.update({
            where: { id: emailLog.id },
            data: {
              status: 'FAILED',
              errorMessage: 'Scheduled email failed to send',
            },
          })
        }
      }
    } catch (error) {
      console.error('Error processing scheduled emails:', error)
    }
  }

  // Retry failed emails
  static async retryFailedEmails(maxRetries: number = 3): Promise<void> {
    try {
      const failedEmails = await prisma.emailLog.findMany({
        where: {
          status: 'FAILED',
          retryCount: {
            lt: maxRetries,
          },
          lastRetryAt: {
            lt: new Date(Date.now() - 5 * 60 * 1000), // 5 minutes ago
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      })

      for (const emailLog of failedEmails) {
        const success = await this.provider.sendEmail(
          emailLog.recipientEmail,
          emailLog.subject,
          emailLog.bodyHtml,
          emailLog.bodyText
        )

        if (success) {
          await prisma.emailLog.update({
            where: { id: emailLog.id },
            data: {
              status: 'SENT',
              sentAt: new Date(),
              retryCount: emailLog.retryCount + 1,
            },
          })
        } else {
          await prisma.emailLog.update({
            where: { id: emailLog.id },
            data: {
              retryCount: emailLog.retryCount + 1,
              lastRetryAt: new Date(),
            },
          })
        }

        // Add delay between retries
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
    } catch (error) {
      console.error('Error retrying failed emails:', error)
    }
  }
}

export default EmailSender