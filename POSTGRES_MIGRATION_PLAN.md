# SQLite to Vercel Postgres Migration Plan

## Executive Summary

This document outlines a comprehensive migration strategy from SQLite to Vercel Postgres to address critical scalability limitations in the Biim Bookings application. The migration will enable concurrent operations, support Vercel's serverless environment, and provide the foundation for scaling to 1000+ concurrent users.

## Current Database Limitations

Based on the analysis in IMPROVEMENTS.md, the current SQLite implementation has these critical limitations:

1. **Single-writer limitation**: Prevents concurrent operations
2. **No replication or clustering**: Single point of failure
3. **Performance degradation**: With multiple simultaneous connections
4. **Vercel incompatibility**: Not supported in serverless environment
5. **No connection pooling**: Inefficient for serverless cold starts
6. **Limited indexing**: Suboptimal query performance

## Migration Strategy Overview

### Phase 1: Preparation (Days 1-2)
- Database schema optimization for PostgreSQL
- Migration tooling setup
- Staging environment preparation
- Backup procedures documentation

### Phase 2: Development Migration (Days 3-4)
- Schema updates and compatibility fixes
- Connection pooling implementation
- Performance optimization with indexes
- Testing in staging environment

### Phase 3: Production Migration (Day 5)
- Zero-downtime migration execution
- Production validation
- Monitoring setup
- Rollback procedures (if needed)

## Detailed Implementation Plan

### 1. Schema Updates for PostgreSQL Compatibility

#### Changes Required:
- Update `prisma/schema.prisma` provider from `sqlite` to `postgresql`
- Modify column types for PostgreSQL compatibility
- Update JSON column types from `JSON` to `Json` (already correct)
- Add PostgreSQL-specific indexes for performance
- Update sequence handling for auto-increment fields

#### Key Schema Optimizations:
```prisma
// Updated indexes for performance
model Booking {
  // ... existing fields
  
  @@index([businessId, startTime]) // For availability checks
  @@index([status, startTime])     // For status-based queries
  @@index([customerEmail])          // For customer lookups
  @@index([businessId, customerEmail]) // For business customer queries
}

model Business {
  // ... existing fields
  
  @@index([businessType, timezone]) // Composite index
  @@index([ownerId])               // For owner lookups
}
```

### 2. Connection Pooling Configuration

#### Implementation:
```typescript
// lib/db.ts - Enhanced with connection pooling
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  // Connection pooling for PostgreSQL
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
  // Optimized for serverless
  __internal: {
    engine: {
      connectionLimit: 10, // Adjust based on Vercel plan
    },
  },
})

// Connection management for serverless
export async function disconnectPrisma() {
  if (process.env.NODE_ENV === 'production') {
    await prisma.$disconnect()
  }
}
```

### 3. Migration Scripts

#### Data Export Script:
```typescript
// scripts/export-sqlite.ts
import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'

const sqlite = new PrismaClient({
  datasources: {
    db: {
      url: 'file:./prisma/dev.db',
    },
  },
})

async function exportData() {
  const tables = ['User', 'Account', 'Business', 'Booking', 'EmailLog']
  const exportData: any = {}

  for (const table of tables) {
    // @ts-ignore
    exportData[table] = await sqlite[table].findMany()
  }

  fs.writeFileSync(
    path.join(__dirname, 'data-export.json'),
    JSON.stringify(exportData, null, 2)
  )
  
  console.log('Data exported successfully')
}

exportData().catch(console.error)
```

#### Data Import Script:
```typescript
// scripts/import-postgres.ts
import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'

const postgres = new PrismaClient()

async function importData() {
  const data = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'data-export.json'), 'utf8')
  )

  // Import in correct order to respect foreign keys
  await postgres.user.createMany({ data: data.User })
  await postgres.account.createMany({ data: data.Account })
  await postgres.business.createMany({ data: data.Business })
  await postgres.booking.createMany({ data: data.Booking })
  await postgres.emailLog.createMany({ data: data.EmailLog })
  
  console.log('Data imported successfully')
}

importData().catch(console.error)
```

