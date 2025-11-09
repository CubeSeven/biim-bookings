import { NextRequest, NextResponse } from 'next/server'
import { EmailSender } from '@/lib/email-sender'

// Test email service configuration
export async function POST(request: NextRequest) {
  try {
    const { test, recipient, provider } = await request.json()

    // Basic test
    if (test === 'connection') {
      const result = await EmailSender.testConnection()
      return NextResponse.json({
        success: true,
        message: 'Email service connection test completed',
        result
      })
    }

    // Send test email
    if (test === 'send') {
      const testRecipient = recipient || 'test@example.com'
      
      const result = await EmailSender.sendEmail(
        'BOOKING_CONFIRMATION',
        testRecipient,
        'Test User',
        {
          bookingId: 999,
          businessId: 1,
          businessName: 'Test Business',
          customerName: 'Test User',
          customerEmail: testRecipient,
          peopleCount: 2,
          startTime: new Date(),
          endTime: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours from now
          status: 'CONFIRMED'
        }
      )

      return NextResponse.json({
        success: result.success,
        message: result.success 
          ? 'Test email sent successfully' 
          : 'Failed to send test email',
        result
      })
    }

    return NextResponse.json(
      { error: 'Invalid test type' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Email test error:', error)
    return NextResponse.json(
      { 
        error: 'Email test failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

// GET endpoint for quick status check
export async function GET() {
  try {
    const result = await EmailSender.testConnection()
    
    return NextResponse.json({
      service: 'Email Service',
      status: result.success ? 'connected' : 'disconnected',
      provider: result.provider,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    return NextResponse.json(
      { 
        service: 'Email Service',
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}