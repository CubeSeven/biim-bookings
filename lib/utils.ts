import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Format date for display
 */
export function formatDate(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return dateObj.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

/**
 * Format time for display
 */
export function formatTime(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return dateObj.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

/**
 * Format datetime for display
 */
export function formatDateTime(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return `${formatDate(dateObj)} at ${formatTime(dateObj)}`
}

/**
 * Generate time slots for a business day
 */
export function generateTimeSlots(
  openTime: string,
  closeTime: string,
  slotDurationMinutes: number = 90
): string[] {
  const slots: string[] = []
  const [openHour, openMin] = openTime.split(':').map(Number)
  const [closeHour, closeMin] = closeTime.split(':').map(Number)

  const currentTime = new Date()
  currentTime.setHours(openHour, openMin, 0, 0)

  const closeTimeDate = new Date()
  closeTimeDate.setHours(closeHour, closeMin, 0, 0)

  while (currentTime < closeTimeDate) {
    const hours = currentTime.getHours().toString().padStart(2, '0')
    const minutes = currentTime.getMinutes().toString().padStart(2, '0')
    slots.push(`${hours}:${minutes}`)

    currentTime.setMinutes(currentTime.getMinutes() + slotDurationMinutes)
  }

  return slots
}

/**
 * Calculate booking end time
 */
export function calculateEndTime(
  startTime: Date,
  slotDurationMinutes: number = 90
): Date {
  const endTime = new Date(startTime)
  endTime.setMinutes(endTime.getMinutes() + slotDurationMinutes)
  return endTime
}

/**
 * Check if a date is in the past
 */
export function isPast(date: Date | string): boolean {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return dateObj < new Date()
}

/**
 * Check if a date is today
 */
export function isToday(date: Date | string): boolean {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  const today = new Date()
  return dateObj.toDateString() === today.toDateString()
}

/**
 * Calculate days until a date
 */
export function daysUntil(date: Date | string): number {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  dateObj.setHours(0, 0, 0, 0)

  const diffTime = dateObj.getTime() - today.getTime()
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}

/**
 * Generate a unique ID
 */
export function generateId(): string {
  return Math.random().toString(36).substr(2, 9)
}

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

/**
 * Format phone number
 */
export function formatPhoneNumber(phone: string): string {
  // Remove all non-digit characters
  const cleaned = phone.replace(/\D/g, '')

  // Check if it's a valid US phone number
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`
  } else if (cleaned.length === 11 && cleaned.startsWith('1')) {
    return `+1 (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7)}`
  }

  return phone // Return original if format doesn't match
}

/**
 * Capitalize first letter of each word
 */
export function capitalizeWords(str: string): string {
  return str
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/**
 * Truncate text to specified length
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength - 3) + '...'
}

/**
 * Debounce function
 */
export function debounce<T extends (...args: any[]) => void>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null

  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

/**
 * Format currency
 */
export function formatCurrency(amount: number, currency: string = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amount)
}

/**
 * Calculate percentage
 */
export function calculatePercentage(value: number, total: number): number {
  if (total === 0) return 0
  return Math.round((value / total) * 100)
}

/**
 * Get status color class
 */
export function getStatusColor(status: string): string {
  const statusColors: Record<string, string> = {
    PENDING: 'status-pending',
    CONFIRMED: 'status-confirmed',
    DECLINED: 'status-declined',
    CANCELLED: 'status-cancelled',
    COMPLETED: 'status-completed',
    NO_SHOW: 'status-no-show',
  }

  return statusColors[status] || ''
}

/**
 * Convert UTC date to local timezone
 */
export function utcToLocal(date: Date | string, timezone: string): Date {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return new Date(dateObj.toLocaleString("en-US", { timeZone: timezone }))
}

/**
 * Convert local date to UTC
 */
export function localToUtc(date: Date, timezone: string): Date {
  const localString = date.toLocaleString('en-US', { timeZone: 'UTC' })
  return new Date(localString)
}

/**
 * Check if business is open at a specific time
 */
export function isBusinessOpen(
  date: Date,
  operatingHours: Record<string, { open: string | null; close: string | null; closed: boolean }>
): boolean {
  const dayOfWeek = date.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
  const hours = operatingHours[dayOfWeek]

  if (!hours || hours.closed || !hours.open || !hours.close) {
    return false
  }

  const currentTime = date.toTimeString().slice(0, 5) // HH:MM format
  return currentTime >= hours.open && currentTime <= hours.close
}