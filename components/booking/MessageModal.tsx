"use client"

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { MessageSquare, X } from 'lucide-react'

interface Booking {
  id: number
  customerName: string
  customerEmail: string
  customerPhone?: string
  peopleCount: number
  startTime: string
  endTime: string
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW'
  notes?: string
  createdAt: string
  updatedAt: string
  cancelledAt?: string
  completedAt?: string
  reminderSent: boolean
  clientDataJson?: any
  business?: {
    id: number
    name: string
  }
}

interface MessageModalProps {
  booking: Booking | null
  isOpen: boolean
  onClose: () => void
}

export function MessageModal({ booking, isOpen, onClose }: MessageModalProps) {
  if (!booking || !isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-card rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto border">
        <div className="sticky top-0 bg-card border-b p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <MessageSquare className="h-6 w-6" />
              Booking Message
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-8 w-8 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="p-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Message from {booking.customerName}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-muted p-4 rounded-lg">
                {booking.notes ? (
                  <p className="text-sm whitespace-pre-wrap">{booking.notes}</p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No message provided</p>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end p-6">
            <Button onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}