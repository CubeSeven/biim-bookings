import { NextRequest, NextResponse } from 'next/server'

import { EmailSender } from '@/lib/email-sender'

// Retry failed emails endpoint
export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const apiKey = searchParams.get('key')
    const maxRetries = parseInt(searchParams.get('maxRetries') || '3')

    // Simple API key protection
    if (apiKey !== process.env.CRON_API_KEY) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    await EmailSender.retryFailedEmails(maxRetries)

    return NextResponse.json({
      message: 'Failed email retry processing completed',
    })
  } catch (error) {
    console.error('Error retrying failed emails:', error)
    return NextResponse.json(
      {
        error: 'Failed to retry failed emails',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}