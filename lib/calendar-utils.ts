import { format, addDays, startOfWeek, addWeeks, subWeeks, isSameDay, isToday, isPast } from 'date-fns'

export interface CalendarDay {
  date: Date
  isCurrentMonth: boolean
  isToday: boolean
  isPast: boolean
  isSelected: boolean
  bookings?: number
  isFullyBooked?: boolean
}

export interface WeekView {
  days: CalendarDay[]
  startDate: Date
  endDate: Date
}

// Generate calendar days for a month view
export function generateCalendarDays(
  currentMonth: Date,
  selectedDate?: Date,
  bookingsByDate?: Map<string, number>
): CalendarDay[] {
  const year = currentMonth.getFullYear()
  const month = currentMonth.getMonth()
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const startDate = startOfWeek(firstDay, { weekStartsOn: 1 }) // Start week on Monday

  const days: CalendarDay[] = []
  const today = new Date()

  // Generate 42 days (6 weeks) to cover all possibilities
  for (let i = 0; i < 42; i++) {
    const date = addDays(startDate, i)
    const dateString = format(date, 'yyyy-MM-dd')
    const bookingCount = bookingsByDate?.get(dateString) || 0

    const dayData: CalendarDay = {
      date,
      isCurrentMonth: date.getMonth() === month,
      isToday: isToday(date),
      isPast: isPast(date) && !isToday(date),
      isSelected: selectedDate ? isSameDay(date, selectedDate) : false,
      bookings: bookingCount,
      isFullyBooked: bookingCount >= 20, // Assuming max 20 reservations
    }

    // Stop generating if we've gone past the end of the month
    if (dayData.date > lastDay && i > 35) {
      break
    }

    days.push(dayData)
  }

  return days
}

// Generate week view data
export function generateWeekView(currentDate: Date): WeekView {
  const startDate = startOfWeek(currentDate, { weekStartsOn: 1 })
  const endDate = addDays(startDate, 6)
  const days: CalendarDay[] = []

  for (let i = 0; i < 7; i++) {
    const date = addDays(startDate, i)
    days.push({
      date,
      isCurrentMonth: true,
      isToday: isToday(date),
      isPast: isPast(date) && !isToday(date),
      isSelected: false,
      bookings: 0,
      isFullyBooked: false,
    })
  }

  return {
    days,
    startDate,
    endDate,
  }
}

// Navigate to previous/next week
export function navigateWeek(currentDate: Date, direction: 'prev' | 'next'): Date {
  return direction === 'prev'
    ? subWeeks(currentDate, 1)
    : addWeeks(currentDate, 1)
}

// Navigate to previous/next month
export function navigateMonth(currentDate: Date, direction: 'prev' | 'next'): Date {
  const newDate = new Date(currentDate)
  if (direction === 'prev') {
    newDate.setMonth(newDate.getMonth() - 1)
  } else {
    newDate.setMonth(newDate.getMonth() + 1)
  }
  return newDate
}

// Generate time slots for a day
export interface TimeSlot {
  id: string
  startTime: Date
  endTime: Date
  timeString: string
  available: boolean
  currentReservations: number
  maxReservations: number
  currentPeople: number
  maxPeople: number
  remainingReservations: number
  remainingPeople: number
  status: 'available' | 'limited' | 'full'
}

