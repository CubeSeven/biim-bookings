import { z } from 'zod'
import { BookingStatus, BusinessType, UserRole } from '@/types'

// Common validation schemas for the application

// Booking validation
export const bookingCreateSchema = z.object({
  businessId: z.number().positive('Business ID must be positive'),
  startTime: z.string().datetime('Valid ISO datetime required'),
  peopleCount: z.number().min(1, 'Must have at least 1 person').max(20, 'Maximum 20 people allowed'),
  customerName: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name must be less than 100 characters'),
  customerEmail: z.string().email('Valid email address required'),
  customerPhone: z.string().optional(),
  specialRequests: z.string().max(500, 'Special requests must be less than 500 characters').optional(),
  clientData: z.record(z.string(), z.any()).optional(),
})

export const bookingUpdateSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'DECLINED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
  notes: z.string().max(1000, 'Notes must be less than 1000 characters').optional(),
  cancellationReason: z.string().max(500, 'Cancellation reason must be less than 500 characters').optional(),
})

export const bookingStatusUpdateSchema = z.object({
  status: z.enum(['CONFIRMED', 'DECLINED', 'COMPLETED', 'CANCELLED']),
  notes: z.string().max(1000, 'Notes must be less than 1000 characters').optional(),
})

export const bookingListSchema = z.object({
  businessId: z.number().optional(),
  status: z.enum(['PENDING', 'CONFIRMED', 'DECLINED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
})

// Business validation
export const businessCreateSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name must be less than 100 characters'),
  businessType: z.enum(['RESTAURANT', 'VEHICLE_RENTAL', 'BOAT_RENTAL', 'MEETING']),
  timezone: z.string().min(1, 'Timezone is required'),
  contactEmail: z.string().email('Valid email address required'),
  contactPhone: z.string().optional(),
  description: z.string().max(500, 'Description must be less than 500 characters').optional(),
  address: z.string().max(200, 'Address must be less than 200 characters').optional(),
  website: z.string().url('Invalid URL').optional().or(z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]\.[a-zA-Z]{2,}$/, 'Invalid domain')).optional().or(z.literal('')).optional(),
})

export const businessUpdateSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name must be less than 100 characters').optional(),
  description: z.string().max(500, 'Description must be less than 500 characters').optional(),
  timezone: z.string().min(1, 'Timezone is required').optional(),
  contactEmail: z.string().email('Valid email address required').optional(),
  contactPhone: z.string().optional(),
  address: z.string().max(200, 'Address must be less than 200 characters').optional(),
  website: z.string().url('Invalid URL').optional().or(z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]\.[a-zA-Z]{2,}$/, 'Invalid domain')).optional().or(z.literal('')).optional(),
  settingsCapacityJson: z.object({
    maxReservations: z.number().min(1).max(100),
    maxPeople: z.number().min(1).max(500),
  }).optional(),
  settingsHoursJson: z.object({
    monday: z.object({
      open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      closed: z.boolean().optional(),
    }),
    tuesday: z.object({
      open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      closed: z.boolean().optional(),
    }),
    wednesday: z.object({
      open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      closed: z.boolean().optional(),
    }),
    thursday: z.object({
      open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      closed: z.boolean().optional(),
    }),
    friday: z.object({
      open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      closed: z.boolean().optional(),
    }),
    saturday: z.object({
      open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      closed: z.boolean().optional(),
    }),
    sunday: z.object({
      open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM').optional(),
      closed: z.boolean().optional(),
    }),
  }).optional(),
  settingsRemindersJson: z.object({
    reminderHours: z.number().min(1).max(168).default(4),
    gracePeriodMinutes: z.number().min(5).max(120).default(15),
  }).optional(),
  settingsBookingJson: z.object({
    slotDurationMinutes: z.number().min(15).max(480).default(90),
    advanceBookingDays: z.number().min(1).max(365).default(30),
    minPartySize: z.number().min(1).max(50).default(1),
    maxPartySize: z.number().min(1).max(50).default(20),
    autoConfirm: z.boolean().default(false),
  }).optional(),
  settingsUiJson: z.object({
    primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color').optional(),
    theme: z.enum(['light', 'dark', 'auto']).default('auto'),
  }).optional(),
})

export const businessHoursSchema = z.object({
  monday: z.object({
    open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    closed: z.boolean(),
  }),
  tuesday: z.object({
    open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    closed: z.boolean(),
  }),
  wednesday: z.object({
    open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    closed: z.boolean(),
  }),
  thursday: z.object({
    open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    closed: z.boolean(),
  }),
  friday: z.object({
    open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    closed: z.boolean(),
  }),
  saturday: z.object({
    open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    closed: z.boolean(),
  }),
  sunday: z.object({
    open: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    close: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format HH:MM'),
    closed: z.boolean(),
  }),
})

export const capacitySettingsSchema = z.object({
  maxReservations: z.number().min(1).max(100, 'Must be between 1 and 100'),
  maxPeople: z.number().min(1).max(500, 'Must be between 1 and 500'),
})

export const reminderSettingsSchema = z.object({
  reminderHours: z.number().min(1).max(168, 'Must be between 1 and 168 hours'),
  gracePeriodMinutes: z.number().min(5).max(120, 'Must be between 5 and 120 minutes'),
})

export const bookingSettingsSchema = z.object({
  slotDurationMinutes: z.number().min(15).max(480, 'Must be between 15 and 480 minutes'),
  advanceBookingDays: z.number().min(1).max(365, 'Must be between 1 and 365 days'),
  minPartySize: z.number().min(1).max(50, 'Must be between 1 and 50 people'),
  maxPartySize: z.number().min(1).max(50, 'Must be between 1 and 50 people'),
  autoConfirm: z.boolean(),
})

export const uiSettingsSchema = z.object({
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  theme: z.enum(['light', 'dark', 'auto']),
})

// User validation
export const userRegisterSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  businessType: z.enum(['RESTAURANT', 'VEHICLE_RENTAL', 'BOAT_RENTAL', 'MEETING']).optional(),
})

export const userLoginSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(1, 'Password is required'),
})

export const userUpdateSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100).optional(),
  phone: z.string().optional(),
})

export const emailSettingsSchema = z.object({
  apiKey: z.string().min(1, 'API key required'),
  fromEmail: z.string().email('Valid from email required'),
})

export const emailLogSchema = z.object({
  recipientEmail: z.string().email('Valid recipient email'),
  subject: z.string().min(1, 'Subject is required'),
  bodyHtml: z.string().min(1, 'HTML body is required'),
})

export const paginationSchema = z.object({
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
  sortBy: z.enum(['createdAt', 'startTime', 'customerName']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

export const searchSchema = z.object({
  query: z.string().min(1, 'Search query must be at least 1 character'),
  businessId: z.number().positive('Business ID must be positive').optional(),
  status: z.enum(['PENDING', 'CONFIRMED', 'DECLINED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
})