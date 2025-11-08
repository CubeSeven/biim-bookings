import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { businessUpdateSchema } from '@/lib/validations'
import { prisma } from '@/lib/db'
import { auth } from '@/lib/auth'
import { logError, logValidationError, logDatabaseError } from '@/lib/error-handler'

export async function GET(request: NextRequest) {
  const session = await auth(request)

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Get user's business
    const business = await prisma.business.findFirst({
      where: { ownerId: parseInt(session.user.userId) },
    })

    if (!business) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 })
    }

    return NextResponse.json({
      data: business,
    })
  } catch (error) {
    logDatabaseError('Failed to fetch business settings', {
      error: error instanceof Error ? error.message : 'Unknown error',
      businessId: session?.user?.userId
    })
    return NextResponse.json(
      { error: 'Failed to fetch business settings' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  const session = await auth(request)

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const updates = businessUpdateSchema.parse(body)

    // Validate ownership
    const business = await prisma.business.findFirst({
      where: { id: body.id, ownerId: parseInt(session.user.userId) },
    })

    if (!business) {
      return NextResponse.json({ error: 'Business not found or access denied' }, { status: 403 })
    }

    // Update business
    const updatedBusiness = await prisma.business.update({
      where: { id: business.id },
      data: updates,
    })

    return NextResponse.json({
      data: updatedBusiness,
      message: 'Business settings updated successfully',
    })
  } catch (error) {
    console.error('Error updating business settings:', error)
    
    // Handle Zod validation errors specifically
    if (error instanceof z.ZodError) {
      logValidationError('Business settings validation failed', {
        issues: error.issues,
        businessId: session?.user?.userId
      })
      
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: error.issues.map((err: any) => ({
            field: err.path.join('.'),
            message: err.message
          }))
        },
        { status: 400 }
      )
    }
    
    logDatabaseError('Failed to update business settings', {
      error: error instanceof Error ? error.message : 'Unknown error',
      businessId: session?.user?.userId
    })
    
    return NextResponse.json(
      { error: 'Failed to update business settings' },
      { status: 500 }
    )
  }
}