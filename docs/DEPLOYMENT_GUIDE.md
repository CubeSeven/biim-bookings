# 🚀 Deployment Guide

Complete guide for deploying Biim Bookings to production on Vercel with all necessary configurations and optimizations.

## 📋 Deployment Checklist

### Prerequisites
- [ ] Vercel account (Hobby or Pro plan)
- [ ] Domain name configured
- [ ] PostgreSQL database (Vercel Postgres or Supabase)
- [ ] Email service account (Resend/SendGrid)
- [ ] SSL certificate (handled by Vercel)
- [ ] Environment variables prepared

### Pre-Deployment
- [ ] Code review completed
- [ ] All tests passing
- [ ] Database migrations tested
- [ ] Environment variables documented
- [ ] Performance optimization applied
- [ ] Security audit completed

## 🌍 Vercel Deployment Setup

### 1. Project Configuration

**vercel.json**:
```json
{
  "version": 2,
  "name": "biim-bookings",
  "builds": [
    {
      "src": "package.json",
      "use": "@vercel/next"
    }
  ],
  "crons": [
    {
      "path": "/api/cron/email-retry",
      "schedule": "0 2 * * *"
    },
    {
      "path": "/api/cron/send-reminders",
      "schedule": "0 4 * * *"
    }
  ],
  "functions": {
    "app/api/**/*.ts": {
      "maxDuration": 30
    }
  },
  "env": {
    "NEXT_PUBLIC_APP_URL": "@app-url",
    "DATABASE_URL": "@database-url",
    "NEXTAUTH_SECRET": "@nextauth-secret",
    "RESEND_API_KEY": "@resend-api-key",
    "CRON_SECRET": "@cron-secret"
  },
  "regions": ["iad1"],
  "framework": "nextjs"
}
```

### 2. Environment Variables Setup

#### Required Environment Variables
```bash
# Application
NEXT_PUBLIC_APP_URL=https://yourdomain.com
NEXTAUTH_URL=https://yourdomain.com
NEXTAUTH_SECRET=your-super-secret-key-here

# Database
DATABASE_URL=postgresql://username:password@host:port/database

# Email Service (Resend)
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxx
EMAIL_FROM=noreply@yourdomain.com

# Cron Security
CRON_SECRET=your-cron-secret-key-here

# Analytics (Optional)
GOOGLE_ANALYTICS_ID=G-XXXXXXXXXX

# Monitoring (Optional)
SENTRY_DSN=https://xxxx@sentry.io/xxxxx
```

#### Vercel Environment Setup
```bash
# Set environment variables via Vercel CLI
vercel env add NEXTAUTH_SECRET
vercel env add DATABASE_URL
vercel env add RESEND_API_KEY
vercel env add CRON_SECRET

# For production
vercel env add NEXTAUTH_SECRET production
vercel env add DATABASE_URL production
```

### 3. Database Configuration

#### Option A: Vercel Postgres (Recommended)
```bash
# Install Vercel CLI
npm i -g vercel@latest

# Create Postgres database
vercel postgres create

# Get connection string
vercel postgres pull

# Add to environment variables
vercel env add DATABASE_URL
```

#### Option B: Supabase
```bash
# Install Supabase CLI
npm install -g supabase

# Login to Supabase
supabase login

# Create new project
supabase projects create

# Get connection string from dashboard
# Add to environment variables
```

### 4. Email Service Configuration

#### Resend Setup (Recommended for Vercel)
```bash
# Install Resend
npm install resend

# Create .env.local
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxx
EMAIL_FROM=bookings@yourdomain.com

# Verify domain in Resend dashboard
# Add DNS records:
# TXT: v=spf1 include:sendgrid.net ~all
# TXT: v=DKIM1; k=rsa; p=...
# CNAME: mail._domainkey.yourdomain.com
```

#### SendGrid Alternative
```bash
# Install SendGrid
npm install @sendgrid/mail

# Create .env.local
SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxxxx
EMAIL_FROM=bookings@yourdomain.com
```

## 🔧 Database Deployment

### 1. Migration Process
```bash
# Generate production migration
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate

# Seed production data (optional)
npx prisma db seed
```