### 4. Environment Configuration Updates

#### .env.local Updates:
```bash
# PostgreSQL Configuration
DATABASE_URL="postgresql://username:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require&connect_timeout=20"
DIRECT_URL="postgresql://username:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require&connect_timeout=20"

# Connection Pooling (Vercel Postgres)
POSTGRES_PRISMA_URL="postgresql://username:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require&pgbouncer=true&connect_timeout=20"
POSTGRES_URL_NON_POOLING="postgresql://username:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require&connect_timeout=20"

# Database Connection Settings
DATABASE_CONNECTION_LIMIT=10
DATABASE_POOL_TIMEOUT=20
```

#### vercel.json Updates:
```json
{
  "env": {
    "DATABASE_URL": "@postgres-url",
    "DIRECT_URL": "@postgres-direct-url",
    "POSTGRES_PRISMA_URL": "@postgres-prisma-url",
    "POSTGRES_URL_NON_POOLING": "@postgres-non-pooling-url"
  }
}
```

### 5. Zero-Downtime Migration Strategy

#### Migration Steps:
1. **Preparation (2 hours)**
   - Create Vercel Postgres database
   - Set up read replica for testing
   - Prepare migration scripts
   - Create database backups

2. **Schema Migration (1 hour)**
   - Apply schema changes to PostgreSQL
   - Validate structure matches SQLite
   - Test with sample data

3. **Data Migration (2-4 hours)**
   - Export data from SQLite
   - Transform data if needed
   - Import to PostgreSQL
   - Validate data integrity

4. **Cutover (30 minutes)**
   - Update environment variables
   - Deploy with new database
   - Run smoke tests
   - Monitor performance

5. **Validation (1 hour)**
   - Full application testing
   - Performance benchmarking
   - Error monitoring
   - Rollback preparation

### 6. Performance Optimizations

#### Additional Indexes:
```sql
-- Performance-critical indexes for PostgreSQL
CREATE INDEX CONCURRENTLY idx_booking_business_start_time ON "Booking" (businessId, "startTime");
CREATE INDEX CONCURRENTLY idx_booking_status_start_time ON "Booking" (status, "startTime");
CREATE INDEX CONCURRENTLY idx_booking_customer_email ON "Booking" (customerEmail);
CREATE INDEX CONCURRENTLY idx_business_owner_id ON "Business" (ownerId);
CREATE INDEX CONCURRENTLY idx_business_type_timezone ON "Business" (businessType, timezone);
CREATE INDEX CONCURRENTLY idx_email_log_booking_id ON "EmailLog" (bookingId);
CREATE INDEX CONCURRENTLY idx_email_log_status_created ON "EmailLog" (status, "createdAt");
```

#### Query Optimizations:
```typescript
// Optimized availability check with PostgreSQL
static async checkAvailabilityOptimized(
  businessId: number,
  startTime: Date,
  endTime?: Date,
  peopleCount?: number
) {
  return await prisma.$queryRaw`
    SELECT 
      COUNT(*) as reservation_count,
      COALESCE(SUM(people_count), 0) as people_count_used
    FROM "Booking" 
    WHERE businessId = ${businessId}
      AND status IN ('CONFIRMED', 'PENDING')
      AND (
        (start_time >= ${startTime} AND start_time < ${endTime})
        OR (start_time < ${startTime} AND end_time > ${startTime})
      )
  `
}
```

### 7. Monitoring and Observability

#### Database Health Check:
```typescript
// lib/postgres-health.ts
export class PostgresHealthService {
  static async healthCheck() {
    try {
      const start = Date.now()
      await prisma.$queryRaw`SELECT 1 as health_check`
      const responseTime = Date.now() - start
      
      // Check connection pool status
      const poolStatus = await prisma.$queryRaw`
        SELECT 
          count(*) as active_connections,
          max(state) as connection_state
        FROM pg_stat_activity 
        WHERE state = 'active'
      `
      
      return {
        status: 'healthy',
        responseTime,
        poolStatus,
        timestamp: new Date().toISOString()
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      }
    }
  }
  
  static async getPerformanceMetrics() {
    return await prisma.$queryRaw`
      SELECT 
        schemaname,
        tablename,
        seq_scan,
        seq_tup_read,
        idx_scan,
        idx_tup_fetch
      FROM pg_stat_user_tables
      ORDER BY seq_scan DESC
      LIMIT 10
    `
  }
}
```

