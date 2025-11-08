import { NextResponse, NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { clearAuthCookies } from '@/lib/token-refresh'

export async function POST(request: NextRequest) {
  try {
    const session = await auth(request)

    if (!session?.user) {
      return NextResponse.json({ error: 'No active session' }, { status: 401 })
    }

    // Create response that clears both auth and refresh token cookies
    const response = NextResponse.json(
      { success: true, message: 'Logged out successfully' },
      { status: 200 }
    )

    // Clear both auth and refresh token cookies
    clearAuthCookies(response)

    return response
  } catch (error) {
    console.error('Logout error:', error)
    return NextResponse.json(
      { error: 'Logout failed' },
      { status: 500 }
    )
  }
}