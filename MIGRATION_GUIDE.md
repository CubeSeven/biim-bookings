# SQLite to Vercel Postgres Migration Guide

This guide provides step-by-step instructions for migrating the Biim Bookings application from SQLite to Vercel Postgres.

## Prerequisites

Before starting the migration, ensure you have:

1. **Vercel Account** with appropriate plan (Pro or Enterprise recommended for connection pooling)
2. **Vercel Postgres Database** created and configured
3. **Database Credentials** (URLs, connection strings)
4. **Node.js 18+** and **npm** installed
5. **Administrative Access** to the current SQLite database
6. **Backup Strategy** in place for rollback procedures

## Migration Overview

The migration process consists of these phases:

1. **Preparation** - Backup and export current data
2. **Setup** - Configure PostgreSQL and update schema
3. **Migration** - Transfer data to PostgreSQL
4. **Validation** - Verify data integrity
5. **Deployment** - Update application configuration
6. **Monitoring** - Set up performance monitoring

## Phase 1: Preparation

### 1.1 Create Backup of Current Database

```bash
# Create a complete backup of the SQLite database
npm run backup:sqlite

# List available backups
npm run backup:list
```

### 1.2 Export Current Data

```bash
# Export all data from SQLite to JSON format
npm run migration:export
```

This will create:
- `exports/data-export-latest.json` - Complete data export
- `exports/export-summary-{timestamp}.json` - Export summary report

### 1.3 Verify Export

Check the export files in the `exports/` directory to ensure data was exported correctly.

## Phase 2: Setup

### 2.1 Set Up Vercel Postgres

1. **Create Database**:
   - Go to Vercel Dashboard → Storage → Create Database
   - Select PostgreSQL
   - Choose region closest to your users
   - Set up connection pooling

2. **Get Connection Details**:
   - Primary connection URL (with pooling)
   - Direct connection URL (for migrations)
   - Connection limits and timeouts

### 2.2 Update Environment Variables

Create a new `.env.local` file based on `.env.postgres.example`:

```bash
# Copy the PostgreSQL environment template
cp .env.postgres.example .env.local
```

Update the following variables with your Vercel Postgres credentials:

```bash
# Primary database URL with connection pooling
DATABASE_URL="postgresql://username:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require&pgbouncer=true&connect_timeout=20"

# Direct database URL for migrations
DIRECT_URL="postgresql://username:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require&connect_timeout=20"

# Additional PostgreSQL URLs
POSTGRES_PRISMA_URL="postgresql://username:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require&pgbouncer=true&connect_timeout=20"
POSTGRES_URL_NON_POOLING="postgresql://username:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require&connect_timeout=20"
```

### 2.3 Update Prisma Schema

The schema has already been updated in `prisma/schema.prisma`:
- Changed provider from `sqlite` to `postgresql`
- Added optimized indexes for performance
- Added `directUrl` configuration

### 2.4 Generate Prisma Client

```bash
# Generate new Prisma client for PostgreSQL
npm run db:generate
```

## Phase 3: Migration

### 3.1 Apply Schema to PostgreSQL

```bash
# Push the schema to PostgreSQL
npm run db:push
```

This will create all tables, indexes, and constraints in PostgreSQL.

### 3.2 Import Data to PostgreSQL

```bash
# Import data from SQLite export to PostgreSQL
npm run migration:import
```

This process:
- Clears existing data in PostgreSQL
- Imports data in the correct order to respect foreign keys
- Handles data type conversions
- Processes data in batches to avoid memory issues

### 3.3 Validate Migration

```bash
# Run full migration validation
npm run migration:validate
```

This will:
- Compare record counts between SQLite and PostgreSQL
- Check data integrity
- Generate a validation report
- Identify any mismatches

## Phase 4: Validation

### 4.1 Review Validation Report

Check the generated report in `reports/migration-validation-latest.json`:

```json
{
  "validationDate": "2025-01-27T...",
  "totalTables": 5,
  "passedTables": 5,
  "failedTables": 0,
  "summary": {
    "totalRecords": {
      "sqlite": 1234,
      "postgres": 1234,
      "difference": 0
    },
    "status": "success"
  }
}
```

### 4.2 Validate Specific Tables (Optional)

```bash
# Validate a specific table in detail
npm run migration:validate-table User
```

### 4.3 Test Application Locally

Update your local development to use PostgreSQL:

```bash
# Start development with PostgreSQL
npm run dev
```

Test key functionality:
- User authentication
- Business creation and management
- Booking creation and management
- Email notifications

## Phase 5: Deployment

### 5.1 Update Vercel Environment Variables

In your Vercel project settings, add these environment variables:

