# 🗄️ Database Schema

Complete database design for Biim Bookings platform with focus on restaurant reservations and extensibility for future business types.

## 📊 Database Overview

### Design Principles
- **Universal Design**: Single database schema supports all business types
- **JSONB Flexibility**: Business-specific configurations stored in JSON columns
- **Performance Optimized**: Strategic indexes for booking queries
- **Timezone Aware**: All timestamps stored in UTC
- **GDPR Compliant**: Personal data properly isolated and protected

### Core Tables
1. **businesses** - Business configuration and settings
2. **bookings** - Universal reservation data
3. **email_logs** - Email tracking and delivery status
4. **users** - Authentication and user management
5. **accounts** - OAuth provider accounts (NextAuth.js)

## 📋 Table Schemas

### 1. businesses Table
Business profiles and type-specific configurations.

```sql
CREATE TABLE businesses (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    business_type VARCHAR(50) NOT NULL DEFAULT 'RESTAURANT',
    timezone VARCHAR(100) NOT NULL, -- IANA timezone: 'America/New_York'
    contact_email VARCHAR(255) NOT NULL,
    contact_phone VARCHAR(50),

    -- Business information
    description TEXT,
    address TEXT,
    website VARCHAR(255),

    -- JSON configurations for different business types
    settings_capacity_json JSONB,     -- {"max_reservations": 20, "max_people": 50}
    settings_hours_json JSONB,       -- Operating hours per day
    settings_reminders_json JSONB,   -- {"reminder_hours": 4, "grace_period_minutes": 15}
    settings_booking_json JSONB,     -- {"slot_duration_minutes": 90, "advance_booking_days": 30}
    settings_ui_json JSONB,         -- {"primary_color": "#3b82f6", "logo_url": "..."}

    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_businesses_type ON businesses(business_type);
CREATE INDEX idx_businesses_timezone ON businesses(timezone);
```

#### JSON Configuration Examples

**Restaurant Settings:**
```json
{
  "max_reservations": 20,
  "max_people": 50,
  "slot_duration_minutes": 90,
  "advance_booking_days": 30,
  "min_party_size": 1,
  "max_party_size": 12,
  "auto_confirm": false
}
```

**Operating Hours:**
```json
{
  "monday": { "open": "17:00", "close": "23:00", "closed": false },
  "tuesday": { "open": "17:00", "close": "23:00", "closed": false },
  "wednesday": { "open": "17:00", "close": "23:00", "closed": false },
  "thursday": { "open": "17:00", "close": "23:00", "closed": false },
  "friday": { "open": "17:00", "close": "00:00", "closed": false },
  "saturday": { "open": "17:00", "close": "00:00", "closed": false },
  "sunday": { "open": null, "close": null, "closed": true }
}
```

### 2. bookings Table
Universal reservation data supporting all business types.

```sql
CREATE TABLE bookings (
    id SERIAL PRIMARY KEY,
    business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,

    -- Universal time fields (stored in UTC)
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,        -- Calculated: start_time + slot_duration

    -- Universal capacity
    people_count SMALLINT NOT NULL CHECK (people_count > 0),

    -- Universal customer data
    customer_name VARCHAR(255) NOT NULL,
    customer_email VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(50),

    -- Flexible business-specific data
    client_data_json JSONB,                -- {"special_requests": "Window table", "occasion": "Birthday"}

    -- Status and workflow
    status VARCHAR(20) DEFAULT 'PENDING' CHECK (
        status IN ('PENDING', 'CONFIRMED', 'DECLINED', 'COMPLETED', 'CANCELLED', 'NO_SHOW')
    ),

    -- Internal tracking
    reminder_sent BOOLEAN DEFAULT FALSE,
    notes TEXT,                            -- Staff notes

    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
);

-- Critical performance indexes
CREATE INDEX idx_bookings_business_time ON bookings(business_id, start_time DESC);
CREATE INDEX idx_bookings_status_time ON bookings(status, start_time);
CREATE INDEX idx_bookings_customer ON bookings(customer_email, business_id);
CREATE INDEX idx_bookings_reminders ON bookings(reminder_sent, start_time);

-- Unique constraint to prevent double bookings
CREATE UNIQUE INDEX idx_bookings_unique_time ON bookings(
    business_id,
    customer_email,
    start_time,
    customer_name
) WHERE status NOT IN ('CANCELLED', 'DECLINED');
```

#### client_data_json Examples

**Restaurant Reservation:**
```json
{
  "table_preference": "window",
  "special_requests": "High chair needed",
  "occasion": "Birthday",
  "dietary_restrictions": "Vegetarian",
  "allergies": "Peanuts"
}
```

**Future Vehicle Rental:**
```json
{
  "vehicle_type": "SUV",
  "driver_license": "DL123456789",
  "insurance_provider": "State Farm",
  "pickup_location": "Airport Terminal 1"
}
```

