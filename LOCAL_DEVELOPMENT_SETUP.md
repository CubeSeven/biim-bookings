# Local Development Setup Guide

This guide provides step-by-step instructions for setting up the Biim Bookings application locally with either SQLite or PostgreSQL database, ensuring 100% functionality.

## Prerequisites

Before starting, ensure you have:

1. **Node.js 18+** and **npm** installed
2. **PostgreSQL** installed (if using PostgreSQL locally)
3. **Git** for version control
4. **VS Code** or preferred code editor

## Quick Start Options

### Option 1: SQLite Development (Current Setup)

```bash
# Clone and setup with SQLite
git clone <repository-url>
cd biim-bookings
npm install
npm run local:setup-sqlite
npm run local:test-sqlite
npm run dev
```

### Option 2: PostgreSQL Development (Migration Ready)

```bash
# Clone and setup with PostgreSQL
git clone <repository-url>
cd biim-bookings
npm install
npm run local:setup-postgres
npm run local:test-postgres
npm run dev
```

### Option 3: Full Setup with Testing

```bash
# Complete setup with all tests
npm run local:full-sqlite    # For SQLite development
# OR
npm run local:full-postgres   # For PostgreSQL development
```

## Detailed Setup Instructions

### Step 1: Environment Setup

1. **Clone Repository**:
   ```bash
   git clone <repository-url>
   cd biim-bookings
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Environment Configuration**:
   
   For **SQLite** (default):
   ```bash
   # Copy environment template
   cp .env.example .env.local
   
   # Update with your values
   NEXTAUTH_SECRET=your-secret-key
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   RESEND_API_KEY=your-resend-key
   EMAIL_FROM=noreply@yourdomain.com
   CRON_SECRET=your-cron-secret
   ```
   
   For **PostgreSQL**:
   ```bash
   # Copy PostgreSQL environment template
   cp .env.postgres.example .env.local
   
   # Update with your PostgreSQL credentials
   DATABASE_URL="postgresql://username:password@localhost:5432/biim_bookings?sslmode=prefer"
   DIRECT_URL="postgresql://username:password@localhost:5432/biim_bookings?sslmode=prefer"
   ```

### Step 2: Database Setup

#### SQLite Setup (Recommended for Development)

```bash
# Setup SQLite environment
npm run local:setup-sqlite

# This will:
# - Create necessary directories
# - Generate Prisma client
# - Setup database schema
# - Create seed data
# - Validate setup
```

#### PostgreSQL Setup (Production-like Environment)

```bash
# Setup PostgreSQL environment
npm run local:setup-postgres

# This will:
# - Create necessary directories
# - Backup current data (if migrating)
# - Generate Prisma client
# - Setup database schema
# - Create seed data
# - Validate setup
```

### Step 3: Validation and Testing

#### Run Automated Tests

```bash
# Test SQLite setup
npm run local:test-sqlite

# Test PostgreSQL setup
npm run local:test-postgres
```

The test suite includes:
- ✅ Database Connection
- ✅ User Operations
- ✅ Business Operations
- ✅ Booking Operations
- ✅ Health Endpoint

#### Manual Testing

1. **Start Development Server**:
   ```bash
   npm run dev
   ```

2. **Access Application**:
   - Main App: http://localhost:3000
   - Admin Panel: http://localhost:3000/admin
   - API Health: http://localhost:3000/api/health/postgres

3. **Test Key Features**:
   - User registration and login
   - Business creation and management
   - Booking creation and management
   - Email notifications
   - Admin dashboard functionality

### Step 4: Health Monitoring

#### Check Database Health

```bash
# Check health status
npm run health:check

# Test database connection
npm run health:test
```

#### Health Endpoint Response

Expected response for healthy PostgreSQL:
```json
{
  "status": "healthy",
  "timestamp": "2025-01-27T...",
  "database": {
    "type": "postgresql",
    "connection": true,
    "health": {
      "status": "healthy",
      "responseTime": 45,
      "poolStatus": {
        "total_connections": 5,
        "active_connections": 2,
        "idle_connections": 3
      }
    }
  },
  "performance": {
    "responseTime": 45,
    "status": "optimal"
  }
}
```

## Development Workflow

### Daily Development

1. **Start Development**:
   ```bash
   npm run dev
   ```

2. **Database Management**:
   ```bash
   # View database in Prisma Studio
   npm run db:studio
   
   # Reset database (if needed)
   npm run db:reset
   
   # Generate new migrations
   npm run db:migrate
   ```

3. **Testing**:
   ```bash
   # Run type checking
   npm run type-check
   
   # Run linting
   npm run lint
   
   # Test database operations
   npm run local:test
   ```

### Migration Development (SQLite → PostgreSQL)

1. **Prepare Migration**:
   ```bash
   # Backup current SQLite data
   npm run backup:sqlite
   
   # Export SQLite data
   npm run migration:export
   ```

2. **Setup PostgreSQL**:
   ```bash
   # Setup PostgreSQL environment
   npm run local:setup-postgres
   
   # Import data to PostgreSQL
   npm run migration:import
   
   # Validate migration
   npm run migration:validate
   ```

3. **Test Migration**:
   ```bash
   # Test application with PostgreSQL
   npm run local:test-postgres
   
   # Start development with PostgreSQL
   npm run dev
   ```

## Troubleshooting

### Common Issues

#### Database Connection Issues

**SQLite**:
```bash
# Check if database file exists
ls -la prisma/dev.db

