import { NextRequest, NextResponse } from 'next/server'

import { EmailSender } from '@/lib/email-sender'

// Test email connection endpoint
export async function POST(request: NextRequest) {
  try {
    const result = await EmailSender.testConnection()

    return NextResponse.json({
      success: result.success,
      provider: result.provider,
      message: result.success
        ? 'Email connection test successful'
        : 'Email connection test failed',
      error: result.error,
    })
  } catch (error) {
    console.error('Email test error:', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Email connection test failed',
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      },
      { status: 500 }
    )
  }
}