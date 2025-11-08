"use client"

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/components/auth/AuthProvider'
import { escapeHtml } from '@/lib/security'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { format, addDays, startOfWeek, addWeeks, subWeeks } from 'date-fns'
import {
  Calendar,
  TrendingUp,
  BookOpen,
  Settings,
  Mail,
  BarChart3,
  CheckCircle,
  XCircle,
  Clock,
  Users,
  Search,
  Filter,
  Eye,
  Edit,
  MessageSquare,
  Trash2,
  Copy,
  UserX,
  FileText,
} from 'lucide-react'
import { BookingDetailsModal } from '@/components/booking/BookingDetailsModal'
import { MessageModal } from '@/components/booking/MessageModal'
import { Toast, ToastContainer } from '@/components/ui/toast'
import { EditBookingModal } from '@/components/booking/EditBookingModal'
import { RescheduleBookingModal } from '@/components/booking/RescheduleBookingModal'
import { DuplicateBookingModal } from '@/components/booking/DuplicateBookingModal'
import { useRealtimeBookingsSimple } from '@/hooks/useRealtimeBookingsSimple'
import { ConnectionStatusCompact } from '@/components/ui/connection-status'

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
  customer?: {
    id: number
    name: string
    email: string
    phone?: string
  }
}

export default function AdminDashboardPage() {
  const { user, isLoading, authenticatedFetch } = useAuth()
  const router = useRouter()
  const [localBookings, setLocalBookings] = useState<Booking[]>([])
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)
  const [activeModal, setActiveModal] = useState<'details' | 'message' | 'edit' | 'reschedule' | 'duplicate' | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState<number | null>(null)
  const [toast, setToast] = useState<{
    message: string
    type: 'success' | 'error' | 'info'
  } | null>(null)
  
  // Set up real-time booking updates
  const { isConnected, status, error, manualReconnect } = useRealtimeBookingsSimple((update) => {
    console.log('[Admin Dashboard] Received booking update:', update)
    
    if (update.type === 'booking_update' && update.data) {
      const { action, booking } = update.data
      
      
      if (action === 'created') {
        console.log('[Admin Dashboard] Adding new booking to list:', booking)
        // Add new booking to the list
        setLocalBookings(prev => {
          // Check if booking already exists to avoid duplicates
          const exists = prev.some(b => b.id === booking.id)
          if (exists) {
            console.log('[Admin Dashboard] Booking already exists, updating instead')
            return prev.map(b => b.id === booking.id ? { ...b, ...booking } : b)
          }
          return [booking, ...prev]
        })
        
        // Show notification
        setToast({
          message: `New booking received from ${booking.customerName}`,
          type: 'success'
        })
        
        // Clear toast after 5 seconds
        setTimeout(() => setToast(null), 5000)
      } else if (action === 'updated') {
        console.log('[Admin Dashboard] Updating existing booking:', booking)
        // Update existing booking
        setLocalBookings(prev => prev.map(b =>
          b.id === booking.id ? { ...b, ...booking } : b
        ))
      } else if (action === 'deleted') {
        console.log('[Admin Dashboard] Removing booking from list:', booking.id)
        // Remove booking from list
        setLocalBookings(prev => prev.filter(b => b.id !== booking.id))
      }
    }
  })

  // Update connection status based on SSE state
  // Note: Connection status is now handled internally by the hook

  // Fetch real bookings data
  const fetchBookings = useCallback(async () => {
    try {
      const response = await authenticatedFetch('/api/bookings')
      if (!response.ok) {
        if (response.status === 401) {
          // Redirect to login if unauthorized
          router.push('/login')
          return
        }
        if (response.status === 404) {
          // No business found - this is expected for new users
          setLocalBookings([])
          return
        }
        throw new Error('Failed to fetch bookings')
      }
      const data = await response.json()
      setLocalBookings(data.data || [])
    } catch (error) {
      console.error('Error fetching bookings:', error)
      // Set empty array on error to avoid undefined state
      setLocalBookings([])
    }
  }, [authenticatedFetch, router])

  useEffect(() => {
    // Only fetch bookings if user is loaded and has business setup complete
    if (!isLoading && user && user.businessSetupComplete) {
      fetchBookings()
    }
  }, [router, isLoading, user, fetchBookings])

  // Don't fetch settings if user has no business (prevents 401 errors)
  useEffect(() => {
    // Skip settings fetch if user has no business
    if (!user || !user.businessSetupComplete) {
      return
    }
    
    const fetchSettings = async () => {
      try {
        const response = await authenticatedFetch('/api/admin/settings')
        if (!response.ok) {
          if (response.status === 401) {
            router.push('/login')
            return
          }
          if (response.status === 404) {
            // No business found - This is expected for new users
            return
          }
          throw new Error('Failed to fetch settings')
        }
        const data = await response.json()
        // Handle settings data if needed
      } catch (error) {
        console.error('Error fetching settings:', error)
      }
    }

    fetchSettings()
  }, [user, router])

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
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const handleAcceptBooking = async (bookingId: number) => {
    try {
      const response = await authenticatedFetch(`/api/bookings/${bookingId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'CONFIRMED'
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to update booking status')
      }

      // Real-time update will handle the state change
      // Show success toast
      setToast({
        message: 'Booking accepted successfully',
        type: 'success'
      })
      
      // Clear toast after 3 seconds
      setTimeout(() => setToast(null), 3000)
    } catch (error) {
      console.error('Error accepting booking:', error)
      
      // Show error toast
      setToast({
        message: 'Failed to accept booking',
        type: 'error'
      })
      
      // Clear toast after 3 seconds
      setTimeout(() => setToast(null), 3000)
    }
  }

  const handleCancelBooking = async (bookingId: number) => {
    try {
      const response = await authenticatedFetch(`/api/bookings/${bookingId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'CANCELLED'
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to update booking status')
      }

      // Real-time update will handle the state change
      // Show success toast
      setToast({
        message: 'Booking cancelled successfully',
        type: 'success'
      })
      
      // Clear toast after 3 seconds
      setTimeout(() => setToast(null), 3000)
    } catch (error) {
      console.error('Error cancelling booking:', error)
      
      // Show error toast
      setToast({
        message: 'Failed to cancel booking',
        type: 'error'
      })
      
      // Clear toast after 3 seconds
      setTimeout(() => setToast(null), 3000)
    }
  }

  const handleViewDetails = (booking: Booking) => {
    setSelectedBooking(booking)
    setActiveModal('details')
  }

  const handleMessage = (booking: Booking) => {
    setSelectedBooking(booking)
    setActiveModal('message')
  }

  const handleEditBooking = (booking: Booking) => {
    setSelectedBooking(booking)
    setActiveModal('edit')
  }


  const handleDeleteBooking = async (bookingId: number) => {
    // Close confirmation dialog immediately
    setDeleteConfirmOpen(null)
    
    // Optimistically remove the booking from UI immediately
    const originalBookings = [...localBookings]
    setLocalBookings(prev => prev.filter(b => b.id !== bookingId))
    
    // Show success toast immediately for better UX
    setToast({
      message: 'Booking deleted successfully',
      type: 'success'
    })
    
    // Clear toast after 3 seconds
    setTimeout(() => setToast(null), 3000)
    
    try {
      const response = await authenticatedFetch(`/api/bookings/${bookingId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        // If the API call fails, restore the booking to the list
        setLocalBookings(originalBookings)
        throw new Error('Failed to delete booking')
      }
      
      // API succeeded - the booking is already removed from UI due to optimistic update
      // Real-time update will handle any additional sync needed
    } catch (error) {
      console.error('Error deleting booking:', error)
      
      // Restore the booking if the API call failed
      setLocalBookings(originalBookings)
      
      // Show error toast
      setToast({
        message: 'Failed to delete booking',
        type: 'error'
      })
      
      // Clear toast after 3 seconds
      setTimeout(() => setToast(null), 3000)
    }
  }

  const handleRescheduleBooking = (booking: Booking) => {
    setSelectedBooking(booking)
    setActiveModal('reschedule')
  }

  const handleSendReminder = async (bookingId: number) => {
    try {
      const response = await authenticatedFetch(`/api/bookings/${bookingId}/remind`, {
        method: 'POST',
      })

      if (!response.ok) {
        throw new Error('Failed to send reminder')
      }

      // Real-time update will handle the state change
      // Show success toast
      setToast({
        message: 'Reminder sent successfully',
        type: 'success'
      })
      
      // Clear toast after 3 seconds
      setTimeout(() => setToast(null), 3000)
    } catch (error) {
      console.error('Error sending reminder:', error)
      
      // Show error toast
      setToast({
        message: 'Failed to send reminder',
        type: 'error'
      })
      
      // Clear toast after 3 seconds
      setTimeout(() => setToast(null), 3000)
    }
  }

  const handleMarkNoShow = async (bookingId: number) => {
    try {
      const response = await authenticatedFetch(`/api/bookings/${bookingId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'NO_SHOW'
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to mark as no-show')
      }

      // Real-time update will handle the state change
      // Show success toast
      setToast({
        message: 'Booking marked as no-show',
        type: 'success'
      })
      
      // Clear toast after 3 seconds
      setTimeout(() => setToast(null), 3000)
    } catch (error) {
      console.error('Error marking as no-show:', error)
      
      // Show error toast
      setToast({
        message: 'Failed to mark as no-show',
        type: 'error'
      })
      
      // Clear toast after 3 seconds
      setTimeout(() => setToast(null), 3000)
    }
  }

  const handleDuplicateBooking = (booking: Booking) => {
    setSelectedBooking(booking)
    setActiveModal('duplicate')
  }

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/login")
      return
    }

    if (!isLoading && user && !user.businessSetupComplete) {
      router.push("/admin/setup")
      return
    }
  }, [user, isLoading, router])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground">Redirecting to login...</p>
        </div>
      </div>
    )
  }

  if (!user.businessSetupComplete) {
    return null
  }
  return (
    <div className="p-6 space-y-6">
      {/* Welcome Header */}
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Welcome back, {user.name}!</h2>
          <p className="text-muted-foreground">Here's what's happening with your restaurant today</p>
        </div>
        <div className="flex items-center space-x-2">
          <ConnectionStatusCompact
            isConnected={isConnected}
            status={status}
            quality={null}
            onManualReconnect={manualReconnect}
          />
          <span className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </span>
        </div>
      </div>

      {/* Stats Grid - Booking Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Bookings</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{localBookings.length}</div>
            <p className="text-xs text-muted-foreground">
              All-time reservations
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Bookings</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {localBookings.filter(booking => {
                const bookingDate = new Date(booking.startTime).toDateString()
                const today = new Date().toDateString()
                return bookingDate === today
              }).length}
            </div>
            <p className="text-xs text-muted-foreground">
              {localBookings.filter(booking => {
                const bookingDate = new Date(booking.startTime).toDateString()
                const today = new Date().toDateString()
                return bookingDate === today && booking.status === 'CONFIRMED'
              }).length} confirmed, {localBookings.filter(booking => {
                const bookingDate = new Date(booking.startTime).toDateString()
                const today = new Date().toDateString()
                return bookingDate === today && booking.status === 'PENDING'
              }).length} pending
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Canceled Bookings</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {localBookings.filter(booking => {
                const bookingDate = new Date(booking.startTime)
                const thisMonth = new Date().getMonth()
                const thisYear = new Date().getFullYear()
                return booking.status === 'CANCELLED' &&
                       bookingDate.getMonth() === thisMonth &&
                       bookingDate.getFullYear() === thisYear
              }).length}
            </div>
            <p className="text-xs text-muted-foreground">
              This month
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Bookings Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              All Bookings
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm">
                <Search className="h-4 w-4 mr-2" />
                Search
              </Button>
              <Button variant="outline" size="sm">
                <Filter className="h-4 w-4 mr-2" />
                Filter
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Desktop Table */}
          <div className="hidden lg:block">
            <table className="w-full table-fixed">
              <thead>
                <tr className="border-b">
                  <th className="text-left px-3 py-2 font-medium w-[200px]">Customer</th>
                  <th className="text-left px-3 py-2 font-medium w-[80px]">Guests</th>
                  <th className="text-left px-3 py-2 font-medium w-[100px]">Date</th>
                  <th className="text-left px-3 py-2 font-medium w-[120px]">Time</th>
                  <th className="text-left px-3 py-2 font-medium w-[100px]">Status</th>
                  <th className="text-left px-3 py-2 font-medium w-[80px]">Message</th>
                  <th className="text-left px-3 py-2 font-medium w-[200px]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {localBookings.map((booking) => (
                  <tr key={booking.id} className="border-b hover:bg-muted/50">
                    <td className="px-3 py-2">
                      <div className="truncate">
                        <div className="font-medium text-sm truncate">{escapeHtml(booking.customerName)}</div>
                        <div className="text-xs text-muted-foreground truncate">{escapeHtml(booking.customerEmail)}</div>
                        {booking.customerPhone && (
                          <div className="text-xs text-muted-foreground truncate">{escapeHtml(booking.customerPhone)}</div>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3 text-muted-foreground" />
                        <span className="text-sm">{booking.peopleCount}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className="text-sm">{format(new Date(booking.startTime), 'MMM dd')}</span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1 text-sm">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        <span>{format(new Date(booking.startTime), 'HH:mm')} - {format(new Date(booking.endTime), 'HH:mm')}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      {getStatusBadge(booking.status)}
                    </td>
                    <td className="px-3 py-2">
                      {booking.notes ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleMessage(booking)}
                          className="h-8 w-8 p-0 text-primary hover:text-primary/90 hover:bg-primary/10"
                        >
                          <MessageSquare className="h-4 w-4" />
                        </Button>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        {booking.status === 'PENDING' ? (
                          <>
                            <Button
                              size="sm"
                              onClick={() => handleAcceptBooking(booking.id)}
                              className="h-8 px-3 text-xs"
                            >
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleCancelBooking(booking.id)}
                              className="h-8 px-3 text-xs"
                            >
                              <XCircle className="h-3 w-3 mr-1" />
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleViewDetails(booking)}
                              className="h-8 px-3 text-xs"
                            >
                              <Eye className="h-3 w-3 mr-1" />
                              Details
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 px-3 text-xs"
                                >
                                  <Settings className="h-3 w-3 mr-1" />
                                  Manage
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleMessage(booking)}>
                                  <MessageSquare className="h-4 w-4 mr-2" />
                                  View Message
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => handleViewDetails(booking)}>
                                  <Eye className="h-4 w-4 mr-2" />
                                  View Details
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleEditBooking(booking)}>
                                  <Edit className="h-4 w-4 mr-2" />
                                  Edit Booking
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDuplicateBooking(booking)}>
                                  <Copy className="h-4 w-4 mr-2" />
                                  Duplicate
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleMarkNoShow(booking.id)}>
                                  <UserX className="h-4 w-4 mr-2" />
                                  Mark No-Show
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => setDeleteConfirmOpen(booking.id)}
                                  className="text-destructive"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Delete Booking
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="lg:hidden space-y-4">
            {localBookings.map((booking) => (
              <Card key={booking.id} className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-lg">{escapeHtml(booking.customerName)}</h3>
                    <p className="text-sm text-muted-foreground">{escapeHtml(booking.customerEmail)}</p>
                  </div>
                  {getStatusBadge(booking.status)}
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm mb-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span>{booking.peopleCount} guests</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>{format(new Date(booking.startTime), 'MMM dd')}</span>
                  </div>
                  <div className="flex items-center gap-2 col-span-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span>{format(new Date(booking.startTime), 'HH:mm')} - {format(new Date(booking.endTime), 'HH:mm')}</span>
                  </div>
                </div>

                {booking.notes && (
                  <div className="mb-3">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleMessage(booking)}
                      className="text-primary hover:text-primary/90 hover:bg-primary/10"
                    >
                      <MessageSquare className="h-4 w-4 mr-2" />
                      View Message
                    </Button>
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  {booking.status === 'PENDING' ? (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleAcceptBooking(booking.id)}
                        className="flex-1 h-9"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleCancelBooking(booking.id)}
                        className="flex-1 h-9"
                      >
                        <XCircle className="h-4 w-4 mr-2" />
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleViewDetails(booking)}
                        className="flex-1 h-9"
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        Details
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 h-9"
                          >
                            <Settings className="h-4 w-4 mr-2" />
                            Manage
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem onClick={() => handleMessage(booking)}>
                            <MessageSquare className="h-4 w-4 mr-2" />
                            View Message
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleViewDetails(booking)}>
                            <Eye className="h-4 w-4 mr-2" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEditBooking(booking)}>
                            <Edit className="h-4 w-4 mr-2" />
                            Edit Booking
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDuplicateBooking(booking)}>
                            <Copy className="h-4 w-4 mr-2" />
                            Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleMarkNoShow(booking.id)}>
                            <UserX className="h-4 w-4 mr-2" />
                            Mark No-Show
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setDeleteConfirmOpen(booking.id)}
                            className="text-destructive"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete Booking
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Only render the active modal to prevent overlapping */}
      {activeModal === 'details' && (
        <BookingDetailsModal
          booking={selectedBooking}
          isOpen={true}
          onClose={() => {
            setActiveModal(null)
            setSelectedBooking(null)
          }}
        />
      )}

      {activeModal === 'message' && (
        <MessageModal
          booking={selectedBooking}
          isOpen={true}
          onClose={() => {
            setActiveModal(null)
            setSelectedBooking(null)
          }}
        />
      )}

      {activeModal === 'edit' && (
        <EditBookingModal
          booking={selectedBooking}
          isOpen={true}
          onClose={() => {
            setActiveModal(null)
            setSelectedBooking(null)
          }}
          onSave={(updatedBooking) => {
            // Update local state
            setLocalBookings(prev => prev.map(booking =>
              booking.id === updatedBooking.id ? { ...booking, ...updatedBooking } as Booking : booking
            ))
            
            // Close modal
            setActiveModal(null)
            setSelectedBooking(null)
          }}
        />
      )}

      {activeModal === 'reschedule' && (
        <RescheduleBookingModal
          booking={selectedBooking}
          isOpen={true}
          onClose={() => {
            setActiveModal(null)
            setSelectedBooking(null)
          }}
          onSave={(updatedBooking) => {
            // Update local state
            setLocalBookings(prev => prev.map(booking =>
              booking.id === updatedBooking.id ? { ...booking, ...updatedBooking } as Booking : booking
            ))
            
            // Close modal
            setActiveModal(null)
            setSelectedBooking(null)
          }}
        />
      )}

      {activeModal === 'duplicate' && (
        <DuplicateBookingModal
          booking={selectedBooking}
          isOpen={true}
          onClose={() => {
            setActiveModal(null)
            setSelectedBooking(null)
          }}
          onSave={(newBooking) => {
            // Add new booking to local state
            setLocalBookings(prev => [...prev, newBooking as Booking])
            
            // Close modal
            setActiveModal(null)
            setSelectedBooking(null)
          }}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card rounded-lg p-6 max-w-md w-full mx-4 border">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Delete Booking</h3>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setDeleteConfirmOpen(null)}
              >
                ×
              </Button>
            </div>
            <div className="mb-4">
              <p className="text-sm text-muted-foreground">
                Are you sure you want to delete this booking? This action cannot be undone.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setDeleteConfirmOpen(null)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => handleDeleteBooking(deleteConfirmOpen)}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}