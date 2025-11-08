'use client'

import { useState, useEffect } from 'react'
import { format, addDays } from 'date-fns'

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
  CheckCircle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Star,
} from 'lucide-react'

interface BookingWidgetProps {
  businessId: number
  theme?: 'light' | 'dark'
  primaryColor?: string
  showBusinessInfo?: boolean
  compact?: boolean
  onSuccess?: (booking: any) => void
  onError?: (error: string) => void
}

interface Business {
  id: number
  name: string
  description?: string
  address?: string
  timezone: string
  settingsCapacityJson?: {
    maxReservations: number
    maxPeople: number
  }
  settingsBookingJson?: {
    slotDurationMinutes: number
    advanceBookingDays: number
    minPartySize: number
    maxPartySize: number
    autoConfirm: boolean
  }
  settingsUiJson?: {
    primaryColor: string
    theme: string
  }
}

interface TimeSlot {
  id: string
  startTime: string
  endTime: string
  available: boolean
  currentReservations: number
  maxReservations: number
  currentPeople: number
  maxPeople: number
  remainingReservations: number
  remainingPeople: number
  status: 'available' | 'limited' | 'full'
  timeString: string
  canAccommodateParty: boolean
}

export function BookingWidget({
  businessId,
  theme = 'light',
  primaryColor,
  showBusinessInfo = true,
  compact = false,
  onSuccess,
  onError,
}: BookingWidgetProps) {
  const [currentStep, setCurrentStep] = useState<'date' | 'time' | 'details' | 'confirmation'>('date')
  const [business, setBusiness] = useState<Business | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null)
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([])
  const [error, setError] = useState<string | null>(null)
  const [bookingResult, setBookingResult] = useState<any>(null)

  const [bookingForm, setBookingForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    peopleCount: 2,
    specialRequests: '',
  })

  useEffect(() => {
    fetchBusiness()
  }, [businessId])

  const fetchBusiness = async () => {
    try {
      const response = await fetch(`/api/public/business/${businessId}`)
      if (!response.ok) throw new Error('Business not found')

      const data = await response.json()
      setBusiness(data.data)
    } catch (err) {
      const errorMsg = 'Failed to load business information'
      setError(errorMsg)
      onError?.(errorMsg)
    } finally {
      setLoading(false)
    }
  }

  const fetchTimeSlots = async (date: Date) => {
    if (!business) return

    try {
      const response = await fetch(
        `/api/public/availability/${businessId}?date=${date.toISOString().split('T')[0]}&partySize=${bookingForm.peopleCount}`
      )
      if (!response.ok) throw new Error('Failed to fetch availability')

      const data = await response.json()
      setTimeSlots(data.timeSlots || [])
    } catch (err) {
      setError('Failed to load available time slots')
    }
  }

  const handleDateSelect = (date: Date) => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    if (date < today) return

    setSelectedDate(date)
    setSelectedSlot(null)
    fetchTimeSlots(date)
  }

  const handleSlotSelect = (slot: TimeSlot) => {
    if (slot.available && slot.remainingPeople >= bookingForm.peopleCount) {
      setSelectedSlot(slot)
      setCurrentStep('details')
    }
  }

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedSlot || !business) return

    setSubmitting(true)
    setError(null)

    try {
      const response = await fetch('/api/public/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: business.id,
          customerName: bookingForm.customerName,
          customerEmail: bookingForm.customerEmail,
          customerPhone: bookingForm.customerPhone,
          peopleCount: bookingForm.peopleCount,
          startTime: selectedSlot.startTime,
          endTime: selectedSlot.endTime,
          specialRequests: bookingForm.specialRequests,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to create booking')
      }

      const result = await response.json()
      setBookingResult(result.data)
      setCurrentStep('confirmation')
      onSuccess?.(result.data)
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to create booking'
      setError(errorMsg)
      onError?.(errorMsg)
    } finally {
      setSubmitting(false)
    }
  }

  const getWidgetStyles = () => {
    const color = primaryColor || business?.settingsUiJson?.primaryColor || '#000000'
    return {
      '--primary-color': color,
      '--primary-hover': color + 'dd',
    } as React.CSSProperties
  }

  if (loading) {
    return (
      <div className={`w-full max-w-md mx-auto p-4 ${theme === 'dark' ? 'bg-gray-900 text-white' : 'bg-white text-gray-900'}`}
        style={getWidgetStyles()}>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--primary-color)' }} />
        </div>
      </div>
    )
  }

  if (error && !business) {
    return (
      <div className={`w-full max-w-md mx-auto p-4 ${theme === 'dark' ? 'bg-gray-900 text-white' : 'bg-white text-gray-900'}`}>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-red-600">
              <XCircle className="h-5 w-5" />
              <span className="text-sm">{error}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (currentStep === 'confirmation' && bookingResult) {
    return (
      <div className={`w-full max-w-md mx-auto p-4 ${theme === 'dark' ? 'bg-gray-900 text-white' : 'bg-white text-gray-900'}`}
        style={getWidgetStyles()}>
        <Card>
          <CardContent className="pt-6 text-center">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Booking Confirmed!</h3>
            <div className="text-sm text-gray-600 space-y-1">
              <p><strong>Date:</strong> {format(new Date(bookingResult.startTime), 'EEEE, MMMM d, yyyy')}</p>
              <p><strong>Time:</strong> {format(new Date(bookingResult.startTime), 'HH:mm')}</p>
              <p><strong>Party:</strong> {bookingResult.peopleCount} people</p>
              <p><strong>Status:</strong> <Badge variant={bookingResult.status === 'CONFIRMED' ? 'default' : 'secondary'}>
                {bookingResult.status}
              </Badge></p>
            </div>
            <p className="text-sm text-gray-500 mt-4">
              Confirmation sent to {bookingResult.customerEmail}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className={`w-full max-w-md mx-auto p-4 ${theme === 'dark' ? 'bg-gray-900 text-white' : 'bg-white text-gray-900'}`}
      style={getWidgetStyles()}>
      <Card>
        {showBusinessInfo && (
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">{business?.name}</CardTitle>
            {business?.description && (
              <p className="text-sm text-gray-600 mt-1">{business.description}</p>
            )}
          </CardHeader>
        )}

        <CardContent className="space-y-4">
          {/* Date Selection */}
          {currentStep === 'date' && (
            <div>
              <Label className="text-sm font-medium">Select Date</Label>
              <Input
                type="date"
                min={new Date().toISOString().split('T')[0]}
                max={addDays(new Date(), business?.settingsBookingJson?.advanceBookingDays || 30).toISOString().split('T')[0]}
                value={selectedDate ? selectedDate.toISOString().split('T')[0] : ''}
                onChange={(e) => {
                  const date = new Date(e.target.value)
                  handleDateSelect(date)
                }}
                className="mt-2"
              />
              <div className="flex justify-between items-center mt-3">
                <div className="text-xs text-gray-500">
                  {business?.settingsBookingJson?.autoConfirm
                    ? 'Instant confirmation available'
                    : 'Confirmation pending approval'}
                </div>
                <Badge variant="outline" className="text-xs">
                  {business?.settingsCapacityJson?.maxPeople || 50} max capacity
                </Badge>
              </div>
            </div>
          )}

          {/* Time Slot Selection */}
          {currentStep === 'time' && selectedDate && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <Label className="text-sm font-medium">
                  {format(selectedDate, 'EEEE, MMMM d')}
                </Label>
                <Select
                  value={bookingForm.peopleCount.toString()}
                  onValueChange={(value) => {
                    setBookingForm(prev => ({ ...prev, peopleCount: parseInt(value) }))
                    fetchTimeSlots(selectedDate)
                  }}
                >
                  <SelectTrigger className="w-24 h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({
                      length: (business?.settingsBookingJson?.maxPartySize || 10) - (business?.settingsBookingJson?.minPartySize || 1) + 1
                    }, (_, i) => {
                      const size = (business?.settingsBookingJson?.minPartySize || 1) + i
                      return (
                        <SelectItem key={size} value={size.toString()}>
                          {size} {size === 1 ? 'person' : 'people'}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                {timeSlots.map((slot) => {
                  const canAccommodate = slot.available && slot.remainingPeople >= bookingForm.peopleCount

                  return (
                    <Button
                      key={slot.id}
                      variant={selectedSlot?.id === slot.id ? "default" : "outline"}
                      size="sm"
                      className={`h-12 text-xs ${!canAccommodate ? 'opacity-50 cursor-not-allowed' : ''}`}
                      style={selectedSlot?.id === slot.id ? { backgroundColor: 'var(--primary-color)' } : {}}
                      onClick={() => canAccommodate && handleSlotSelect(slot)}
                      disabled={!canAccommodate}
                    >
                      <div className="text-center">
                        <div className="font-semibold">{slot.timeString}</div>
                        <div className="text-gray-500">
                          {slot.currentReservations}/{slot.maxReservations}
                        </div>
                        {canAccommodate ? (
                          <CheckCircle className="h-3 w-3 text-green-500 mx-auto mt-1" />
                        ) : (
                          <XCircle className="h-3 w-3 text-red-500 mx-auto mt-1" />
                        )}
                      </div>
                    </Button>
                  )
                })}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentStep('date')}
                className="mt-3"
              >
                <ChevronLeft className="h-3 w-3 mr-1" />
                Back
              </Button>
            </div>
          )}

          {/* Contact Details */}
          {currentStep === 'details' && selectedSlot && (
            <form onSubmit={handleBookingSubmit} className="space-y-3">
              <div>
                <Label htmlFor="name" className="text-sm">Name *</Label>
                <Input
                  id="name"
                  value={bookingForm.customerName}
                  onChange={(e) => setBookingForm(prev => ({ ...prev, customerName: e.target.value }))}
                  required
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="email" className="text-sm">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={bookingForm.customerEmail}
                  onChange={(e) => setBookingForm(prev => ({ ...prev, customerEmail: e.target.value }))}
                  required
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="phone" className="text-sm">Phone</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={bookingForm.customerPhone}
                  onChange={(e) => setBookingForm(prev => ({ ...prev, customerPhone: e.target.value }))}
                  placeholder="Optional"
                  className="mt-1"
                />
              </div>
              
              {/* Special Requests Field */}
              <div>
                <Label htmlFor="specialRequests" className="text-sm">Special Requests</Label>
                <textarea
                  id="specialRequests"
                  value={bookingForm.specialRequests}
                  onChange={(e) => setBookingForm(prev => ({ ...prev, specialRequests: e.target.value }))}
                  placeholder="Any special requests or dietary requirements?"
                  className="mt-1 min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

              {/* Booking Summary */}
              <div className="p-3 bg-gray-50 rounded-lg text-sm">
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span>Date:</span>
                    <span>{selectedDate && format(selectedDate, 'MMM d, yyyy')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Time:</span>
                    <span>{format(new Date(selectedSlot.startTime), 'HH:mm')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Party:</span>
                    <span>{bookingForm.peopleCount} people</span>
                  </div>
                </div>
              </div>

              {error && (
                <div className="text-sm text-red-600 p-2 bg-red-50 rounded">
                  {error}
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={submitting}
                  style={{ backgroundColor: 'var(--primary-color)' }}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Booking...
                    </>
                  ) : (
                    'Confirm Booking'
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep('time')}
                >
                  <ChevronLeft className="h-3 w-3 mr-1" />
                  Back
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Footer */}
      <div className="text-center mt-4">
        <p className="text-xs text-gray-500">
          Powered by <span style={{ color: 'var(--primary-color)' }}>Biim Bookings</span>
        </p>
      </div>
    </div>
  )
}