import { EmailSender } from './email-sender'
import { DatabaseService } from './db'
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
      const pendingEmails = await DatabaseService.getEmailLogs({
        where: {
          status: 'PENDING',
          scheduledFor: {
            lte: new Date(),
          },
        },
        take: 50, // Limit to prevent overwhelming the system
      })

      for (const emailLog of pendingEmails) {
        try {
          const success = await EmailSender.sendEmail(
            emailLog.emailType as any,
            emailLog.recipientEmail,
            emailLog.recipientName,
            emailLog.metadata || {}
          )

          if (success) {
            results.remindersSent++
            await DatabaseService.updateEmailLog(emailLog.id, {
              status: 'SENT',
              sentAt: new Date(),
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
      await EmailSender.processPendingEmails()
      console.log('Scheduled reminder processing completed')
    } catch (error) {
      results.errors.push(`Error processing scheduled reminders: ${error}`)
    }

    // Process failed emails with retry logic
    const maxRetries = 3
    const retryEmails = await DatabaseService.getEmailLogs({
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
        createdAt: 'asc',
      },
      take: 10, // Limit batch size
    })

    for (const emailLog of retryEmails) {
      try {
        const success = await EmailSender.sendEmail(
          emailLog.emailType as any,
          emailLog.recipientEmail,
          emailLog.recipientName,
          emailLog.metadata || {}
        )

        if (success) {
          await DatabaseService.updateEmailLog(emailLog.id, {
            status: 'SENT',
            sentAt: new Date(),
            retryCount: emailLog.retryCount + 1,
          })
          results.emailsRetried++
        } else {
          const newRetryCount = emailLog.retryCount + 1
          await DatabaseService.updateEmailLog(emailLog.id, {
            retryCount: newRetryCount,
            lastRetryAt: new Date(),
          })

          if (newRetryCount >= maxRetries) {
            results.errors.push(`Max retries exceeded for email ${emailLog.id}`)
          } else {
            results.errors.push(`Retry failed for email ${emailLog.id}`)
          }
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

      const deletedCount = await DatabaseService.deleteEmailLogs({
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

    return results
  }

  // Health check endpoint for monitoring
  static async getHealth(): Promise<{
    success: boolean
    emailQueue: number
    lastProcessed: string
    errors: string[]
  }> {
    try {
      const pendingCount = await DatabaseService.getEmailLogs({
        where: { status: 'PENDING' },
      })

      const failedCount = await DatabaseService.getEmailLogs({
        where: { status: 'FAILED' },
      })

      const lastProcessed = await DatabaseService.getEmailLogs({
        orderBy: { sentAt: 'desc' },
        take: 1,
        where: {
          status: 'SENT',
        },
      })

      return {
        success: true,
        emailQueue: pendingCount.length,
        lastProcessed: lastProcessed?.sentAt || 'Never',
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
      const template = EmailService.generateEmailTemplate(templateType, {
        businessName: 'Test Business',
        customerName: 'Test User',
        customerEmail,
        bookingId: 'TEST-123',
        startTime: new Date(),
        endTime: new Date(Date.now() + 90 * 60 * 1000), // 90 minutes from now
        peopleCount: 2,
        status: 'TEST_SENT',
      })

      await EmailSender.sendEmail(
        templateType,
        recipientEmail,
        'Test User',
        template
      )

      console.log(`Test email sent to ${recipientEmail} with template ${templateType}`)
    } catch (error) {
      console.error('Failed to send test email:', error)
    }
  }
}

export default CronService