export function generateTimeSlots(
  date: Date,
  businessHours: {
    open: string
    close: string
    closed?: boolean
  },
  slotDurationMinutes: number,
  currentBookings: Array<{
    startTime: Date
    endTime: Date
    peopleCount: number
    status: string
  }>,
  maxReservations: number,
  maxPeople: number
): TimeSlot[] {
  if (businessHours.closed) {
    return []
  }

  const slots: TimeSlot[] = []
  const [openHour, openMinute] = businessHours.open.split(':').map(Number)
  const [closeHour, closeMinute] = businessHours.close.split(':').map(Number)

  const dayStart = new Date(date)
  dayStart.setHours(openHour, openMinute, 0, 0)

  const dayEnd = new Date(date)
  dayEnd.setHours(closeHour, closeMinute, 0, 0)

  let currentSlotStart = new Date(dayStart)

  while (currentSlotStart < dayEnd) {
    const currentSlotEnd = new Date(currentSlotStart)
    currentSlotEnd.setMinutes(currentSlotEnd.getMinutes() + slotDurationMinutes)

    // Don't create slots that extend beyond closing time
    if (currentSlotEnd > dayEnd) {
      break
    }

    // Count bookings that overlap with this slot
    const overlappingBookings = currentBookings.filter(booking => {
      if (booking.status === 'CANCELLED') return false

      return (
        (booking.startTime >= currentSlotStart && booking.startTime < currentSlotEnd) ||
        (booking.endTime > currentSlotStart && booking.endTime <= currentSlotEnd) ||
        (booking.startTime <= currentSlotStart && booking.endTime >= currentSlotEnd)
      )
    })

    const currentReservations = overlappingBookings.length
    const currentPeople = overlappingBookings.reduce((sum, booking) => sum + booking.peopleCount, 0)
    const remainingReservations = maxReservations - currentReservations
    const remainingPeople = maxPeople - currentPeople

    let status: TimeSlot['status'] = 'available'
    const available = remainingReservations > 0 && remainingPeople > 0

    if (!available) {
      status = 'full'
    } else if (remainingReservations <= 2 || remainingPeople <= 5) {
      status = 'limited'
    }

    slots.push({
      id: currentSlotStart.toISOString(),
      startTime: new Date(currentSlotStart),
      endTime: new Date(currentSlotEnd),
      timeString: format(currentSlotStart, 'HH:mm'),
      available,
      currentReservations,
      maxReservations,
      currentPeople,
      maxPeople,
      remainingReservations,
      remainingPeople,
      status,
    })

    currentSlotStart = new Date(currentSlotEnd)
  }

  return slots
}

// Format date ranges for display
export function formatDateRange(startDate: Date, endDate: Date): string {
  if (isSameDay(startDate, endDate)) {
    return format(startDate, 'EEEE, MMMM d, yyyy')
  }

  const startMonth = format(startDate, 'MMM')
  const endMonth = format(endDate, 'MMM')

  if (startMonth === endMonth) {
    return `${format(startDate, 'MMM d')} - ${format(endDate, 'd, yyyy')}`
  }

  return `${format(startDate, 'MMM d')} - ${format(endDate, 'MMM d, yyyy')}`
}

// Get booking status color
export function getBookingStatusColor(status: string): string {
  switch (status) {
    case 'CONFIRMED':
      return 'text-green-600 bg-green-100'
    case 'PENDING':
      return 'text-yellow-600 bg-yellow-100'
    case 'CANCELLED':
      return 'text-red-600 bg-red-100'
    case 'COMPLETED':
      return 'text-blue-600 bg-blue-100'
    default:
      return 'text-gray-600 bg-gray-100'
  }
}

// Get time slot status color
export function getTimeSlotColor(status: TimeSlot['status']): string {
  switch (status) {
    case 'available':
      return 'bg-green-50 border-green-200 hover:bg-green-100'
    case 'limited':
      return 'bg-yellow-50 border-yellow-200 hover:bg-yellow-100'
    case 'full':
      return 'bg-red-50 border-red-200 opacity-75'
    default:
      return 'bg-gray-50 border-gray-200'
  }
}

// Check if a date is business day
export function isBusinessDay(date: Date, businessHours: any): boolean {
  const dayOfWeek = format(date, 'EEEE').toLowerCase()
  const dayHours = businessHours?.[dayOfWeek]
  return !dayHours?.closed
}

// Get next available time slot
export function getNextAvailableSlot(
  date: Date,
  timeSlots: TimeSlot[]
): TimeSlot | null {
  return timeSlots.find(slot => slot.available) || null
}

// Validate booking request
export function validateBookingRequest(
  startTime: Date,
  endTime: Date,
  partySize: number,
  businessSettings: any
): { isValid: boolean; error?: string } {
  // Check if start time is before end time
  if (startTime >= endTime) {
    return { isValid: false, error: 'Start time must be before end time' }
  }

  // Check if booking is in the past
  if (startTime < new Date()) {
    return { isValid: false, error: 'Cannot book in the past' }
  }

  // Check advance booking limit
  const maxAdvanceDays = businessSettings?.settingsBookingJson?.advanceBookingDays || 30
  const maxAdvanceDate = new Date()
  maxAdvanceDate.setDate(maxAdvanceDate.getDate() + maxAdvanceDays)

  if (startTime > maxAdvanceDate) {
    return {
      isValid: false,
      error: `Booking cannot be made more than ${maxAdvanceDays} days in advance`
    }
  }

  // Check party size constraints
  const minPartySize = businessSettings?.settingsBookingJson?.minPartySize || 1
  const maxPartySize = businessSettings?.settingsBookingJson?.maxPartySize || 10

  if (partySize < minPartySize || partySize > maxPartySize) {
    return {
      isValid: false,
      error: `Party size must be between ${minPartySize} and ${maxPartySize}`
    }
  }

  return { isValid: true }
}