### 2. Production Database Config
```prisma
// prisma/schema.prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")

  // Production optimizations
  directUrl = env("DIRECT_URL") // Direct connection for migrations
}

// Production-specific indexes
model Booking {
  // ... fields

  @@index([businessId, status, startTime]) // Optimized for admin queries
  @@index([status, startTime])             // Optimized for cron jobs
}
```

### 3. Connection Pooling
```typescript
// lib/db.ts
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL
    }
  },
  // Connection pooling for serverless
  __internal: {
    engine: {
      connectionLimit: 10
    }
  }
})

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
```

## 🚀 Production Build Optimization

### 1. Next.js Production Config
```javascript
// next.config.js
/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Optimize images for production
    images: {
      domains: ['yourdomain.com'],
      formats: ['image/avif', 'image/webp']
    }
  },

  // Optimize for Vercel Edge
  experimental: {
    runtime: 'nodejs'
  },

  // Environment variables
  env: {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL
  },

  // Headers for security
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin'
          }
        ]
      }
    ]
  }
}

module.exports = nextConfig
```

### 2. Build Optimization
```json
{
  "scripts": {
    "build": "next build",
    "build:analyze": "ANALYZE=true next build",
    "start": "next start",
    "lint": "next lint",
    "type-check": "tsc --noEmit"
  }
}
```

### 3. Image Optimization
```typescript
// components/OptimizedImage.tsx
import Image from 'next/image'

interface OptimizedImageProps {
  src: string
  alt: string
  width: number
  height: number
  priority?: boolean
}

export function OptimizedImage({
  src,
  alt,
  width,
  height,
  priority = false
}: OptimizedImageProps) {
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      placeholder="blur"
      blurDataURL="data:image/jpeg;base64,..."
    />
  )
}
```

## 🔒 Production Security

### 1. Authentication Security
```typescript
// lib/auth-production.ts
import NextAuth from 'next-auth'
import { PrismaAdapter } from '@auth/prisma-adapter'
import GoogleProvider from 'next-auth/providers/google'

export const authOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    })
  ],
  session: {
    strategy: 'jwt' as const,
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  callbacks: {
    session: async ({ session, token }) => {
      if (session?.user) {
        session.user.id = token.sub!
      }
      return session
    },
    jwt: async ({ user, token }) => {
      if (user) {
        token.uid = user.id
      }
      return token
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
}
```

### 2. API Rate Limiting
```typescript
// lib/rate-limit.ts
import { NextRequest, NextResponse } from 'next/server'

const rateLimitMap = new Map()

export function rateLimit(request: NextRequest) {
  const ip = request.ip || 'unknown'
  const now = Date.now()
  const windowMs = 15 * 60 * 1000 // 15 minutes
  const maxRequests = 100

  const windowStart = now - windowMs
  const requests = rateLimitMap.get(ip) || []

  // Filter old requests
  const validRequests = requests.filter((time: number) => time > windowStart)

  if (validRequests.length >= maxRequests) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429 }
    )
  }

  // Add current request
  validRequests.push(now)
  rateLimitMap.set(ip, validRequests)

  return null
}
```

### 3. CORS Configuration
```typescript
// app/api/bookings/route.ts
export async function OPTIONS(request: Request) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': process.env.NEXT_PUBLIC_APP_URL || '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}
```

## 📊 Monitoring & Analytics

### 1. Vercel Analytics
```bash
# Install Vercel Analytics
npm install @vercel/analytics

# Add to app/layout.tsx
import { Analytics } from '@vercel/analytics/react'

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
```

### 2. Error Monitoring (Sentry)
```typescript
# Install Sentry
npm install @sentry/nextjs

# sentry.client.config.js
import * as Sentry from '@sentry/nextjs'

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
})
```

### 3. Performance Monitoring
```typescript
# Web Vitals
npm install web-vitals

// components/WebVitals.tsx
import { getCLS, getFID, getFCP, getLCP, getTTFB } from 'web-vitals'

function sendToAnalytics(metric) {
  // Send to your analytics service
  fetch('/api/analytics/vitals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(metric)
  })
}

export function WebVitals() {
  useEffect(() => {
    getCLS(sendToAnalytics)
    getFID(sendToAnalytics)
    getFCP(sendToAnalytics)
    getLCP(sendToAnalytics)
    getTTFB(sendToAnalytics)
  }, [])

  return null
}
```

