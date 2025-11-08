// Mock auth route for MVP
import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({ message: 'Auth mocked for MVP' })
}

export async function POST() {
  return NextResponse.json({ message: 'Auth mocked for MVP' })
}