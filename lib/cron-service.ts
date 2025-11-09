import { EmailSender } from './email-sender'
import { prisma } from './db'
import { EmailService } from './email-service'

export class CronService {
  static async runScheduledJobs(): Promise<void> {
    console.log('Starting scheduled email jobs...', new Date())

    const results = {
      remindersSent: 0,
      remindersFailed: 0,
      bookingsConfirmed: 0,
      emailsRetried: 0,
      errors: [] as string[],
    }

    try {
      // Process pending emails
      const pendingEmails = await prisma.emailLog.findMany({
        where: {
          status: 'PENDING',
        },
        take: 50, // Limit to prevent overwhelming the system
      })

      for (const emailLog of pendingEmails) {
        try {
          const success = await EmailSender.sendEmail(
            emailLog.emailType as any,
            emailLog.recipientEmail,
            emailLog.recipientName || '',
            {}
          )

          if (success) {
            results.remindersSent++
            await prisma.emailLog.update({
              where: { id: emailLog.id },
              data: {
                status: 'SENT',
                sentAt: new Date(),
              },
            })
          } else {
            results.remindersFailed++
            results.errors.push(`Failed to send ${emailLog.emailType} to ${emailLog.recipientEmail}`)
          }
        } catch (error) {
          results.errors.push(`Error processing ${emailLog.emailType}: ${error}`)
        }
      }

      console.log(`Processed ${pendingEmails.length} pending emails. Sent: ${results.remindersSent}, Failed: ${results.remindersFailed}`)
    } catch (error) {
      results.errors.push(`Error in scheduled jobs: ${error}`)
    }

    // Process scheduled reminders
    try {
      await EmailSender.processScheduledEmails()
      console.log('Scheduled reminder processing completed')
    } catch (error) {
      results.errors.push(`Error processing scheduled reminders: ${error}`)
    }

    // Process failed emails with retry logic
    const maxRetries = 3
    const retryEmails = await prisma.emailLog.findMany({
      where: {
        status: 'FAILED',
      },
      orderBy: {
        createdAt: 'asc',
      },
      take: 10, // Limit batch size
    })

    for (const emailLog of retryEmails) {
      try {
        const success = await EmailSender.sendEmail(
          emailLog.emailType as any,
          emailLog.recipientEmail,
          emailLog.recipientName || '',
          {}
        )

        if (success) {
          await prisma.emailLog.update({
            where: { id: emailLog.id },
            data: {
              status: 'SENT',
              sentAt: new Date(),
            },
          })
          results.emailsRetried++
        } else {
          results.errors.push(`Retry failed for email ${emailLog.id}`)
        }
      } catch (error) {
        results.errors.push(`Error retrying email ${emailLog.id}: ${error}`)
      }
    }

    console.log(`Retry process completed. Retried ${results.emailsRetried} emails`)

    // Generate daily summary
    const summary = {
      timestamp: new Date().toISOString(),
      summary: `Daily email job summary:\n- Reminders processed: ${results.remindersSent}\n- Reminders failed: ${results.remindersFailed}\n- Emails retried: ${results.emailsRetried}\n- Total errors: ${results.errors.length}`,
      }

    console.log(summary)

    // Cleanup old email logs (older than 30 days)
    try {
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - 30)

      const deletedCount = await prisma.emailLog.deleteMany({
        where: {
          createdAt: {
            lt: cutoffDate,
          },
          status: {
            in: ['SENT', 'FAILED'], // Keep failed for longer tracking
          },
        },
      })

      console.log(`Cleaned up ${deletedCount} email logs older than 30 days`)
    } catch (error) {
      results.errors.push(`Error cleaning up old email logs: ${error}`)
    }

    if (results.errors.length > 0) {
      console.error('Cron job completed with errors:', results.errors)
    } else {
      console.log('All scheduled jobs completed successfully')
    }

    // Function returns void implicitly
  }

  // Health check endpoint for monitoring
  static async getHealth(): Promise<{
    success: boolean
    emailQueue: number
    lastProcessed: string
    errors: string[]
  }> {
    try {
      const pendingCount = await prisma.emailLog.count({
        where: { status: 'PENDING' },
      })

      const failedCount = await prisma.emailLog.count({
        where: { status: 'FAILED' },
      })

      const lastProcessed = await prisma.emailLog.findFirst({
        orderBy: { sentAt: 'desc' },
        where: {
          status: 'SENT',
        },
      })

      return {
        success: true,
        emailQueue: pendingCount,
        lastProcessed: lastProcessed?.sentAt?.toISOString() || 'Never',
        errors: [],
      }
    } catch (error) {
      return {
        success: false,
        emailQueue: 0,
        lastProcessed: 'Error',
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      }
    }
  }

  // Manual trigger for testing
  static async sendTestEmail(recipientEmail: string, templateType: string): Promise<void> {
    try {
      const context = {
        businessName: 'Test Business',
        customerName: 'Test User',
        customerEmail: recipientEmail,
        bookingId: 123,
        startTime: new Date(),
        endTime: new Date(Date.now() + 90 * 60 * 1000), // 90 minutes from now
        peopleCount: 2,
        status: 'TEST_SENT',
      }

      await EmailSender.sendEmail(
        templateType as any,
        recipientEmail,
        'Test User',
        context
      )

      console.log(`Test email sent to ${recipientEmail} with template ${templateType}`)
    } catch (error) {
      console.error('Failed to send test email:', error)
    }
  }
}

export default CronService