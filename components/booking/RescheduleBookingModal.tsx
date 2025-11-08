"use client"

import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Calendar,
  Clock,
  Users,
  Search,
  RefreshCw,
  Save,
  X,
} from 'lucide-react'
import { useAuth } from '@/components/auth/AuthProvider'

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
  business?: {
    id: number
    name: string
  }
}

interface RescheduleBookingModalProps {
  booking: Booking | null
  isOpen: boolean
  onClose: () => void
  onSave: (updatedBooking: Booking) => void
}

export function RescheduleBookingModal({ booking, isOpen, onClose, onSave }: RescheduleBookingModalProps) {
  const { authenticatedFetch } = useAuth()
  const [formData, setFormData] = useState({
    startTime: '',
    endTime: '',
    notes: '',
  })

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [availableSlots, setAvailableSlots] = useState<{ startTime: string, endTime: string, isAvailable: boolean }[]>([])

  useEffect(() => {
    if (booking && isOpen) {
      setFormData({
        startTime: format(new Date(booking.startTime), "yyyy-MM-dd'T'HH:mm"),
        endTime: format(new Date(booking.endTime), "yyyy-MM-dd'T'HH:mm"),
        notes: booking.notes || '',
      })

      // Check availability for the next 7 days
      checkAvailability()
    }
  }, [booking, isOpen])

  const checkAvailability = async () => {
    if (!booking) return

    try {
      const response = await fetch(`/api/public/availability/batch/${booking.business?.id}?dates=${getNext7Days().join(',')}&partySize=${booking.peopleCount}`)
      if (!response.ok) {
        throw new Error('Failed to check availability')
      }

      const data = await response.json()
      setAvailableSlots(data)
    } catch (error) {
      console.error('Error checking availability:', error)
    }
  }

  const getNext7Days = () => {
    const dates = []
    for (let i = 0; i < 7; i++) {
      const date = new Date()
      date.setDate(date.getDate() + i)
      dates.push(format(date, 'yyyy-MM-dd'))
    }
    return dates
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const response = await authenticatedFetch(`/api/bookings/${booking?.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          startTime: new Date(formData.startTime).toISOString(),
          endTime: new Date(formData.endTime).toISOString(),
          notes: formData.notes,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to reschedule booking')
      }

      // Real-time update will handle the state change
      onClose()
    } catch (error) {
      console.error('Error rescheduling booking:', error)
      // You could add a toast notification here
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }))
  }

  if (!booking) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-card rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto border">
        <div className="sticky top-0 bg-card border-b p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">Reschedule Booking</h2>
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

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Current Booking Info */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Current Booking
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm font-medium">Customer</p>
                  <p className="text-sm text-muted-foreground">{booking.customerName}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Party Size</p>
                  <p className="text-sm text-muted-foreground">{booking.peopleCount} guests</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Current Time</p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(booking.startTime), 'MMM dd, yyyy')} at {format(new Date(booking.startTime), 'HH:mm')}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium">Status</p>
                  <div className="mt-1">
                    {getStatusBadge(booking.status)}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* New Time Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Select New Time
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="startTime">Date & Time</Label>
                  <Input
                    id="startTime"
                    type="datetime-local"
                    value={formData.startTime}
                    onChange={(e) => handleInputChange('startTime', e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="endTime">End Time</Label>
                  <Input
                    id="endTime"
                    type="datetime-local"
                    value={formData.endTime}
                    onChange={(e) => handleInputChange('endTime', e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="notes">Reason for Change</Label>
                  <Input
                    id="notes"
                    placeholder="Customer requested to change time due to..."
                    value={formData.notes}
                    onChange={(e) => handleInputChange('notes', e.target.value)}
                  />
                </div>

                {/* Availability Display */}
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-medium flex items-center gap-2">
                      <Search className="h-4 w-4" />
                      Available Time Slots
                    </h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={checkAvailability}
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Check Availability
                    </Button>
                  </div>
                  
                  {availableSlots.length > 0 ? (
                    <div className="space-y-2 max-h-40 overflow-y-auto border rounded p-2">
                      {availableSlots.map((slot, index) => (
                        <div
                          key={index}
                          className={`flex items-center justify-between p-2 rounded cursor-pointer ${
                            slot.isAvailable
                              ? 'hover:bg-green-50 border-green-200'
                              : 'bg-red-50 border-red-200 cursor-not-allowed opacity-60'
                          }`}
                          onClick={() => slot.isAvailable && setFormData(prev => ({
                            ...prev,
                            startTime: slot.startTime,
                            endTime: slot.endTime,
                          }))}
                        >
                          <div className="text-sm">
                            <p>{format(new Date(slot.startTime), 'MMM dd, yyyy')}</p>
                            <p>{format(new Date(slot.startTime), 'HH:mm')} - {format(new Date(slot.endTime), 'HH:mm')}</p>
                          </div>
                          <div className="text-xs">
                            {slot.isAvailable ? (
                              <Badge className="bg-green-100 text-green-800">Available</Badge>
                            ) : (
                              <Badge className="bg-red-100 text-red-800">Not Available</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center p-4 border rounded bg-muted/20">
                      <p className="text-sm text-muted-foreground">No availability data. Click "Check Availability" to load time slots.</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex justify-end gap-3 p-6">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !formData.startTime || !formData.endTime}
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-t-2 border-r-2 border-l-2 mr-2"></div>
                  Rescheduling...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Reschedule Booking
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )

  function getStatusBadge(status: string) {
    switch (status) {
      case 'CONFIRMED':
        return <Badge className="bg-primary/20 text-primary border-primary/30">Confirmed</Badge>
      case 'PENDING':
        return <Badge className="bg-secondary text-secondary-foreground border-secondary/50">Pending</Badge>
      case 'CANCELLED':
        return <Badge className="bg-destructive/20 text-destructive border-destructive/30">Cancelled</Badge>
      case 'COMPLETED':
        return <Badge className="bg-accent text-accent-foreground border-accent/50">Completed</Badge>
      case 'NO_SHOW':
        return <Badge className="bg-orange-100 text-orange-800 border-orange-200">No Show</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }
}