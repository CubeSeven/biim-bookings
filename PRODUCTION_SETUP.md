# Production Environment Setup Guide

## 🗄️ Database Configuration

### Vercel Postgres (Recommended)
1. **Create Vercel Postgres Database:**
   - Go to Vercel Dashboard → Storage → Create Database
   - Select PostgreSQL
   - Choose region closest to your users
   - Copy connection strings

2. **Environment Variables for Vercel Postgres:**
```bash
# Primary database URL (with connection pooling)
DATABASE_URL="postgresql://user:password@host:port/database?sslmode=require&pgbouncer=true"

# Direct URL (for migrations)
DIRECT_URL="postgresql://user:password@host:port/database?sslmode=require"

# Additional PostgreSQL URLs
POSTGRES_PRISMA_URL="postgresql://user:password@host:port/database?sslmode=require&pgbouncer=true"
POSTGRES_URL_NON_POOLING="postgresql://user:password@host:port/database?sslmode=require"
```

### External PostgreSQL (Alternative)
```bash
# Example for AWS RDS, Railway, or Supabase
DATABASE_URL="postgresql://username:password@your-rds-host.rds.amazonaws.com:5432/biim_bookings?sslmode=require&pgbouncer=true"
DIRECT_URL="postgresql://username:password@your-rds-host.rds.amazonaws.com:5432/biim_bookings?sslmode=require"
```

## 📧 Email Service Configuration

### Resend (Recommended for Vercel)
1. **Set up Resend:**
   - Go to [resend.com](https://resend.com)
   - Sign up and verify your domain
   - Get your API key

2. **Environment Variables:**
```bash
RESEND_API_KEY="re_your_resend_api_key_here"
EMAIL_FROM="noreply@yourdomain.com"
```

### SendGrid (Alternative)
```bash
SENDGRID_API_KEY="SG.your_sendgrid_api_key_here"
EMAIL_FROM="noreply@yourdomain.com"
```

## 🔐 Security Configuration

### Authentication
```bash
# Generate a secure 32-character secret
NEXTAUTH_SECRET="your-super-secure-32-character-random-string-here"

# Application URLs
NEXT_PUBLIC_APP_URL="https://your-domain.vercel.app"
NEXTAUTH_URL="https://your-domain.vercel.app"
```

### Cron Job Security
```bash
# Generate a secure secret for cron jobs
CRON_SECRET="your-super-secure-cron-secret-key-here"
```

## 📊 Monitoring Setup

### Sentry (Error Monitoring)
1. **Set up Sentry:**
   - Go to [sentry.io](https://sentry.io)
   - Create new project for Next.js
   - Get DSN and auth token

2. **Environment Variables:**
```bash
SENTRY_DSN="https://your-sentry-dsn@sentry.io/project-id"
SENTRY_AUTH_TOKEN="your-sentry-auth-token"
```

### Vercel Analytics
1. **Enable in Vercel Dashboard:**
   - Go to Project → Analytics
   - Enable Vercel Analytics
   - No additional configuration needed

## 🚀 Database Migration

### Run Migrations on Production
```bash
# Deploy database schema
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate

# (Optional) Seed with initial data
npx prisma db seed
```

## 🧪 Testing Configuration

### Test Email Service
```bash
# Test email connection
curl -X POST https://your-domain.vercel.app/api/test-email \
  -H "Content-Type: application/json" \
  -d '{"test": true}'
```

### Test Database Connection
```bash
# Test database health
curl https://your-domain.vercel.app/api/health/postgres
```

### Test Real-time Features
1. Open admin dashboard
2. Create a test booking from public page
3. Verify real-time update appears in dashboard

## 📋 Production Checklist

### Pre-Deployment
- [ ] All environment variables set in Vercel
- [ ] Database created and migrations run
- [ ] Email service configured and tested
- [ ] Domain verified (if using custom domain)
- [ ] SSL certificate configured (automatic with Vercel)

### Post-Deployment
- [ ] Test user registration/login
- [ ] Test business creation
- [ ] Test booking creation (public)
- [ ] Test real-time dashboard updates
- [ ] Test email notifications
- [ ] Test cron jobs (check Vercel logs)
- [ ] Verify analytics are working

## 🔧 Vercel Specific Configuration

### Function Timeouts
Your `vercel.json` already includes optimal timeouts:
- API routes: 30 seconds
- Cron jobs: 60 seconds

### Cron Jobs
Automatically configured:
- `0 2 * * *` - Email retry processing (2 AM UTC)
- `0 4 * * *` - Send booking reminders (4 AM UTC)

### Regions
Configured for `iad1` (Iowa, US) - optimal for US users:
```json
"regions": ["iad1"]
```

## 🚨 Troubleshooting

### Common Issues

#### Database Connection Errors
```bash
# Error: "Too many connections"
Solution: Ensure pgbouncer=true in DATABASE_URL

# Error: "SSL required"
Solution: Add ?sslmode=require to database URL
```

#### Email Service Issues
```bash
# Error: "Domain not verified"
Solution: Verify domain in Resend/SendGrid dashboard

# Error: "API key invalid"
Solution: Check RESEND_API_KEY environment variable
```

#### Real-time Issues
```bash
# Error: "SSE connection drops"
Solution: Check browser console, ensure HTTPS

# Error: "No real-time updates"
Solution: Ensure admin dashboard is open and connected
```

## 📈 Performance Optimization

### Database Indexes
Your schema includes optimal indexes:
- `@@index([businessId, startTime])` for availability checks
- `@@index([status, startTime])` for status queries
- `@@index([customerEmail])` for customer lookups

### Caching
- Next.js Image Optimization enabled
- API routes set to `no-store, must-revalidate`
- Static assets cached via Vercel CDN

### Bundle Optimization
- Next.js standalone output enabled
- Tree shaking enabled
- Unused code eliminated (after cleanup)

---

## 🎯 Ready for Production!

After completing this setup:
- ✅ Database is configured and migrated
- ✅ Email service is working
- ✅ Real-time features are operational
- ✅ Monitoring is active
- ✅ Security is configured

**Your Biim Bookings application is fully production-ready!** 🚀