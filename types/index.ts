/**
 * Business Type Definitions
 */

export type BusinessType = 'RESTAURANT' | 'VEHICLE_RENTAL' | 'BOAT_RENTAL' | 'MEETING'

export type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'DECLINED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW'

export type EmailType =
  | 'BOOKING_CONFIRMATION'
  | 'OWNER_NOTIFICATION'
  | 'REMINDER_CLIENT'
  | 'CANCELLATION_CLIENT'
  | 'CANCELLATION_OWNER'
  | 'CONFIRMATION_CLIENT'

export type EmailStatus = 'PENDING' | 'SENT' | 'FAILED' | 'FAILED_PERMANENT'

export type UserRole = 'BUSINESS_OWNER' | 'ADMIN' | 'SUPPORT'

/**
 * Business Configuration Types
 */

export interface BusinessCapacitySettings {
  maxReservations: number
  maxPeople: number
}

export interface BusinessOperatingHours {
  monday: DayOperatingHours
  tuesday: DayOperatingHours
  wednesday: DayOperatingHours
  thursday: DayOperatingHours
  friday: DayOperatingHours
  saturday: DayOperatingHours
  sunday: DayOperatingHours
}

export interface DayOperatingHours {
  open: string | null // HH:MM format
  close: string | null // HH:MM format
  closed: boolean
}

export interface BusinessReminderSettings {
  reminderHours: number // Hours before booking to send reminder
  gracePeriodMinutes: number // Minutes past booking time to consider no-show
}

export interface BusinessBookingSettings {
  slotDurationMinutes: number // Duration of each booking slot
  advanceBookingDays: number // Max days in advance for booking
  minPartySize: number // Minimum party size
  maxPartySize: number // Maximum party size
  autoConfirm: boolean // Automatically confirm bookings
}

export interface BusinessUISettings {
  primaryColor: string
  logoUrl?: string
  bannerUrl?: string
  theme: 'light' | 'dark' | 'auto'
}

/**
 * Database Entity Types
 */

export interface Business {
  id: number
  name: string
  businessType: BusinessType
  timezone: string // IANA timezone
  contactEmail: string
  contactPhone?: string
  description?: string
  address?: string
  website?: string
  settingsCapacityJson: BusinessCapacitySettings
  settingsHoursJson: BusinessOperatingHours
  settingsRemindersJson: BusinessReminderSettings
  settingsBookingJson: BusinessBookingSettings
  settingsUiJson: BusinessUISettings
  createdAt: Date
  updatedAt: Date
}

export interface Booking {
  id: number
  businessId: number
  startTime: Date // UTC
  endTime: Date // UTC
  peopleCount: number
  customerName: string
  customerEmail: string
  customerPhone?: string
  clientDataJson: Record<string, any>
  status: BookingStatus
  reminderSent: boolean
  notes?: string
  createdAt: Date
  updatedAt: Date
  cancelledAt?: Date
  completedAt?: Date
  business?: Business
  emailLogs?: EmailLog[]
}

export interface EmailLog {
  id: number
  bookingId: number
  emailType: EmailType
  recipientEmail: string
  recipientName?: string
  subject: string
  bodyHtml: string
  bodyText?: string
  status: EmailStatus
  attemptCount: number
  providerMessageId?: string
  providerResponse?: Record<string, any>
  createdAt: Date
  lastAttemptAt?: Date
  sentAt?: Date
  failedAt?: Date
  booking?: Booking
}

export interface User {
  id: number
  email: string
  name?: string
  role: UserRole
  avatarUrl?: string
  phone?: string
  emailVerified: boolean
  emailVerificationToken?: string
  emailVerifiedAt?: Date
  active: boolean
  lastLoginAt?: Date
  createdAt: Date
  updatedAt: Date
}

/**
 * API Request/Response Types
 */

export interface CreateBookingRequest {
  businessId: number
  startTime: string // ISO datetime
  peopleCount: number
  customerName: string
  customerEmail: string
  customerPhone?: string
  clientData?: Record<string, any>
}

export interface CreateBookingResponse {
  success: boolean
  data?: {
    bookingId: number
    status: BookingStatus
    estimatedConfirmationTime?: string
  }
  error?: string
  message?: string
}

export interface BookingAvailabilityRequest {
  businessId: number
  date: string // YYYY-MM-DD
  partySize?: number
}

export interface TimeSlot {
  time: string // HH:MM
  availableReservations: number
  availablePeople: number
  isAvailable: boolean
  reason?: string
}

export interface BookingAvailabilityResponse {
  success: boolean
  data?: {
    businessId: number
    date: string
    timezone: string
    operatingHours: {
      open: string
      close: string
    }
    availableSlots: TimeSlot[]
    unavailableSlots: TimeSlot[]
  }
  error?: string
}

export interface BookingListRequest {
  businessId?: number
  status?: BookingStatus
  startDate?: string
  endDate?: string
  page?: number
  limit?: number
}

export interface BookingListResponse {
  success: boolean
  data?: {
    bookings: Booking[]
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }
  error?: string
}

/**
 * Authentication Types
 */

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  email: string
  password: string
  name: string
  businessType: BusinessType
}

export interface AuthSession {
  user: {
    id: number
    email: string
    name?: string
    role: UserRole
  }
  expires: string
}

/**
 * Analytics Types
 */

export interface BookingAnalytics {
  totalBookings: number
  confirmedBookings: number
  pendingBookings: number
  cancelledBookings: number
  completedBookings: number
  noShowBookings: number
  conversionRate: number
  avgPartySize: number
  totalCustomers: number
}

export interface EmailAnalytics {
  emailsSent: number
  emailsDelivered: number
  deliveryRate: number
  failedEmails: number
  avgAttemptsPerEmail: number
}

export interface DashboardAnalytics {
  summary: BookingAnalytics
  timeAnalytics: {
    peakHours: string[]
    peakDays: string[]
    busiestDate: string
  }
  emailAnalytics: EmailAnalytics
}

/**
 * Component Props Types
 */

export interface BookingTableProps {
  bookings: Booking[]
  onApprove?: (bookingId: number) => void
  onDecline?: (bookingId: number) => void
  onCancel?: (bookingId: number) => void
  loading?: boolean
}

export interface StatusBadgeProps {
  status: BookingStatus
  className?: string
}

export interface CapacityIndicatorProps {
  used: number
  total: number
  type: 'reservations' | 'people'
  className?: string
}

/**
 * Form Types
 */

export interface BookingFormData {
  businessId: number
  date: string
  time: string
  peopleCount: number
  customerName: string
  customerEmail: string
  customerPhone?: string
  specialRequests?: string
}

export interface BusinessSettingsFormData {
  name: string
  description?: string
  timezone: string
  contactEmail: string
  contactPhone?: string
  settingsCapacity: BusinessCapacitySettings
  settingsHours: BusinessOperatingHours
  settingsBooking: BusinessBookingSettings
}

/**
 * Utility Types
 */

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P]
}

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>

export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>

/**
 * Error Types
 */

export interface ApiError {
  code: string
  message: string
  details?: Record<string, any>
  timestamp: string
}

export interface ValidationError {
  field: string
  message: string
  value?: any
}