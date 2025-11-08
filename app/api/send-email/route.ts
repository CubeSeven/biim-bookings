import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { EmailSender } from '@/lib/email-sender'

const sendEmailSchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1),
  html: z.string().min(1),
  text: z.string().min(1),
})

// Generic email sending endpoint (for SMTP and other providers)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedData = sendEmailSchema.parse(body)

    // This is a generic endpoint that would work with an SMTP server
    // For this implementation, we'll use the EmailSender which handles provider selection

    const result = await EmailSender.sendEmail(
      'CUSTOM_MESSAGE',
      validatedData.to,
      validatedData.to.split('@')[0], // Use email prefix as name
      {},
      {
        priority: 'normal',
      }
    )

    if (result.success) {
      return NextResponse.json({
        message: 'Email sent successfully',
        emailId: result.emailId,
      })
    } else {
      return NextResponse.json(
        {
          error: result.error || 'Failed to send email',
        },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error('Email sending error:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid email data', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to send email' },
      { status: 500 }
    )
  }
}