### 8. Rollback Procedures

#### Emergency Rollback:
```bash
# 1. Switch back to SQLite
export DATABASE_URL="file:./prisma/dev.db"

# 2. Restore from backup (if needed)
cp backups/dev.db.backup prisma/dev.db

# 3. Rebuild and redeploy
npm run build
vercel --prod

# 4. Verify application functionality
npm run test:e2e
```

#### Data Validation Script:
```typescript
// scripts/validate-migration.ts
async function validateMigration() {
  const sqliteCount = await sqlite.booking.count()
  const postgresCount = await postgres.booking.count()
  
  if (sqliteCount !== postgresCount) {
    throw new Error(`Data mismatch: SQLite=${sqliteCount}, Postgres=${postgresCount}`)
  }
  
  // Validate specific critical records
  const criticalBookings = await postgres.booking.findMany({
    where: { status: 'CONFIRMED' }
  })
  
  console.log(`Validated ${criticalBookings.length} confirmed bookings`)
}
```

## Risk Mitigation

### Technical Risks:
1. **Data Loss**: Multiple backups and validation steps
2. **Downtime**: Zero-downtime migration strategy
3. **Performance Issues**: Extensive testing and monitoring
4. **Connection Issues**: Connection pooling and retry logic

### Business Risks:
1. **Booking Disruptions**: Maintain read-only mode during migration
2. **Customer Impact**: Communicate maintenance window if needed
3. **Revenue Impact**: Minimize migration time and rollback capability

## Success Metrics

### Performance Improvements:
- **Concurrent Users**: From ~10 to 1000+
- **Booking Throughput**: From ~50/min to 5000+/min
- **Response Times**: Reduce by 60-80%
- **Database Queries**: 3-5x faster with proper indexing
- **Uptime**: Improve to 99.9%+

### Technical Metrics:
- **Connection Pool Efficiency**: >90%
- **Query Performance**: <100ms average response
- **Error Rate**: <0.1% database errors
- **Scalability**: Linear scaling with load

## Post-Migration Optimization

### Immediate (Week 1):
- Monitor query performance
- Optimize slow queries
- Fine-tune connection pool settings
- Set up alerting for anomalies

### Short-term (Month 1):
- Implement read replicas for analytics
- Add database caching layer
- Optimize frequently accessed queries
- Set up automated backups

### Long-term (Quarter 1):
- Consider database sharding for massive scale
- Implement advanced monitoring
- Optimize for specific business patterns
- Plan for multi-region deployment

## Timeline

| Phase | Duration | Start Date | End Date |
|-------|----------|------------|----------|
| Preparation | 2 days | Day 1 | Day 2 |
| Development Migration | 2 days | Day 3 | Day 4 |
| Production Migration | 1 day | Day 5 | Day 5 |
| Validation & Monitoring | 1 week | Day 6 | Day 12 |
| Optimization | 1 month | Day 13 | Day 43 |

## Resource Requirements

### Personnel:
- Database Administrator (Migration lead)
- Backend Developer (Schema updates)
- DevOps Engineer (Infrastructure)
- QA Engineer (Testing)

### Tools:
- Vercel Postgres (Production)
- Database migration tools
- Monitoring and alerting
- Backup and recovery tools

## Conclusion

This migration plan provides a comprehensive approach to addressing the critical SQLite limitations while ensuring minimal risk and maximum performance improvement. The phased approach allows for thorough testing and validation at each stage, ensuring a successful migration to Vercel Postgres.

The migration will unlock the full potential of the Biim Bookings platform, enabling it to scale to support enterprise-level operations while maintaining the reliability and performance expected by customers.