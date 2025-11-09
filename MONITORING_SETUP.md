# Monitoring and Error Tracking Setup Guide

## 📊 Monitoring Options for Your Biim Bookings App

### 1. Vercel Analytics (Built-in)

#### Setup
1. Go to Vercel Dashboard → Your Project → Analytics
2. Enable Vercel Analytics
3. No additional configuration required

#### What You Get
- Page views and unique visitors
- Web Vitals (LCP, FID, CLS)
- Top pages and referrers
- Geographic data
- Device and browser breakdown

#### Access Data
```javascript
// Access analytics in your components
import { Analytics } from '@vercel/analytics/react';

function MyComponent() {
  return (
    <div>
      <Analytics />
      {/* Your component content */}
    </div>
  );
}
```

### 2. Sentry (Error Monitoring)

#### Setup
1. Create Sentry account at [sentry.io](https://sentry.io)
2. Create new Next.js project
3. Install Sentry SDK:
```bash
npm install @sentry/nextjs
```

4. Configure environment variables:
```bash
SENTRY_DSN="https://your-dsn@sentry.io/project-id"
SENTRY_AUTH_TOKEN="your-auth-token"
```

5. Update `next.config.js`:
```javascript
const { withSentryConfig } = require('@sentry/nextjs');

module.exports = withSentryConfig({
  // Your existing config
});
```

6. Create `sentry.client.config.js` and `sentry.server.config.js`:
```javascript
// sentry.client.config.js
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
});
```

#### Benefits
- Real-time error tracking
- Performance monitoring
- User session recording
- Release tracking
- Alerting

### 3. Custom Monitoring Dashboard

#### Health Check Endpoint
Your app already includes `/api/health` and `/api/health/postgres`

#### Monitoring Script
Create a monitoring script to check app health:

```javascript
// scripts/monitor.js
const https = require('https');

async function checkHealth() {
  try {
    const response = await fetch('https://your-domain.vercel.app/api/health');
    const data = await response.json();
    
    console.log('Health Check:', {
      status: data.status,
      timestamp: new Date().toISOString(),
      database: data.database
    });
    
    return data.status === 'healthy';
  } catch (error) {
    console.error('Health check failed:', error);
    return false;
  }
}

// Run health check
checkHealth();
```

## 🔔 Alerting Setup

### Vercel Alerts
1. Go to Vercel Dashboard → Settings → Alerts
2. Configure alerts for:
   - Deployment failures
   - Function timeouts
   - Error rate increases

### Sentry Alerts
1. Go to Sentry → Settings → Alerts
2. Configure alerts for:
   - Error rate thresholds
   - Performance issues
   - New issue detection

### Custom Email Alerts
Update your cron job to send alerts on failures:

```typescript
// app/api/cron/health-check/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { EmailSender } from '@/lib/email-sender'

export async function POST(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const apiKey = searchParams.get('key')
  
  if (apiKey !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  
  try {
    const healthResponse = await fetch(`${process.env.NEXTAUTH_URL}/api/health`)
    const health = await healthResponse.json()
    
    if (health.status !== 'healthy') {
      await EmailSender.sendEmail(
        'BOOKING_CONFIRMATION', // Using existing email type
        process.env.ADMIN_EMAIL || 'admin@yourdomain.com',
        'System Administrator',
        {
          businessName: 'Biim Bookings System',
          customerName: 'Admin',
          customerEmail: process.env.ADMIN_EMAIL,
          peopleCount: 1,
          startTime: new Date(),
          endTime: new Date(),
          status: 'SYSTEM_ALERT'
        }
      )
    }
    
    return NextResponse.json({ status: 'checked', health })
  } catch (error) {
    console.error('Health check cron failed:', error)
    return NextResponse.json({ error: 'Health check failed' }, { status: 500 })
  }
}
```

## 📈 Performance Monitoring

### Key Metrics to Track

#### Application Performance
- Page load times
- API response times
- Database query performance
- Real-time connection quality

#### Business Metrics
- Booking conversion rate
- Email delivery rates
- User engagement
- Error rates

### Custom Performance Tracking

Add performance tracking to your components:

```typescript
// hooks/usePerformanceTracking.ts
import { useEffect, useRef } from 'react';

export function usePerformanceTracking(componentName: string) {
  const renderStart = useRef<number>();
  
  useEffect(() => {
    renderStart.current = performance.now();
    
    return () => {
      const renderTime = performance.now() - (renderStart.current || 0);
      console.log(`${componentName} render time: ${renderTime.toFixed(2)}ms`);
      
      // Send to analytics service
      if (window.gtag) {
        window.gtag('event', 'component_render_time', {
          component_name: componentName,
          render_time: Math.round(renderTime)
        });
      }
    };
  });
}
```

## 🔍 Log Management

### Structured Logging
Update your logging to be more structured:

```typescript
// lib/logger.ts
export interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'debug';
  component: string;
  message: string;
  data?: any;
  userId?: string;
  requestId?: string;
}

class Logger {
  static log(entry: Omit<LogEntry, 'timestamp'>) {
    const logEntry: LogEntry = {
      ...entry,
      timestamp: new Date().toISOString(),
    };
    
    console.log(JSON.stringify(logEntry));
    
    // Send to external logging service in production
    if (process.env.NODE_ENV === 'production') {
      this.sendToLogService(logEntry);
    }
  }
  
  static info(component: string, message: string, data?: any) {
    this.log({ level: 'info', component, message, data });
  }
  
  static error(component: string, message: string, error?: any) {
    this.log({ 
      level: 'error', 
      component, 
      message, 
      data: { error: error?.stack || error }
    });
  }
  
  private static sendToLogService(entry: LogEntry) {
    // Send to your preferred logging service
    // (e.g., Logtail, Papertrail, Datadog)
  }
}

// Usage example
Logger.info('BookingService', 'Booking created successfully', { bookingId: 123 });
Logger.error('EmailService', 'Failed to send email', error);
```

## 📱 Real User Monitoring

### User Experience Tracking
Track real user interactions:

```typescript
// lib/user-analytics.ts
export interface UserEvent {
  type: 'booking_created' | 'booking_cancelled' | 'login' | 'logout';
  userId?: string;
  timestamp: number;
  data?: any;
}

class UserAnalytics {
  static track(event: UserEvent) {
    // Send to analytics
    if (process.env.NODE_ENV === 'production') {
      fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event)
      });
    }
  }
}

// Usage in components
UserAnalytics.track({
  type: 'booking_created',
  userId: user?.id,
  data: { businessId: booking.businessId, peopleCount: booking.peopleCount }
});
```

## 🚨 Error Boundaries

### React Error Boundary
Add error boundaries to catch and report errors:

```typescript
// components/ErrorBoundary.tsx
import React from 'react';
import { Logger } from '@/lib/logger';

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<{children: React.ReactNode}, State> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    Logger.error('ErrorBoundary', 'Component error caught', {
      error: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-fallback">
          <h2>Something went wrong.</h2>
          <p>Please refresh the page and try again.</p>
        </div>
      );
    }

    return this.props.children;
  }
}
```

## 📋 Monitoring Checklist

### Pre-Deployment
- [ ] Vercel Analytics enabled
- [ ] Sentry project created (optional)
- [ ] Error boundaries implemented
- [ ] Structured logging added
- [ ] Health check endpoints tested
- [ ] Performance tracking implemented

### Post-Deployment
- [ ] Monitor error rates
- [ ] Check performance metrics
- [ ] Verify alerting works
- [ ] Test error reporting
- [ ] Monitor user analytics

---

## 🎯 Recommended Monitoring Stack

### For Production
1. **Vercel Analytics** - Basic metrics and performance
2. **Sentry** - Error tracking and performance
3. **Custom health checks** - Application monitoring
4. **Email alerts** - Critical issue notifications

### For Development
1. **Console logging** - Debug information
2. **React DevTools** - Component debugging
3. **Network tab** - API monitoring
4. **Performance tab** - Load time analysis

---

**Your Biim Bookings app is ready for comprehensive monitoring!** 📊