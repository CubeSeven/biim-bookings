# 📡 API Documentation

Complete API reference for Biim Bookings platform endpoints with authentication, validation, and error handling.

## 🚀 API Overview

### Base URL
- **Development**: `http://localhost:3000/api`
- **Production**: `https://biimbookings.com/api`

### Authentication
- **Business Owner**: JWT token via NextAuth.js session
- **Public Booking**: No authentication required
- **Admin Actions**: Business ownership validation

### Response Format
```json
{
  "success": true|false,
  "data": {},              // Success response data
  "error": "string",       // Error message
  "message": "string",     // Optional additional info
  "timestamp": "ISO8601"   // Response timestamp
}
```

### Error Codes
| Code | Description | HTTP Status |
|------|-------------|-------------|
| `INVALID_INPUT` | Validation failed | 400 |
| `UNAUTHORIZED` | Authentication required | 401 |
| `FORBIDDEN` | Permission denied | 403 |
| `NOT_FOUND` | Resource not found | 404 |
| `CONFLICT` | Resource conflict (duplicate) | 409 |
| `CAPACITY_EXCEEDED` | No available capacity | 409 |
| `INTERNAL_ERROR` | Server error | 500 |

## 🔐 Authentication Endpoints

### POST /api/auth/signin
Business owner authentication.

**Request:**
```json
{
  "email": "restaurant@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "email": "restaurant@example.com",
      "name": "Restaurant Owner",
      "role": "BUSINESS_OWNER"
    },
    "session": {
      "expires": "2024-01-01T00:00:00Z"
    }
  }
}
```

### POST /api/auth/register
New business owner registration.

**Request:**
```json
{
  "email": "newrestaurant@example.com",
  "password": "securepassword",
  "name": "Restaurant Name",
  "businessType": "RESTAURANT"
}
```

**Validation:**
```typescript
const registrationSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2).max(255),
  businessType: z.enum(['RESTAURANT', 'VEHICLE_RENTAL', 'BOAT_RENTAL', 'MEETING'])
})
```

## 🏪 Business Management

### GET /api/businesses
Get current user's business profile.