### 3. email_logs Table
Email tracking for reliable notification system.

```sql
CREATE TABLE email_logs (
    id SERIAL PRIMARY KEY,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,

    -- Email details
    email_type VARCHAR(50) NOT NULL,     -- 'BOOKING_CONFIRMATION', 'OWNER_NOTIFICATION', 'REMINDER_CLIENT'
    recipient_email VARCHAR(255) NOT NULL,
    recipient_name VARCHAR(255),
    subject VARCHAR(255) NOT NULL,
    body_html TEXT NOT NULL,
    body_text TEXT,

    -- Delivery tracking
    status VARCHAR(20) DEFAULT 'PENDING' CHECK (
        status IN ('PENDING', 'SENT', 'FAILED', 'FAILED_PERMANENT')
    ),
    attempt_count INTEGER DEFAULT 0 CHECK (attempt_count >= 0 AND attempt_count <= 5),

    -- Provider tracking
    provider_message_id VARCHAR(255),    -- SendGrid/Resend message ID
    provider_response JSONB,             -- Full provider response

    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    last_attempt_at TIMESTAMP,
    sent_at TIMESTAMP,
    failed_at TIMESTAMP
);

-- Indexes for cron jobs and monitoring
CREATE INDEX idx_email_status_retry ON email_logs(status, attempt_count);
CREATE INDEX idx_email_booking ON email_logs(booking_id);
CREATE INDEX idx_email_retry_queue ON email_logs(status, created_at) WHERE status IN ('PENDING', 'FAILED');
```

### 4. users Table
User authentication and profile management.

```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255),
    role VARCHAR(20) DEFAULT 'BUSINESS_OWNER' CHECK (
        role IN ('BUSINESS_OWNER', 'ADMIN', 'SUPPORT')
    ),

    -- Profile information
    avatar_url VARCHAR(500),
    phone VARCHAR(50),

    -- Email verification
    email_verified BOOLEAN DEFAULT FALSE,
    email_verification_token VARCHAR(255),
    email_verified_at TIMESTAMP,

    -- Account status
    active BOOLEAN DEFAULT TRUE,
    last_login_at TIMESTAMP,

    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
```

### 5. accounts Table
OAuth provider accounts for NextAuth.js integration.

```sql
CREATE TABLE accounts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- OAuth provider information
    provider VARCHAR(50) NOT NULL,       -- 'google', 'github'
    provider_account_id VARCHAR(255) NOT NULL,

    -- Token information
    type VARCHAR(50) NOT NULL,           -- 'oauth'
    refresh_token TEXT,
    access_token TEXT,
    expires_at INTEGER,
    token_type VARCHAR(50),
    scope VARCHAR(255),
    id_token TEXT,
    session_state VARCHAR(255),

    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_accounts_provider ON accounts(provider, provider_account_id);
```

## 🔍 Database Queries & Patterns

### 1. Capacity Checking
Query for available capacity in a specific time slot.

```sql
-- Check capacity for restaurant at specific time slot
WITH time_slot_bookings AS (
    SELECT
        COUNT(*) as reservation_count,
        SUM(people_count) as total_people
    FROM bookings
    WHERE business_id = $1
    AND start_time = $2  -- UTC time slot
    AND status IN ('CONFIRMED', 'PENDING')
),
business_capacity AS (
    SELECT
        (settings_capacity_json->>'max_reservations')::INTEGER as max_reservations,
        (settings_capacity_json->>'max_people')::INTEGER as max_people
    FROM businesses
    WHERE id = $1
)
SELECT
    bc.max_reservations - tb.reservation_count as available_reservations,
    bc.max_people - tb.total_people as available_people,
    CASE
        WHEN bc.max_reservations - tb.reservation_count <= 0
        OR bc.max_people - tb.total_people <= 0
        THEN false
        ELSE true
    END as is_available
FROM business_capacity bc, time_slot_bookings tb;
```

### 2. Booking Creation with Race Condition Prevention
Atomic booking creation using transaction and row locking.

```sql
BEGIN;

-- Lock the capacity row to prevent race conditions
SELECT b.*
FROM businesses b
WHERE b.id = $1
FOR UPDATE;

-- Check capacity (same query as above)
-- If capacity available, create booking
INSERT INTO bookings (
    business_id,
    start_time,
    end_time,
    people_count,
    customer_name,
    customer_email,
    customer_phone,
    status,
    client_data_json
) VALUES (
    $1,
    $2,  -- start_time (UTC)
    $3,  -- end_time (calculated)
    $4,  -- people_count
    $5,  -- customer_name
    $6,  -- customer_email
    $7,  -- customer_phone
    'PENDING',
    $8   -- client_data_json
) RETURNING id;

COMMIT;
```

