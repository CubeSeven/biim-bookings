"use client"

import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Calendar,
  Clock,
  Users,
  Mail,
  Phone,
  MessageSquare,
  X,
  Save,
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

interface EditBookingModalProps {
  booking: Booking | null
  isOpen: boolean
  onClose: () => void
  onSave: (updatedBooking: Booking) => void
}

export function EditBookingModal({ booking, isOpen, onClose, onSave }: EditBookingModalProps) {
  const { authenticatedFetch } = useAuth()
  const [formData, setFormData] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    peopleCount: 1,
    startTime: '',
    endTime: '',
    notes: '',
  })

  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (booking && isOpen) {
      setFormData({
        customerName: booking.customerName,
        customerEmail: booking.customerEmail,
        customerPhone: booking.customerPhone || '',
        peopleCount: booking.peopleCount,
        startTime: format(new Date(booking.startTime), "yyyy-MM-dd'T'HH:mm"),
        endTime: format(new Date(booking.endTime), "yyyy-MM-dd'T'HH:mm"),
        notes: booking.notes || '',
      })
    }
  }, [booking, isOpen])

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
          customerName: formData.customerName,
          customerEmail: formData.customerEmail,
          customerPhone: formData.customerPhone,
          peopleCount: formData.peopleCount,
          startTime: new Date(formData.startTime).toISOString(),
          endTime: new Date(formData.endTime).toISOString(),
          notes: formData.notes,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to update booking')
      }

      // Real-time update will handle the state change
      onClose()
    } catch (error) {
      console.error('Error updating booking:', error)
      // You could add a toast notification here
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleInputChange = (field: string, value: string | number) => {
    // Ensure peopleCount is always a valid number
    if (field === 'peopleCount' && typeof value === 'string') {
      const parsedValue = parseInt(value)
      if (isNaN(parsedValue) || parsedValue < 1) {
        return // Don't update if invalid
      }
      value = parsedValue
    }
    
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }))
  }

  if (!booking) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-card rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto border">
        <div className="sticky top-0 bg-card border-b p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">Edit Booking</h2>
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
            {/* Customer Information */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Customer Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="customerName">Name</Label>
                  <Input
                    id="customerName"
                    value={formData.customerName}
                    onChange={(e) => handleInputChange('customerName', e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="customerEmail">Email</Label>
                  <Input
                    id="customerEmail"
                    type="email"
                    value={formData.customerEmail}
                    onChange={(e) => handleInputChange('customerEmail', e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="customerPhone">Phone</Label>
                  <Input
                    id="customerPhone"
                    type="tel"
                    value={formData.customerPhone}
                    onChange={(e) => handleInputChange('customerPhone', e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="peopleCount">Party Size</Label>
                  <Select
                    value={formData.peopleCount.toString()}
                    onValueChange={(value) => {
                      const parsedValue = parseInt(value)
                      if (!isNaN(parsedValue) && parsedValue >= 1) {
                        handleInputChange('peopleCount', parsedValue)
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select party size" />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(size => (
                        <SelectItem key={size} value={size.toString()}>
                          {size} {size === 1 ? ' person' : ' people'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Booking Information */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Booking Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                </div>
                <div>
                  <Label htmlFor="notes">Special Requests</Label>
                  <Textarea
                    id="notes"
                    placeholder="Any special requests or dietary restrictions..."
                    value={formData.notes}
                    onChange={(e) => handleInputChange('notes', e.target.value)}
                    rows={3}
                  />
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
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-t-2 border-r-2 border-l-2 mr-2"></div>
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}