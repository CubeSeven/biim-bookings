"use client"

import { format } from 'date-fns'
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle 
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Calendar,
  Clock,
  Users,
  Mail,
  Phone,
  MessageSquare,
  CheckCircle,
  XCircle,
  AlertCircle,
  Info,
  Globe,
  FileText,
  Bell,
  History,
  User,
  Store,
} from 'lucide-react'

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
  emailLogs?: Array<{
    id: number
    emailType: string
    status: string
    createdAt: string
    sentAt?: string
    failedAt?: string
  }>
}

interface BookingDetailsModalProps {
  booking: Booking | null
  isOpen: boolean
  onClose: () => void
}

export function BookingDetailsModal({ booking, isOpen, onClose }: BookingDetailsModalProps) {
  if (!booking || !isOpen) return null

  const getStatusBadge = (status: string) => {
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

  const getEmailStatusBadge = (status: string) => {
    switch (status) {
      case 'SENT':
        return <Badge className="bg-green-100 text-green-800 border-green-200">Sent</Badge>
      case 'PENDING':
        return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">Pending</Badge>
      case 'FAILED':
        return <Badge className="bg-red-100 text-red-800 border-red-200">Failed</Badge>
      case 'FAILED_PERMANENT':
        return <Badge className="bg-red-200 text-red-900 border-red-300">Failed Permanently</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const getEmailTypeLabel = (emailType: string) => {
    switch (emailType) {
      case 'BOOKING_CONFIRMATION':
        return 'Booking Confirmation'
      case 'OWNER_NOTIFICATION':
        return 'Owner Notification'
      case 'REMINDER_CLIENT':
        return 'Customer Reminder'
      case 'CANCELLATION_CLIENT':
        return 'Cancellation Notice (Customer)'
      case 'CANCELLATION_OWNER':
        return 'Cancellation Notice (Owner)'
      case 'CONFIRMATION_CLIENT':
        return 'Confirmation (Customer)'
      default:
        return emailType.replace(/_/g, ' ')
    }
  }

  const calculateDuration = (startTime: string, endTime: string) => {
    const start = new Date(startTime)
    const end = new Date(endTime)
    const durationMs = end.getTime() - start.getTime()
    const durationMinutes = Math.floor(durationMs / (1000 * 60))
    const hours = Math.floor(durationMinutes / 60)
    const minutes = durationMinutes % 60
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`
    }
    return `${minutes} minutes`
  }

  const getSourceInfo = () => {
    if (booking.clientDataJson?.source) {
      const source = booking.clientDataJson.source
      let sourceLabel = source
      let sourceIcon = <Globe className="h-4 w-4" />
      
      switch (source) {
        case 'ADMIN_PANEL':
          sourceLabel = 'Admin Panel'
          sourceIcon = <User className="h-4 w-4" />
          break
        case 'PUBLIC_PAGE':
          sourceLabel = 'Public Booking Page'
          sourceIcon = <Globe className="h-4 w-4" />
          break
        case 'EMBED':
          sourceLabel = 'Embedded Widget'
          sourceIcon = <Store className="h-4 w-4" />
          break
      }
      
      return { sourceLabel, sourceIcon }
    }
    
    return { sourceLabel: 'Unknown', sourceIcon: <Info className="h-4 w-4" /> }
  }

  const { sourceLabel, sourceIcon } = getSourceInfo()

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-card rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto border">
        <div className="sticky top-0 bg-card border-b p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">Booking Details</h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-8 w-8 p-0"
            >
              ×
            </Button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Status and Basic Info */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div>
                <h3 className="text-lg font-semibold">Booking #{booking.id}</h3>
                <div className="text-sm text-muted-foreground">
                  {getStatusBadge(booking.status)}
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Source</p>
              <div className="flex items-center gap-2">
                {sourceIcon}
                <span className="text-sm font-medium">{sourceLabel}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Customer Information */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Customer Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-sm font-medium">Name</p>
                  <p className="text-sm">{booking.customerName}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{booking.customerEmail}</span>
                </div>
                {booking.customerPhone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{booking.customerPhone}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{booking.peopleCount} guests</span>
                </div>
              </CardContent>
            </Card>

            {/* Booking Information */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Booking Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-sm font-medium">Date</p>
                  <p className="text-sm">{format(new Date(booking.startTime), 'EEEE, MMMM dd, yyyy')}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">
                    {format(new Date(booking.startTime), 'HH:mm')} - {format(new Date(booking.endTime), 'HH:mm')}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-medium">Duration</p>
                  <p className="text-sm">{calculateDuration(booking.startTime, booking.endTime)}</p>
                </div>
                {booking.business && (
                  <div className="flex items-center gap-2">
                    <Store className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{booking.business.name}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Special Requests */}
          {booking.notes && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" />
                  Special Requests & Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm bg-muted p-3 rounded">{booking.notes}</p>
              </CardContent>
            </Card>
          )}

          {/* Timeline Information */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <History className="h-5 w-5" />
                Timeline & Status History
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium">Booking Created</p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(booking.createdAt), 'MMM dd, yyyy at HH:mm')}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium">Last Updated</p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(booking.updatedAt), 'MMM dd, yyyy at HH:mm')}
                  </p>
                </div>
                {booking.cancelledAt && (
                  <div>
                    <p className="text-sm font-medium text-destructive">Cancelled At</p>
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(booking.cancelledAt), 'MMM dd, yyyy at HH:mm')}
                    </p>
                  </div>
                )}
                {booking.completedAt && (
                  <div>
                    <p className="text-sm font-medium text-green-600">Completed At</p>
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(booking.completedAt), 'MMM dd, yyyy at HH:mm')}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Email Communication History */}
          {booking.emailLogs && booking.emailLogs.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Mail className="h-5 w-5" />
                  Email Communication History
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {booking.emailLogs.map((email) => (
                    <div key={email.id} className="flex items-center justify-between p-3 bg-muted rounded">
                      <div className="flex-1">
                        <p className="text-sm font-medium">{getEmailTypeLabel(email.emailType)}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(email.createdAt), 'MMM dd, yyyy at HH:mm')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {getEmailStatusBadge(email.status)}
                        {email.sentAt && (
                          <span className="text-xs text-muted-foreground">
                            Sent: {format(new Date(email.sentAt), 'HH:mm')}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* System Information */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Info className="h-5 w-5" />
                System Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium">Reminder Status</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Bell className="h-4 w-4 text-muted-foreground" />
                    {booking.reminderSent ? (
                      <span className="text-sm text-green-600">Reminder sent</span>
                    ) : (
                      <span className="text-sm text-muted-foreground">Reminder not sent</span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium">Booking ID</p>
                  <p className="text-sm text-muted-foreground font-mono">#{booking.id}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="sticky bottom-0 bg-card border-t p-6">
          <div className="flex justify-end">
            <Button onClick={onClose}>Close</Button>
          </div>
        </div>
      </div>
    </div>
  )
}