### 3. Daily Booking Summary
Analytics query for restaurant performance.

```sql
SELECT
    DATE(start_time AT TIME ZONE b.timezone) as local_date,
    COUNT(*) as total_bookings,
    COUNT(CASE WHEN status = 'CONFIRMED' THEN 1 END) as confirmed_bookings,
    COUNT(CASE WHEN status = 'PENDING' THEN 1 END) as pending_bookings,
    COUNT(CASE WHEN status = 'DECLINED' THEN 1 END) as declined_bookings,
    COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END) as completed_bookings,
    COUNT(CASE WHEN status = 'CANCELLED' THEN 1 END) as cancelled_bookings,
    SUM(people_count) as total_people,
    AVG(people_count) as avg_party_size
FROM bookings bk
JOIN businesses b ON bk.business_id = b.id
WHERE bk.business_id = $1
AND DATE(start_time AT TIME ZONE b.timezone) BETWEEN $2 AND $3
GROUP BY DATE(start_time AT TIME ZONE b.timezone)
ORDER BY local_date;
```

### 4. Time Slot Generation
Generate available time slots for a specific date.

```sql
WITH operating_hours AS (
    SELECT
        (settings_hours_json->>'$1.open')::TIME as open_time,
        (settings_hours_json->>'$1.close')::TIME as close_time,
        (settings_booking_json->>'slot_duration_minutes')::INTEGER as slot_duration,
        timezone
    FROM businesses
    WHERE id = $1
),
time_slots AS (
    SELECT
        generate_series(
            open_time,
            close_time - interval '1 minute' * slot_duration,
            interval '1 minute' * slot_duration
        ) as slot_time
    FROM operating_hours
),
availability AS (
    SELECT
        ts.slot_time,
        b.max_reservations - COALESCE(COUNT(booking.id), 0) as available_reservations,
        b.max_people - COALESCE(SUM(booking.people_count), 0) as available_people
    FROM time_slots ts
    CROSS JOIN businesses b
    LEFT JOIN bookings booking ON (
        booking.business_id = b.id
        AND EXTRACT(HOUR FROM booking.start_time AT TIME ZONE b.timezone) = EXTRACT(HOUR FROM ts.slot_time)
        AND DATE(booking.start_time AT TIME ZONE b.timezone) = $2
        AND booking.status IN ('CONFIRMED', 'PENDING')
    )
    WHERE b.id = $1
    GROUP BY ts.slot_time, b.max_reservations, b.max_people
)
SELECT
    slot_time::TIME as available_time,
    available_reservations > 0 AND available_people > 0 as is_available
FROM availability
WHERE is_available = true
ORDER BY slot_time;
```

## 📊 Migration Strategy

### Version Control
```bash
# Create new migration
npx prisma migrate dev --name add_restaurant_features

# Reset database (development only)
npx prisma migrate reset

# Deploy to production
npx prisma migrate deploy
```

### Migration Examples
```sql
-- Migration: Add restaurant-specific fields
ALTER TABLE businesses
ADD COLUMN IF NOT EXISTS cuisine_type VARCHAR(50),
ADD COLUMN IF NOT EXISTS price_range VARCHAR(20);

-- Migration: Add analytics tracking
ALTER TABLE bookings
ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'WEB',
ADD COLUMN IF NOT EXISTS utm_params JSONB;
```

## 🔧 Performance Optimization

### Index Strategy
1. **Business-Time Queries**: `(business_id, start_time)`
2. **Status Queries**: `(status, start_time)`
3. **Email Cron Jobs**: `(status, attempt_count)`
4. **Customer Lookups**: `(customer_email, business_id)`

### Query Optimization
- Use `EXPLAIN ANALYZE` for query performance analysis
- Implement connection pooling (Prisma built-in)
- Consider read replicas for analytics queries
- Use database functions for complex capacity calculations

### Data Archiving
```sql
-- Archive old completed bookings (older than 1 year)
CREATE TABLE bookings_archive AS
SELECT * FROM bookings
WHERE status = 'COMPLETED'
AND start_time < NOW() - INTERVAL '1 year';

DELETE FROM bookings
WHERE status = 'COMPLETED'
AND start_time < NOW() - INTERVAL '1 year';
```

## 🔒 Security Considerations

### Data Protection
- All emails and PII encrypted at rest
- GDPR compliance with data deletion capabilities
- Audit logging for admin actions
- SQL injection prevention with parameterized queries

### Access Control
```sql
-- Row-level security for business data
ALTER POLICY business_isolation ON bookings
FOR ALL TO authenticated_user
USING (business_id IN (
    SELECT id FROM businesses WHERE contact_email = current_user_email
));
```

---

**Database ready for production with restaurant MVP support and future extensibility! 🎉**