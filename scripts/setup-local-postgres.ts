import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'

interface SetupConfig {
  databaseType: 'sqlite' | 'postgres'
  skipBackup?: boolean
  skipMigration?: boolean
}

export class LocalPostgresSetup {
  /**
   * Set up local development environment for PostgreSQL
   */
  static async setupLocalEnvironment(config: SetupConfig = { databaseType: 'postgres' }) {
    console.log('🚀 Setting up local development environment...')
    
    try {
      // 1. Create necessary directories
      await this.createDirectories()
      
      // 2. Backup current data if using SQLite
      if (config.databaseType === 'sqlite' && !config.skipBackup) {
        await this.backupCurrentData()
      }
      
      // 3. Set up environment variables
      await this.setupEnvironmentVariables(config.databaseType)
      
      // 4. Generate Prisma client
      await this.generatePrismaClient()
      
      // 5. Setup database schema
      if (!config.skipMigration) {
        await this.setupDatabaseSchema(config.databaseType)
      }
      
      // 6. Validate setup
      await this.validateSetup(config.databaseType)
      
      // 7. Create development seed data if needed
      await this.setupSeedData(config.databaseType)
      
      console.log('✅ Local development environment setup completed!')
      console.log('\n📋 Next steps:')
      console.log('1. Run "npm run dev" to start the development server')
      console.log('2. Visit http://localhost:3000/api/health/postgres to check database health')
      console.log('3. Test application functionality')
      
      return { success: true, databaseType: config.databaseType }
      
    } catch (error) {
      console.error('❌ Setup failed:', error)
      throw error
    }
  }