# Reset database
npm run db:reset

# Check permissions
chmod 664 prisma/dev.db
```

**PostgreSQL**:
```bash
# Check PostgreSQL service
brew services list | grep postgresql  # macOS
sudo systemctl status postgresql     # Linux

# Test connection
psql -h localhost -U username -d biim_bookings

# Check environment variables
cat .env.local | grep DATABASE_URL
```

#### Prisma Issues

```bash
# Regenerate Prisma client
npm run db:generate

# Push schema changes
npm run db:push

# Check schema
npx prisma db pull
```

#### Application Issues

```bash
# Clear Next.js cache
rm -rf .next

# Reinstall dependencies
npm run clean
npm install

# Check logs
npm run dev 2>&1 | tee dev.log
```

### Performance Issues

#### Slow Database Queries

1. **Enable Query Logging**:
   ```bash
   # Add to .env.local
   ENABLE_QUERY_LOGGING=true
   ```

2. **Check Database Health**:
   ```bash
   npm run health:check
   ```

3. **Optimize Database**:
   ```bash
   curl -X POST http://localhost:3000/api/health/postgres \
     -H 'Content-Type: application/json' \
     -d '{"action": "optimize"}'
   ```

#### Memory Issues

1. **Check Node.js Memory**:
   ```bash
   node --max-old-space-size=4096 node_modules/.bin/next dev
   ```

2. **Monitor Memory Usage**:
   ```bash
   # Install and use memory monitoring
   npm install -g pm2
   pm2 start npm --name "biim-dev" -- run dev
   pm2 monit
   ```

## Development Best Practices

### Code Quality

1. **Type Safety**:
   ```bash
   # Always run type checking
   npm run type-check
   ```

2. **Code Formatting**:
   ```bash
   # Use consistent formatting
   npm run lint -- --fix
   ```

3. **Testing**:
   ```bash
   # Test before committing
   npm run local:test
   ```

### Database Management

1. **Regular Backups**:
   ```bash
   # Backup before major changes
   npm run backup:sqlite
   # or
   npm run backup:postgres
   ```

2. **Schema Changes**:
   ```bash
   # Always test schema changes locally
   npm run db:push
   npm run local:test
   ```

3. **Performance Monitoring**:
   ```bash
   # Regular health checks
   npm run health:check
   ```

### Environment Management

1. **Separate Environments**:
   ```bash
   # Development
   cp .env.example .env.local
   
   # Staging
   cp .env.example .env.staging
   
   # Production
   cp .env.example .env.production
   ```

2. **Secret Management**:
   ```bash
   # Never commit secrets
   echo ".env.local" >> .gitignore
   echo ".env.staging" >> .gitignore
   echo ".env.production" >> .gitignore
   ```

## Production Deployment Preparation

### Pre-deployment Checklist

1. **Database Migration**:
   ```bash
   # Export current data
   npm run migration:export
   
   # Validate migration
   npm run migration:validate
   ```

2. **Application Testing**:
   ```bash
   # Full application test
   npm run local:test
   
   # Build test
   npm run build
   ```

3. **Performance Validation**:
   ```bash
   # Health check
   npm run health:check
   
   # Load testing (if needed)
   npm run test:load
   ```

### Environment Variables for Production

```bash
# Required production variables
NEXT_PUBLIC_APP_URL=https://your-app.vercel.app
NEXTAUTH_URL=https://your-app.vercel.app
DATABASE_URL=postgresql://user:pass@host:5432/db
DIRECT_URL=postgresql://user:pass@host:5432/db
NEXTAUTH_SECRET=production-secret-key
RESEND_API_KEY=production-resend-key
EMAIL_FROM=noreply@yourdomain.com
CRON_SECRET=production-cron-secret
```

## Support and Resources

### Documentation

- [Migration Guide](MIGRATION_GUIDE.md) - Complete migration instructions
- [Migration Plan](POSTGRES_MIGRATION_PLAN.md) - Technical migration details
- [Database Implementation](docs/DATABASE_IMPLEMENTATION.md) - Database architecture
- [API Documentation](docs/API_DOCUMENTATION.md) - API reference

### Troubleshooting Resources

- [Prisma Documentation](https://www.prisma.io/docs/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [Next.js Documentation](https://nextjs.org/docs/)
- [Vercel Documentation](https://vercel.com/docs/)

### Community Support

- GitHub Issues - Report bugs and request features
- Discord Community - Get help from other developers
- Stack Overflow - Search for common issues

## Conclusion

This setup ensures your Biim Bookings application runs 100% functional locally with either SQLite or PostgreSQL. The comprehensive testing suite and health monitoring provide confidence in the setup before moving to staging or production environments.

Regular use of the testing and validation scripts will catch issues early and ensure smooth development workflow.