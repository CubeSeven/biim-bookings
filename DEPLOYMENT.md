# Biim Bookings Deployment Guide

This guide covers deploying the Biim Bookings restaurant reservation platform to production environments.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Database Setup](#database-setup)
4. [Environment Variables](#environment-variables)
5. [Deployment Options](#deployment-options)
6. [Post-Deployment Checklist](#post-deployment-checklist)
7. [Monitoring and Maintenance](#monitoring-and-maintenance)
8. [Troubleshooting](#troubleshooting)

## Prerequisites

Before deploying, ensure you have:

- Node.js 18.17.0 or higher
- PostgreSQL 13 or higher
- A domain name (optional but recommended)
- SSL certificate (handled automatically by Vercel)
- Email service credentials (Resend, SendGrid, or AWS SES)

## Environment Setup

### Development Environment

```bash
# Clone the repository
git clone https://github.com/your-username/biim-bookings.git
cd biim-bookings

# Install dependencies
npm install

# Copy environment template
cp .env.example .env.local

# Set up database
npm run db:migrate
npm run db:seed

# Start development server
npm run dev
```

### Production Environment

1. **Server Requirements:**
   - Ubuntu 20.04+ or similar
   - 2GB+ RAM
   - 20GB+ storage
   - PostgreSQL 13+

2. **Install Dependencies:**
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs
   sudo apt-get install postgresql postgresql-contrib
   ```

## Database Setup

### PostgreSQL Configuration

1. **Create Database:**
   ```sql
   CREATE DATABASE biim_bookings;
   CREATE USER biim_user WITH PASSWORD 'your_secure_password';
   GRANT ALL PRIVILEGES ON DATABASE biim_bookings TO biim_user;
   ```

2. **Update Connection String:**
   ```
   DATABASE_URL="postgresql://biim_user:your_secure_password@localhost:5432/biim_bookings"
   ```

3. **Run Migrations:**
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```

4. **Optional: Seed Production Data:**
   ```bash
   npx prisma db seed
   ```

## Environment Variables

Copy `.env.example` to `.env.local` and configure:

### Required Variables

```bash
# Application URLs
NEXT_PUBLIC_APP_URL="https://yourdomain.com"
NEXTAUTH_URL="https://yourdomain.com"

# NextAuth.js
NEXTAUTH_SECRET="your-super-secret-32-character-string"

# Database
DATABASE_URL="postgresql://user:password@host:port/database"

# Email Service (choose one)
RESEND_API_KEY="re_your_resend_key"
EMAIL_FROM="noreply@yourdomain.com"
```

### Optional Variables

```bash
# OAuth Providers
GOOGLE_CLIENT_ID="your_google_client_id"
GOOGLE_CLIENT_SECRET="your_google_client_secret"

# Error Monitoring
SENTRY_DSN="https://your-sentry-dsn"

# Analytics
GOOGLE_ANALYTICS_ID="G-XXXXXXXXXX"
```

## Deployment Options

### Option 1: Vercel (Recommended)

**Pros:**
- Zero-config deployment
- Automatic SSL
- Global CDN
- Built-in analytics

**Steps:**

1. **Install Vercel CLI:**
   ```bash
   npm i -g vercel
   ```

2. **Login and Link Project:**
   ```bash
   vercel login
   vercel link
   ```

3. **Deploy:**
   ```bash
   vercel --prod
   ```

4. **Configure Environment Variables in Vercel Dashboard:**
   - Go to Vercel → Project → Settings → Environment Variables
   - Add all required variables from `.env.example`

### Option 2: Manual Server Deployment

**Steps:**

1. **Build Application:**
   ```bash
   npm run build
   ```

2. **Setup PM2 (Process Manager):**
   ```bash
   npm install -g pm2
   ```

3. **Create PM2 Configuration:**
   ```javascript
   // ecosystem.config.js
   module.exports = {
     apps: [{
       name: 'biim-bookings',
       script: 'npm',
       args: 'start',
       instances: 'max',
       exec_mode: 'cluster',
       env: {
         NODE_ENV: 'production',
         PORT: 3000
       }
     }]
   }
   ```

4. **Deploy with PM2:**
   ```bash
   pm2 start ecosystem.config.js
   pm2 save
   pm2 startup
   ```

### Option 3: Docker Deployment

**Dockerfile:**
```dockerfile
FROM node:18-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Install dependencies based on the preferred package manager
COPY package.json package-lock.json* ./
RUN \
  if [ -f package-lock.json ]; then npm ci --only=production; \
  else echo "Lockfile not found." && exit 1; \
  fi

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build the application
ENV NEXT_TELEMETRY_DISABLED 1
RUN npm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

# Set the correct permission for prerender cache
RUN mkdir .next
RUN chown nextjs:nodejs .next

# Automatically leverage output traces to reduce image size
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT 3000
ENV HOSTNAME "0.0.0.0"

CMD ["node", "server.js"]
```

**Build and Run:**
```bash
docker build -t biim-bookings .
docker run -p 3000:3000 -e DATABASE_URL="your-db-url" biim-bookings
```

## Post-Deployment Checklist

After deployment, verify:

### ✅ Health Checks

1. **API Health Endpoint:**
   ```bash
   curl https://yourdomain.com/api/health
   ```

2. **Detailed Health Check:**
   ```bash
   curl -X POST https://yourdomain.com/api/health \
        -H "Content-Type: application/json" \
        -d '{"detailed": true}'
   ```

### ✅ Functionality Testing

1. **User Registration/Login**
2. **Business Creation**
3. **Booking Creation**
4. **Email Notifications**
5. **Admin Dashboard**

### ✅ Performance Testing

1. **Load Time Test:**
   ```bash
   curl -o /dev/null -s -w "%{time_total}" https://yourdomain.com
   ```

2. **Lighthouse CI:**
   ```bash
   npm run build
   npm run lhci autorun
   ```

### ✅ Security Verification

1. **SSL Certificate:**
   ```bash
   openssl s_client -servername yourdomain.com -connect yourdomain.com:443
   ```

2. **Security Headers:**
   ```bash
   curl -I https://yourdomain.com
   ```

## Monitoring and Maintenance

### Set Up Monitoring

1. **Error Tracking (Sentry):**
   - Configure SENTRY_DSN in environment variables
   - Test with: `curl -X POST https://yourdomain.com/api/trigger-error`

2. **Performance Monitoring:**
   - Set up Vercel Analytics or Google Analytics
   - Configure custom monitoring in `/lib/monitoring.ts`

3. **Health Check Script:**
   ```bash
   # Set up cron job for continuous monitoring
   */5 * * * * /path/to/scripts/monitor.sh continuous
   ```

### Regular Maintenance Tasks

1. **Database:**
   ```bash
   # Weekly database optimization
   npx prisma db push --force-reset

   # Update statistics
   npx prisma db seed
   ```

2. **Log Rotation:**
   ```bash
   # Set up log rotation
   sudo nano /etc/logrotate.d/biim-bookings
   ```

3. **Security Updates:**
   ```bash
   # Update dependencies regularly
   npm audit fix
   npm update
   ```

## Troubleshooting

### Common Issues

#### 1. Database Connection Errors

**Symptoms:** 503 errors, database timeouts
**Solutions:**
- Check DATABASE_URL format
- Verify database server is running
- Check firewall rules
- Review database logs

#### 2. Build Failures

**Symptoms:** npm run build fails
**Solutions:**
- Clear node_modules: `rm -rf node_modules package-lock.json && npm install`
- Check Node.js version: `node --version`
- Review environment variables

#### 3. Email Service Issues

**Symptoms:** No email notifications
**Solutions:**
- Verify API keys
- Check email service status
- Review email logs
- Test email service manually

#### 4. Performance Issues

**Symptoms:** Slow load times
**Solutions:**
- Check server resources
- Optimize database queries
- Review bundle size
- Enable caching

### Debug Mode

Enable debug logging:
```bash
export LOG_LEVEL=debug
export NODE_ENV=development
npm run dev
```

### Emergency Procedures

1. **Quick Rollback:**
   ```bash
   # Vercel
   vercel rollback [deployment-url]

   # Manual
   pm2 reload biim-bookings
   ```

2. **Database Restore:**
   ```bash
   # Restore from backup
   psql -U biim_user -d biim_bookings < backup.sql
   ```

3. **Emergency Maintenance Mode:**
   ```bash
   # Add maintenance page
   echo "MAINTENANCE=true" >> .env
   pm2 restart biim-bookings
   ```

## Security Best Practices

1. **Regular Updates:**
   - Update Node.js monthly
   - Update dependencies weekly
   - Monitor security advisories

2. **Access Control:**
   - Use SSH keys instead of passwords
   - Implement 2FA where possible
   - Limit admin access

3. **Data Protection:**
   - Regular backups (daily)
   - Encrypt sensitive data
   - Monitor access logs

4. **Network Security:**
   - Use HTTPS everywhere
   - Implement CORS policies
   - Rate limit API endpoints

## Performance Optimization

1. **Database:**
   - Add indexes to frequently queried columns
   - Optimize slow queries
   - Consider read replicas

2. **Application:**
   - Enable Next.js Image Optimization
   - Implement caching strategies
   - Use CDN for static assets

3. **Monitoring:**
   - Track Core Web Vitals
   - Monitor error rates
   - Set up alerting

## Support

For deployment issues:
1. Check this documentation first
2. Review GitHub Issues
3. Check logs: `journalctl -u biim-bookings`
4. Contact support team

---

**Last Updated:** January 2025
**Version:** 1.0.0