**Authentication**: Required

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "The Italian Place",
    "businessType": "RESTAURANT",
    "timezone": "America/New_York",
    "contactEmail": "contact@italianplace.com",
    "contactPhone": "+1-555-0123",
    "settingsCapacity": {
      "maxReservations": 20,
      "maxPeople": 50
    },
    "settingsHours": {
      "monday": { "open": "17:00", "close": "23:00", "closed": false },
      "tuesday": { "open": "17:00", "close": "23:00", "closed": false }
    },
    "settingsBooking": {
      "slotDurationMinutes": 90,
      "advanceBookingDays": 30
    }
  }
}
```

### PUT /api/businesses
Update business profile and settings.

**Authentication**: Required

**Request:**
```json
{
  "name": "Updated Restaurant Name",
  "description": "Authentic Italian cuisine",
  "timezone": "America/New_York",
  "contactEmail": "updated@restaurant.com",
  "contactPhone": "+1-555-9999",
  "settingsCapacity": {
    "maxReservations": 25,
    "maxPeople": 60
  },
  "settingsHours": {
    "monday": { "open": "17:00", "close": "23:00", "closed": false },
    "sunday": { "open": null, "close": null, "closed": true }
  },
  "settingsBooking": {
    "slotDurationMinutes": 120,
    "advanceBookingDays": 60
  }
}
```

**Validation Schema:**
```typescript
const businessUpdateSchema = z.object({
  name: z.string().min(2).max(255).optional(),
  description: z.string().max(1000).optional(),
  timezone: z.string().optional(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().optional(),
  settingsCapacity: z.object({
    maxReservations: z.number().min(1).max(100),
    maxPeople: z.number().min(1).max(500)
  }).optional(),
  settingsHours: z.object({
    monday: z.object({
      open: z.string().nullable(),
      close: z.string().nullable(),
      closed: z.boolean()
    }),
    // ... other days
  }).optional()
})
```

## 📅 Booking Management

### GET /api/bookings/availability
Check availability for specific date/time slots.

**Authentication**: Public

**Query Parameters:**
```
businessId=1
date=2024-01-15
partySize=4
```

**Response:**
```json
{
  "success": true,
  "data": {
    "businessId": 1,
    "date": "2024-01-15",
    "timezone": "America/New_York",
    "operatingHours": {
      "open": "17:00",
      "close": "23:00"
    },
    "availableSlots": [
      {
        "time": "17:00",
        "availableReservations": 18,
        "availablePeople": 42,
        "isAvailable": true
      },
      {
        "time": "18:30",
        "availableReservations": 15,
        "availablePeople": 35,
        "isAvailable": true
      }
    ],
    "unavailableSlots": [
      {
        "time": "20:00",
        "availableReservations": 0,
        "availablePeople": 0,
        "isAvailable": false,
        "reason": "At capacity"
      }
    ]
  }
}
```

### POST /api/bookings
Create a new booking request.

**Authentication**: Public

**Request:**
```json
{
  "businessId": 1,
  "startTime": "2024-01-15T19:00:00-05:00",
  "peopleCount": 4,
  "customerName": "John Doe",
  "customerEmail": "john@example.com",
  "customerPhone": "+1-555-0123",
  "clientData": {
    "specialRequests": "Window table preferred",
    "occasion": "Birthday"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "bookingId": 123,
    "status": "PENDING",
    "estimatedConfirmationTime": "2024-01-15T19:15:00-05:00",
    "confirmationEmail": "Confirmation email sent to john@example.com"
  },
  "message": "Booking request received. Awaiting restaurant confirmation."
}
```

**Validation Schema:**
```typescript
const bookingCreateSchema = z.object({
  businessId: z.number().positive(),
  startTime: z.string().datetime().transform(date => new Date(date)),
  peopleCount: z.number().min(1).max(20),
  customerName: z.string().min(2).max(255),
  customerEmail: z.string().email(),
  customerPhone: z.string().optional(),
  clientData: z.object({
    specialRequests: z.string().max(500).optional(),
    occasion: z.string().max(100).optional()
  }).optional()
})
```

### GET /api/bookings
Get bookings for business owner.

**Authentication**: Required

**Query Parameters:**
```
status=PENDING
startDate=2024-01-01
endDate=2024-01-31
page=1
limit=50
```

**Response:**
```json
{
  "success": true,
  "data": {
    "bookings": [
      {
        "id": 123,
        "businessId": 1,
        "startTime": "2024-01-15T19:00:00Z",
        "endTime": "2024-01-15T20:30:00Z",
        "peopleCount": 4,
        "customerName": "John Doe",
        "customerEmail": "john@example.com",
        "customerPhone": "+1-555-0123",
        "status": "PENDING",
        "clientData": {
          "specialRequests": "Window table preferred"
        },
        "createdAt": "2024-01-10T14:30:00Z",
        "emailLogs": [
          {
            "id": 456,
            "emailType": "BOOKING_CONFIRMATION",
            "status": "SENT",
            "sentAt": "2024-01-10T14:31:00Z"
          }
        ]
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 50,
      "total": 23,
      "totalPages": 1
    }
  }
}
```

### GET /api/bookings/[id]
Get specific booking details.

**Authentication**: Required (business ownership validation)

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 123,
    "businessId": 1,
    "startTime": "2024-01-15T19:00:00Z",
    "endTime": "2024-01-15T20:30:00Z",
    "peopleCount": 4,
    "customerName": "John Doe",
    "customerEmail": "john@example.com",
    "customerPhone": "+1-555-0123",
    "status": "PENDING",
    "clientData": {
      "specialRequests": "Window table preferred",
      "occasion": "Birthday"
    },
    "notes": "Regular customer",
    "emailLogs": [
      {
        "id": 456,
        "emailType": "BOOKING_CONFIRMATION",
        "status": "SENT",
        "sentAt": "2024-01-10T14:31:00Z"
      },
      {
        "id": 457,
        "emailType": "OWNER_NOTIFICATION",
        "status": "SENT",
        "sentAt": "2024-01-10T14:32:00Z"
      }
    ],
    "createdAt": "2024-01-10T14:30:00Z",
    "updatedAt": "2024-01-10T14:30:00Z"
  }
}
```

## 🔄 Booking Actions

### PUT /api/bookings/[id]/approve
Approve a pending booking.

**Authentication**: Required

**Request:**
```json
{
  "notes": "Window table confirmed"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "bookingId": 123,
    "previousStatus": "PENDING",
    "newStatus": "CONFIRMED",
    "emailsSent": [
      {
        "type": "CUSTOMER_CONFIRMATION",
        "recipient": "john@example.com",
        "status": "PENDING"
      }
    ]
  },
  "message": "Booking approved and confirmation email sent."
}
```

### PUT /api/bookings/[id]/decline
Decline a pending booking.

**Authentication**: Required

**Request:**
```json
{
  "reason": "Restaurant fully booked at requested time"
}
```

### PUT /api/bookings/[id]/cancel
Cancel a booking (customer or business).

**Authentication**: Required (with ownership/customer validation)

**Request:**
```json
{
  "cancelledBy": "BUSINESS", // "BUSINESS" | "CUSTOMER"
  "reason": "Customer requested cancellation"
}
```

### PUT /api/bookings/[id]/complete
Mark booking as completed.

**Authentication**: Required

**Request:**
```json
{
  "finalPartySize": 4,
  "notes": "Great customers, left good tip"
}
```

## 📧 Email Management

### POST /api/emails/resend
Manually resend a failed email.

**Authentication**: Required

**Request:**
```json
{
  "emailLogId": 456
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "emailLogId": 456,
    "previousStatus": "FAILED",
    "newStatus": "SENT",
    "sentAt": "2024-01-15T15:30:00Z"
  },
  "message": "Email resent successfully."
}
```

### GET /api/emails/status
Get email delivery status for a booking.

**Authentication**: Required

**Query Parameters:**
```
bookingId=123
```

**Response:**
```json
{
  "success": true,
  "data": {
    "bookingId": 123,
    "emailLogs": [
      {
        "id": 456,
        "emailType": "BOOKING_CONFIRMATION",
        "recipientEmail": "john@example.com",
        "status": "SENT",
        "attemptCount": 1,
        "sentAt": "2024-01-10T14:31:00Z",
        "canResend": false
      },
      {
        "id": 457,
        "emailType": "OWNER_NOTIFICATION",
        "recipientEmail": "restaurant@example.com",
        "status": "FAILED",
        "attemptCount": 3,
        "lastAttemptAt": "2024-01-10T14:35:00Z",
        "canResend": true,
        "errorMessage": "SMTP connection timeout"
      }
    ]
  }
}
```

## 🕒 Cron Jobs

### GET /api/cron/email-retry
Process failed email retries.

**Authentication**: Cron secret

**Headers:**
```
Authorization: Bearer CRON_SECRET
```

**Response:**
```json
{
  "success": true,
  "data": {
    "processedEmails": 5,
    "successfulSends": 4,
    "failedSends": 1,
    "permanentFailures": 0
  },
  "message": "Email retry processing completed."
}
```

### GET /api/cron/send-reminders
Send booking reminder emails.

**Authentication**: Cron secret

**Response:**
```json
{
  "success": true,
  "data": {
    "remindersSent": 12,
    "bookingsProcessed": 15,
    "businessesNotified": 3
  },
  "message": "Booking reminders processed successfully."
}
```

### GET /api/cron/maintenance
Daily maintenance tasks (auto-complete bookings, data cleanup).

**Authentication**: Cron secret

**Response:**
```json
{
  "success": true,
  "data": {
    "bookingsCompleted": 8,
    "dataCleanupCompleted": true,
    "maintenanceTasks": [
      "Auto-completed expired bookings",
      "Updated booking statuses",
      "Cleaned up temporary data"
    ]
  }
}
```

## 📊 Analytics

### GET /api/analytics/dashboard
Get dashboard analytics for business.

**Authentication**: Required

**Query Parameters:**
```
startDate=2024-01-01
endDate=2024-01-31
```

**Response:**
```json
{
  "success": true,
  "data": {
    "summary": {
      "totalBookings": 245,
      "confirmedBookings": 198,
      "pendingBookings": 12,
      "cancelledBookings": 23,
      "completedBookings": 187,
      "noShowBookings": 11,
      "conversionRate": 0.81,
      "avgPartySize": 3.2,
      "totalCustomers": 784
    },
    "timeAnalytics": {
      "peakHours": ["19:00", "19:30", "20:00"],
      "peakDays": ["Saturday", "Friday"],
      "busiestDate": "2024-01-20"
    },
    "emailAnalytics": {
      "emailsSent": 490,
      "emailsDelivered": 467,
      "deliveryRate": 0.95,
      "failedEmails": 23
    }
  }
}
```

### GET /api/analytics/reports
Generate detailed reports.

**Authentication**: Required

**Query Parameters:**
```
type=booking_details
startDate=2024-01-01
endDate=2024-01-31
format=json
```

**Response:**
```json
{
  "success": true,
  "data": {
    "reportType": "booking_details",
    "period": "2024-01-01 to 2024-01-31",
    "bookings": [
      {
        "date": "2024-01-01",
        "totalBookings": 8,
        "confirmed": 7,
        "cancelled": 1,
        "revenue": 0,
        "avgPartySize": 3.5
      }
    ]
  }
}
```

## 🔧 Utility Endpoints

### GET /api/health
API health check.

**Authentication**: None

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2024-01-15T15:30:00Z",
    "version": "1.0.0",
    "database": "connected",
    "emailService": "operational"
  }
}
```

### GET /api/timezones
Get supported timezone list.

**Authentication**: None

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "value": "America/New_York",
      "label": "Eastern Time (ET)",
      "offset": "-05:00"
    },
    {
      "value": "America/Chicago",
      "label": "Central Time (CT)",
      "offset": "-06:00"
    }
  ]
}
```

## 🧪 Rate Limiting

### Implementation
```typescript
// Rate limiting configuration
const rateLimits = {
  public: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // 100 requests per window
  },
  authenticated: {
    windowMs: 15 * 60 * 1000,
    max: 1000 // 1000 requests per window
  },
  booking: {
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10 // 10 booking attempts per hour per IP
  }
}
```

### Rate Limit Headers
```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642694400
```

---

**API documentation complete for restaurant MVP with future extensibility! 🚀**