```
DATABASE_URL=@postgres-url
DIRECT_URL=@postgres-direct-url
POSTGRES_PRISMA_URL=@postgres-prisma-url
POSTGRES_URL_NON_POOLING=@postgres-non-pooling-url
DATABASE_CONNECTION_LIMIT=@postgres-connection-limit
DATABASE_TIMEOUT=@postgres-timeout
```

### 5.2 Deploy to Staging

```bash
# Deploy to Vercel staging
vercel --env=staging
```

### 5.3 Test Staging Environment

Thoroughly test the staging environment:
- All user flows
- API endpoints
- Database operations
- Performance under load

### 5.4 Deploy to Production

```bash
# Deploy to production
vercel --prod
```

## Phase 6: Monitoring

### 6.1 Set Up Database Monitoring

The `lib/postgres-db.ts` file includes monitoring utilities:

```typescript
// Check database health
import { PostgresConnectionManager } from '../lib/postgres-db'

const health = await PostgresConnectionManager.healthCheck()
const metrics = await PostgresConnectionManager.getPerformanceMetrics()
```

### 6.2 Monitor Key Metrics

Track these metrics in production:
- Connection pool usage
- Query response times
- Error rates
- Database size growth

### 6.3 Set Up Alerts

Configure alerts for:
- High connection pool usage (>80%)
- Slow queries (>1000ms)
- Connection failures
- Database errors

## Rollback Procedures

### Emergency Rollback

If critical issues are detected after deployment:

1. **Switch back to SQLite**:
   ```bash
   # Update environment variables to point back to SQLite
   DATABASE_URL="file:./prisma/dev.db"
   ```

2. **Restore from Backup**:
   ```bash
   # Restore the most recent SQLite backup
   npm run backup:sqlite restore <backup-file-path>
   ```

3. **Redeploy**:
   ```bash
   vercel --prod
   ```

4. **Verify Functionality**:
   ```bash
   npm run test:e2e
   ```

### Partial Rollback

If only specific tables have issues:

1. **Identify Problem Tables**:
   ```bash
   npm run migration:validate-table <table-name>
   ```

2. **Re-import Specific Data**:
   ```bash
   # Clear and re-import specific table data
   npm run migration:import -- --table <table-name>
   ```

## Troubleshooting

### Common Issues

1. **Connection Timeouts**:
   - Increase `DATABASE_TIMEOUT` environment variable
   - Check connection pool settings
   - Verify network connectivity

2. **Data Type Mismatches**:
   - Review validation report for specific issues
   - Check date/time formatting
   - Verify JSON field structure

3. **Performance Issues**:
   - Check if indexes were created properly
   - Monitor query performance
   - Optimize slow queries

4. **Migration Failures**:
   - Check logs for specific error messages
   - Verify database permissions
   - Ensure sufficient disk space

### Debug Commands

```bash
# Check database connection
npm run db:studio

# View migration logs
tail -f logs/migration.log

# Test database health
curl http://localhost:3000/api/health
```

## Post-Migration Optimization

### Immediate Optimizations (Week 1)

1. **Monitor Query Performance**:
   ```typescript
   // Enable slow query logging
   process.env.ENABLE_QUERY_LOGGING = 'true'
   ```

2. **Optimize Indexes**:
   ```sql
   -- Add additional indexes based on query patterns
   CREATE INDEX CONCURRENTLY idx_booking_composite ON "Booking" (businessId, status, startTime);
   ```

3. **Tune Connection Pool**:
   ```bash
   # Adjust based on actual usage
   DATABASE_CONNECTION_LIMIT=15
   DATABASE_POOL_TIMEOUT=30
   ```

### Long-term Optimizations (Month 1)

1. **Implement Read Replicas** for analytics queries
2. **Add Database Caching** layer for frequently accessed data
3. **Set Up Automated Backups** and point-in-time recovery
4. **Implement Query Optimization** based on usage patterns

## Success Metrics

After migration, you should see:

- **Concurrent Users**: From ~10 to 1000+
- **Booking Throughput**: From ~50/min to 5000+/min
- **Response Times**: Reduce by 60-80%
- **Database Errors**: <0.1%
- **Uptime**: 99.9%+

## Support

If you encounter issues during migration:

1. Check the validation reports in `reports/`
2. Review the backup files in `backups/`
3. Consult the detailed migration plan in `POSTGRES_MIGRATION_PLAN.md`
4. Check Vercel and PostgreSQL documentation

## Conclusion

This migration provides the foundation for scaling the Biim Bookings platform to enterprise levels while maintaining data integrity and application reliability. The comprehensive validation and rollback procedures ensure a safe migration process with minimal risk.

Remember to monitor performance closely after migration and optimize based on actual usage patterns.