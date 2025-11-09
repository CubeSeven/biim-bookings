import { Business } from '@prisma/client'

// Default settings for new businesses
export const defaultBusinessSettings = {
  settingsCapacityJson: {
    maxReservations: 20,
    maxPeople: 50,
  },
  settingsHoursJson: {
    monday: { open: '09:00', close: '22:00', closed: false },
    tuesday: { open: '09:00', close: '22:00', closed: false },
    wednesday: { open: '09:00', close: '22:00', closed: false },
    thursday: { open: '09:00', close: '22:00', closed: false },
    friday: { open: '09:00', close: '22:00', closed: false },
    saturday: { open: '10:00', close: '23:00', closed: false },
    sunday: { open: '10:00', close: '21:00', closed: false },
  },
  settingsRemindersJson: {
    reminderHours: 24,
    gracePeriodMinutes: 15,
  },
  settingsBookingJson: {
    slotDurationMinutes: 90,
    advanceBookingDays: 30,
    minPartySize: 1,
    maxPartySize: 10,
    autoConfirm: false,
  },
  settingsUiJson: {
    primaryColor: '#000000',
    theme: 'auto' as 'light' | 'dark' | 'auto',
  },
}

// Helper to merge business settings with defaults
export function mergeWithDefaults(business: Partial<Business>) {
  return {
    ...business,
    settingsCapacityJson: {
      ...defaultBusinessSettings.settingsCapacityJson,
      ...(business.settingsCapacityJson as any),
    },
    settingsHoursJson: {
      ...defaultBusinessSettings.settingsHoursJson,
      ...(business.settingsHoursJson as any),
    },
    settingsRemindersJson: {
      ...defaultBusinessSettings.settingsRemindersJson,
      ...(business.settingsRemindersJson as any),
    },
    settingsBookingJson: {
      ...defaultBusinessSettings.settingsBookingJson,
      ...(business.settingsBookingJson as any),
    },
    settingsUiJson: {
      ...defaultBusinessSettings.settingsUiJson,
      ...(business.settingsUiJson as any),
    },
  }
}

// Timezone list for restaurant business
export const commonTimezones = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Vancouver',
  'America/Mexico_City',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Rome',
  'Europe/Madrid',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Asia/Dubai',
  'Australia/Sydney',
  'Australia/Melbourne',
]

// Slot duration options for restaurants
export const slotDurationOptions = [
  { value: 60, label: '60 minutes' },
  { value: 90, label: '90 minutes' },
  { value: 120, label: '2 hours' },
  { value: 150, label: '2.5 hours' },
  { value: 180, label: '3 hours' },
]

// Theme options
export const themeOptions = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'auto', label: 'Auto' },
]

// Business type configurations
export const businessTypeConfigs = {
  RESTAURANT: {
    name: 'Restaurant',
    icon: '🍽️',
    defaultSlotDuration: 90,
    defaultCapacity: {
      maxReservations: 20,
      maxPeople: 50,
    },
    features: [
      'Time slot reservations',
      'Party size management',
      'Table allocation',
      'Dining experience optimization',
    ],
  },
  VEHICLE_RENTAL: {
    name: 'Vehicle Rental',
    icon: '🚗',
    defaultSlotDuration: 1440, // 24 hours
    defaultCapacity: {
      maxReservations: 10,
      maxPeople: 1, // Per reservation
    },
    features: [
      'Date range bookings',
      'Vehicle inventory management',
      'Insurance requirements',
      'Pickup/drop-off locations',
    ],
  },
  BOAT_RENTAL: {
    name: 'Boat Rental',
    icon: '⛵',
    defaultSlotDuration: 480, // 8 hours
    defaultCapacity: {
      maxReservations: 5,
      maxPeople: 1, // Per reservation
    },
    features: [
      'Time slot rentals',
      'Marine requirements',
      'Captain services',
      'Safety equipment',
    ],
  },
  MEETING: {
    name: 'Meeting Room',
    icon: '🏢',
    defaultSlotDuration: 60,
    defaultCapacity: {
      maxReservations: 8,
      maxPeople: 25,
    },
    features: [
      'Meeting room bookings',
      'Equipment reservations',
      'Catering options',
      'Parking allocation',
    ],
  },
}