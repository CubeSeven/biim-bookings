import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { auth as authFunctions } from '@/lib/auth'
import { NextRequest } from 'next/server'

export async function PUT(req: NextRequest) {
  try {
    const { user } = await authFunctions(req)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { name, phone, avatarUrl } = await req.json()

    const updatedUser = await prisma.user.update({
      where: { id: parseInt(user.userId) },
      data: {
        name,
        phone,
        avatarUrl,
      },
    })

    return NextResponse.json({ data: updatedUser })
  } catch (error) {
    console.error('Error updating profile:', error)
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
  }
}