## 🔄 Continuous Deployment

### 1. GitHub Actions
```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest

    steps:
    - uses: actions/checkout@v3

    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'

    - name: Install dependencies
      run: npm ci

    - name: Run tests
      run: npm run test

    - name: Type check
      run: npm run type-check

    - name: Lint
      run: npm run lint

    - name: Build
      run: npm run build
      env:
        NEXT_PUBLIC_APP_URL: ${{ secrets.NEXT_PUBLIC_APP_URL }}
        DATABASE_URL: ${{ secrets.DATABASE_URL }}

    - name: Deploy to Vercel
      uses: amondnet/vercel-action@v20
      with:
        vercel-token: ${{ secrets.VERCEL_TOKEN }}
        vercel-org-id: ${{ secrets.ORG_ID }}
        vercel-project-id: ${{ secrets.PROJECT_ID }}
        vercel-args: '--prod'
```

### 2. Pre-deployment Checklist
```bash
# Run all checks before deployment
npm run type-check
npm run lint
npm run test
npm run build

# Database migration test
npx prisma migrate deploy

# Health check
curl https://yourdomain.com/api/health
```

## 🐛 Production Troubleshooting

### 1. Common Issues

#### Database Connection Errors
```bash
# Check connection string
echo $DATABASE_URL

# Test database connectivity
npx prisma db pull

# Reset database pool
npx prisma db push --force-reset
```

#### Email Delivery Issues
```bash
# Test email service
curl -X POST https://api.resend.com/emails \
  -H "Authorization: Bearer $RESEND_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "from": "onboarding@resend.dev",
    "to": ["test@example.com"],
    "subject": "Test Email",
    "html": "<p>Test email from Biim Bookings</p>"
  }'
```

#### Cron Job Issues
```bash
# Test cron endpoint manually
curl -X GET "https://yourdomain.com/api/cron/email-retry" \
  -H "Authorization: Bearer $CRON_SECRET"

# Check Vercel cron logs
vercel logs --limit 50
```

### 2. Performance Issues
```bash
# Analyze bundle size
npm run build:analyze

# Check Core Web Vitals
npx lighthouse https://yourdomain.com

# Monitor Vercel functions
vercel logs --follow
```

## 📈 Scaling Considerations

### 1. Vercel Hobby Plan Limits
- **Function Duration**: 10 seconds max
- **Function Memory**: 1GB max
- **Cron Jobs**: 2 per day
- **Bandwidth**: 100GB/month
- **Concurrent Executions**: 1000

### 2. Upgrade Path to Pro Plan
```json
// vercel.json for Pro Plan
{
  "functions": {
    "app/api/**/*.ts": {
      "maxDuration": 60,
      "memory": 3008
    }
  },
  "crons": [
    {
      "path": "/api/cron/email-retry",
      "schedule": "0 */6 * * *"
    },
    {
      "path": "/api/cron/send-reminders",
      "schedule": "0 */4 * * *"
    },
    {
      "path": "/api/cron/analytics",
      "schedule": "0 1 * * *"
    }
  ]
}
```

### 3. Database Scaling
```bash
# Connection pooling optimization
DATABASE_URL=postgresql://user:pass@host:port/db?connection_limit=20&pool_timeout=20

# Read replica for analytics
ANALYTICS_DATABASE_URL=postgresql://readonly:pass@replica:port/db
```

## ✅ Deployment Complete Checklist

- [ ] Domain configured and pointing to Vercel
- [ ] SSL certificate active
- [ ] Database connected and migrated
- [ ] Email service working
- [ ] Authentication configured
- [ ] Cron jobs running successfully
- [ ] Analytics tracking enabled
- [ ] Error monitoring configured
- [ ] Performance optimized
- [ ] Security headers in place
- [ ] Rate limiting active
- [ ] Health checks passing
- [ ] Load testing completed
- [ ] Backup strategy implemented
- [ ] Rollback plan documented

---

**Production deployment ready! 🎉**