  /**
   * Create necessary directories
   */
  private static async createDirectories() {
    const directories = [
      'backups',
      'exports',
      'imports',
      'reports',
      'logs'
    ]
    
    for (const dir of directories) {
      const dirPath = path.join(__dirname, '..', dir)
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true })
        console.log(`📁 Created directory: ${dir}`)
      }
    }
  }

  /**
   * Backup current SQLite data
   */
  private static async backupCurrentData() {
    console.log('💾 Backing up current SQLite data...')
    
    try {
      const { DatabaseBackupService } = await import('./backup-database')
      const backup = await DatabaseBackupService.createBackup({ type: 'sqlite' })
      console.log(`✅ SQLite backup created: ${backup.backupPath}`)
    } catch (error) {
      console.warn('⚠️  Warning: Could not create SQLite backup:', error)
    }
  }

  /**
   * Setup environment variables
   */
  private static async setupEnvironmentVariables(databaseType: 'sqlite' | 'postgres') {
    console.log(`⚙️  Setting up environment variables for ${databaseType}...`)
    
    const envPath = path.join(__dirname, '..', '.env.local')
    let envContent = ''
    
    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, 'utf8')
    }
    
    // Update database URL based on type
    if (databaseType === 'postgres') {
      // Check if PostgreSQL URL is already configured
      if (!envContent.includes('postgresql://')) {
        console.log('⚠️  PostgreSQL DATABASE_URL not found in .env.local')
        console.log('Please set up PostgreSQL database and update your .env.local file')
        console.log('You can use .env.postgres.example as a template')
        
        // Create a template .env.local if it doesn't exist
        if (!fs.existsSync(envPath)) {
          const templatePath = path.join(__dirname, '..', '.env.postgres.example')
          if (fs.existsSync(templatePath)) {
            fs.copyFileSync(templatePath, envPath)
            console.log(`📝 Created .env.local from PostgreSQL template`)
          }
        }
      } else {
        console.log('✅ PostgreSQL DATABASE_URL found in .env.local')
      }
    } else {
      // SQLite configuration
      const sqliteUrl = 'file:./prisma/dev.db'
      if (!envContent.includes(sqliteUrl)) {
        envContent = envContent.replace(/DATABASE_URL=.*/g, `DATABASE_URL="${sqliteUrl}"`)
        fs.writeFileSync(envPath, envContent)
        console.log('✅ Updated DATABASE_URL for SQLite')
      }
    }
    
    // Ensure other required environment variables
    const requiredVars = [
      'NEXTAUTH_SECRET',
      'NEXT_PUBLIC_APP_URL',
      'RESEND_API_KEY',
      'EMAIL_FROM',
      'CRON_SECRET'
    ]
    
    for (const varName of requiredVars) {
      if (!envContent.includes(`${varName}=`)) {
        console.log(`⚠️  Missing environment variable: ${varName}`)
      }
    }
  }

  /**
   * Generate Prisma client
   */
  private static async generatePrismaClient() {
    console.log('🔧 Generating Prisma client...')
    
    try {
      execSync('npm run db:generate', { stdio: 'inherit' })
      console.log('✅ Prisma client generated successfully')
    } catch (error) {
      throw new Error('Failed to generate Prisma client')
    }
  }

  /**
   * Setup database schema
   */
  private static async setupDatabaseSchema(databaseType: 'sqlite' | 'postgres') {
    console.log(`🗄️  Setting up ${databaseType} database schema...`)
    
    try {
      if (databaseType === 'postgres') {
        // For PostgreSQL, we need to push the schema
        execSync('npm run db:push', { stdio: 'inherit' })
        console.log('✅ PostgreSQL schema pushed successfully')
      } else {
        // For SQLite, just ensure the database exists
        const dbPath = path.join(__dirname, '..', 'prisma', 'dev.db')
        if (!fs.existsSync(dbPath)) {
          execSync('npm run db:push', { stdio: 'inherit' })
          console.log('✅ SQLite database created successfully')
        } else {
          console.log('✅ SQLite database already exists')
        }
      }
    } catch (error) {
      throw new Error(`Failed to setup ${databaseType} schema`)
    }
  }

  /**
   * Validate the setup
   */
  private static async validateSetup(databaseType: 'sqlite' | 'postgres') {
    console.log(`🔍 Validating ${databaseType} setup...`)
    
    try {
      let prisma: PrismaClient
      
      if (databaseType === 'postgres') {
        const { prisma: postgresPrisma } = await import('../lib/postgres-db')
        prisma = postgresPrisma
      } else {
        prisma = new PrismaClient({
          datasources: {
            db: {
              url: 'file:./prisma/dev.db',
            },
          },
        })
      }
      
      // Test basic connectivity
      await prisma.$queryRaw`SELECT 1 as test`
      console.log('✅ Database connection successful')
      
      // Test basic operations
      const userCount = await prisma.user.count()
      console.log(`✅ Database query successful (found ${userCount} users)`)
      
      if (databaseType === 'sqlite') {
        await prisma.$disconnect()
      }
      
    } catch (error) {
      throw new Error(`Database validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Setup seed data for development
   */
  private static async setupSeedData(databaseType: 'sqlite' | 'postgres') {
    console.log(`🌱 Setting up seed data for ${databaseType}...`)
    
    try {
      // Check if seed data already exists
      let prisma: PrismaClient
      
      if (databaseType === 'postgres') {
        const { prisma: postgresPrisma } = await import('../lib/postgres-db')
        prisma = postgresPrisma
      } else {
        prisma = new PrismaClient({
          datasources: {
            db: {
              url: 'file:./prisma/dev.db',
            },
          },
        })
      }
      
      const userCount = await prisma.user.count()
      const businessCount = await prisma.business.count()
      
      if (userCount === 0 || businessCount === 0) {
        console.log('📝 No seed data found, creating development data...')
        
        // Create a test user
        const testUser = await prisma.user.create({
          data: {
            email: 'dev@biimbookings.com',
            name: 'Development User',
            role: 'BUSINESS_OWNER',
            emailVerified: true,
            active: true,
          },
        })
        
        // Create a test business
        await prisma.business.create({
          data: {
            name: 'Development Business',
            businessType: 'RESTAURANT',
            timezone: 'America/New_York',
            contactEmail: 'dev@biimbookings.com',
            ownerId: testUser.id,
            settingsCapacityJson: {
              maxReservations: 20,
              maxPeople: 50,
            },
            settingsHoursJson: {
              monday: { open: '09:00', close: '22:00' },
              tuesday: { open: '09:00', close: '22:00' },
              wednesday: { open: '09:00', close: '22:00' },
              thursday: { open: '09:00', close: '22:00' },
              friday: { open: '09:00', close: '22:00' },
              saturday: { open: '10:00', close: '23:00' },
              sunday: { open: '10:00', close: '21:00' },
            },
          },
        })
        
        console.log('✅ Development seed data created')
      } else {
        console.log(`✅ Seed data already exists (${userCount} users, ${businessCount} businesses)`)
      }
      
      if (databaseType === 'sqlite') {
        await prisma.$disconnect()
      }
      
    } catch (error) {
      console.warn('⚠️  Warning: Could not setup seed data:', error)
    }
  }

  /**
   * Test complete application functionality
   */
  static async testApplicationFunctionality(databaseType: 'sqlite' | 'postgres') {
    console.log(`🧪 Testing application functionality with ${databaseType}...`)
    
    const tests = [
      { name: 'Database Connection', test: () => this.testDatabaseConnection(databaseType) },
      { name: 'User Operations', test: () => this.testUserOperations(databaseType) },
      { name: 'Business Operations', test: () => this.testBusinessOperations(databaseType) },
      { name: 'Booking Operations', test: () => this.testBookingOperations(databaseType) },
      { name: 'Health Endpoint', test: () => this.testHealthEndpoint() },
    ]
    
    let passed = 0
    let failed = 0
    
    for (const test of tests) {
      try {
        console.log(`  🔄 Testing ${test.name}...`)
        await test.test()
        console.log(`  ✅ ${test.name} passed`)
        passed++
      } catch (error) {
        console.log(`  ❌ ${test.name} failed:`, error instanceof Error ? error.message : error)
        failed++
      }
    }
    
    console.log(`\n📊 Test Results: ${passed} passed, ${failed} failed`)
    
    if (failed === 0) {
      console.log('🎉 All tests passed! Application is ready for development.')
    } else {
      console.log('⚠️  Some tests failed. Please review the errors above.')
    }
    
    return { passed, failed, total: tests.length }
  }

  private static async testDatabaseConnection(databaseType: 'sqlite' | 'postgres') {
    if (databaseType === 'postgres') {
      const { PostgresConnectionManager } = await import('../lib/postgres-db')
      const isConnected = await PostgresConnectionManager.testConnection()
      if (!isConnected) {
        throw new Error('PostgreSQL connection failed')
      }
    } else {
      const prisma = new PrismaClient({
        datasources: {
          db: {
            url: 'file:./prisma/dev.db',
          },
        },
      })
      await prisma.$queryRaw`SELECT 1`
      await prisma.$disconnect()
    }
  }

  private static async testUserOperations(databaseType: 'sqlite' | 'postgres') {
    let prisma: PrismaClient
    
    if (databaseType === 'postgres') {
      const { prisma: postgresPrisma } = await import('../lib/postgres-db')
      prisma = postgresPrisma
    } else {
      prisma = new PrismaClient({
        datasources: {
          db: {
            url: 'file:./prisma/dev.db',
          },
        },
      })
    }
    
    const users = await prisma.user.findMany({ take: 5 })
    if (!Array.isArray(users)) {
      throw new Error('User query failed')
    }
    
    if (databaseType === 'sqlite') {
      await prisma.$disconnect()
    }
  }

  private static async testBusinessOperations(databaseType: 'sqlite' | 'postgres') {
    let prisma: PrismaClient
    
    if (databaseType === 'postgres') {
      const { prisma: postgresPrisma } = await import('../lib/postgres-db')
      prisma = postgresPrisma
    } else {
      prisma = new PrismaClient({
        datasources: {
          db: {
            url: 'file:./prisma/dev.db',
          },
        },
      })
    }
    
    const businesses = await prisma.business.findMany({ take: 5 })
    if (!Array.isArray(businesses)) {
      throw new Error('Business query failed')
    }
    
    if (databaseType === 'sqlite') {
      await prisma.$disconnect()
    }
  }

  private static async testBookingOperations(databaseType: 'sqlite' | 'postgres') {
    let prisma: PrismaClient
    
    if (databaseType === 'postgres') {
      const { prisma: postgresPrisma } = await import('../lib/postgres-db')
      prisma = postgresPrisma
    } else {
      prisma = new PrismaClient({
        datasources: {
          db: {
            url: 'file:./prisma/dev.db',
          },
        },
      })
    }
    
    const bookings = await prisma.booking.findMany({ take: 5 })
    if (!Array.isArray(bookings)) {
      throw new Error('Booking query failed')
    }
    
    if (databaseType === 'sqlite') {
      await prisma.$disconnect()
    }
  }

  private static async testHealthEndpoint() {
    const response = await fetch('http://localhost:3000/api/health/postgres')
    if (!response.ok) {
      throw new Error(`Health endpoint returned ${response.status}`)
    }
    
    const health = await response.json()
    if (health.status !== 'healthy' && health.status !== 'unhealthy') {
      throw new Error('Invalid health endpoint response')
    }
  }
}

// CLI interface
async function main() {
  const command = process.argv[2]
  const databaseType = process.argv[3] as 'sqlite' | 'postgres' || 'postgres'
  
  try {
    switch (command) {
      case 'setup':
        await LocalPostgresSetup.setupLocalEnvironment({ databaseType })
        break
        
      case 'test':
        await LocalPostgresSetup.testApplicationFunctionality(databaseType)
        break
        
      case 'full':
        await LocalPostgresSetup.setupLocalEnvironment({ databaseType })
        await LocalPostgresSetup.testApplicationFunctionality(databaseType)
        break
        
      default:
        console.log('Usage:')
        console.log('  ts-node setup-local-postgres.ts setup [sqlite|postgres] - Setup environment')
        console.log('  ts-node setup-local-postgres.ts test [sqlite|postgres] - Test functionality')
        console.log('  ts-node setup-local-postgres.ts full [sqlite|postgres] - Setup and test')
        break
    }
  } catch (error) {
    console.error('❌ Operation failed:', error)
    process.exit(1)
  }
}

if (require.main === module) {
  main()
}

export default LocalPostgresSetup