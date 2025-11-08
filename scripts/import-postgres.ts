import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'

// PostgreSQL Prisma Client
const postgres = new PrismaClient({
  log: ['info', 'warn', 'error'],
})

interface ImportData {
  User: any[]
  Account: any[]
  Business: any[]
  Booking: any[]
  EmailLog: any[]
}

async function importData(exportFilePath?: string) {
  console.log('Starting data import to PostgreSQL...')
  
  // Determine which export file to use
  const exportsDir = path.join(__dirname, '../exports')
  const filePath = exportFilePath || path.join(exportsDir, 'data-export-latest.json')
  
  if (!fs.existsSync(filePath)) {
    throw new Error(`Export file not found: ${filePath}`)
  }
  
  console.log(`📁 Using export file: ${filePath}`)
  
  // Read and parse export data
  const rawData = fs.readFileSync(filePath, 'utf8')
  const data: ImportData = JSON.parse(rawData)
  
  // Validate data structure
  const requiredTables: (keyof ImportData)[] = ['User', 'Account', 'Business', 'Booking', 'EmailLog']
  for (const table of requiredTables) {
    if (!data[table]) {
      throw new Error(`Missing table data: ${table}`)
    }
  }
  
  console.log('📊 Data validation passed')
  
  // Import in correct order to respect foreign key constraints
  const importOrder = [
    { table: 'User', description: 'users' },
    { table: 'Account', description: 'OAuth accounts' },
    { table: 'Business', description: 'businesses' },
    { table: 'Booking', description: 'bookings' },
    { table: 'EmailLog', description: 'email logs' }
  ]
  
  let totalImported = 0
  
  for (const { table, description } of importOrder) {
    const records = data[table as keyof ImportData]
    
    if (records.length === 0) {
      console.log(`⏭️  Skipping ${description} (no records)`)
      continue
    }
    
    console.log(`📥 Importing ${records.length} ${description}...`)
    
    try {
      // Clear existing data to avoid conflicts
      if (table === 'EmailLog') {
        await postgres.emailLog.deleteMany()
      } else if (table === 'Booking') {
        await postgres.booking.deleteMany()
      } else if (table === 'Business') {
        await postgres.business.deleteMany()
      } else if (table === 'Account') {
        await postgres.account.deleteMany()
      } else if (table === 'User') {
        await postgres.user.deleteMany()
      }
      
      // Prepare data for import (remove fields that will be auto-generated)
      const cleanData = records.map((record: any) => {
        const { id, createdAt, updatedAt, ...cleanRecord } = record
        
        // Handle date fields properly for PostgreSQL
        if (cleanRecord.emailVerifiedAt && typeof cleanRecord.emailVerifiedAt === 'string') {
          cleanRecord.emailVerifiedAt = new Date(cleanRecord.emailVerifiedAt)
        }
        if (cleanRecord.lastLoginAt && typeof cleanRecord.lastLoginAt === 'string') {
          cleanRecord.lastLoginAt = new Date(cleanRecord.lastLoginAt)
        }
        if (cleanRecord.startTime && typeof cleanRecord.startTime === 'string') {
          cleanRecord.startTime = new Date(cleanRecord.startTime)
        }
        if (cleanRecord.endTime && typeof cleanRecord.endTime === 'string') {
          cleanRecord.endTime = new Date(cleanRecord.endTime)
        }
        if (cleanRecord.createdAt && typeof cleanRecord.createdAt === 'string') {
          cleanRecord.createdAt = new Date(cleanRecord.createdAt)
        }
        if (cleanRecord.updatedAt && typeof cleanRecord.updatedAt === 'string') {
          cleanRecord.updatedAt = new Date(cleanRecord.updatedAt)
        }
        if (cleanRecord.cancelledAt && typeof cleanRecord.cancelledAt === 'string') {
          cleanRecord.cancelledAt = new Date(cleanRecord.cancelledAt)
        }
        if (cleanRecord.completedAt && typeof cleanRecord.completedAt === 'string') {
          cleanRecord.completedAt = new Date(cleanRecord.completedAt)
        }
        if (cleanRecord.lastAttemptAt && typeof cleanRecord.lastAttemptAt === 'string') {
          cleanRecord.lastAttemptAt = new Date(cleanRecord.lastAttemptAt)
        }
        if (cleanRecord.sentAt && typeof cleanRecord.sentAt === 'string') {
          cleanRecord.sentAt = new Date(cleanRecord.sentAt)
        }
        if (cleanRecord.failedAt && typeof cleanRecord.failedAt === 'string') {
          cleanRecord.failedAt = new Date(cleanRecord.failedAt)
        }
        
        return cleanRecord
      })
      
      // Import data in batches to avoid memory issues
      const batchSize = 100
      let importedCount = 0
      
      for (let i = 0; i < cleanData.length; i += batchSize) {
        const batch = cleanData.slice(i, i + batchSize)
        
        // @ts-ignore
        await postgres[table.toLowerCase()].createMany({
          data: batch,
          skipDuplicates: true,
        })
        
        importedCount += batch.length
        console.log(`  ✓ Imported ${importedCount}/${records.length} ${description}`)
      }
      
      totalImported += importedCount
      console.log(`✅ Successfully imported ${importedCount} ${description}`)
      
    } catch (error) {
      console.error(`❌ Error importing ${description}:`, error)
      throw error
    }
  }
  
  console.log(`\n🎉 Data import completed successfully!`)
  console.log(`📊 Total records imported: ${totalImported}`)
  
  // Create import summary
  const summary = {
    importDate: new Date().toISOString(),
    sourceFile: filePath,
    totalImported,
    tableCounts: Object.keys(data).reduce((acc, table) => {
      acc[table] = data[table as keyof ImportData].length
      return acc
    }, {} as Record<string, number>)
  }
  
  const importsDir = path.join(__dirname, '../imports')
  if (!fs.existsSync(importsDir)) {
    fs.mkdirSync(importsDir, { recursive: true })
  }
  
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const summaryPath = path.join(importsDir, `import-summary-${timestamp}.json`)
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2))
  
  console.log(`📋 Import summary: ${summaryPath}`)
  
  await postgres.$disconnect()
}

// Validate import after completion
async function validateImport() {
  console.log('\n🔍 Validating imported data...')
  
  const tables = ['user', 'account', 'business', 'booking', 'emailLog']
  let totalValidated = 0
  
  for (const table of tables) {
    try {
      // @ts-ignore
      const count = await postgres[table].count()
      console.log(`✓ ${table}: ${count} records`)
      totalValidated += count
    } catch (error) {
      console.error(`❌ Error validating ${table}:`, error)
    }
  }
  
  console.log(`📊 Total validated records: ${totalValidated}`)
  return totalValidated
}

// Main execution
async function main() {
  const exportFilePath = process.argv[2] // Optional: path to specific export file
  
  try {
    await importData(exportFilePath)
    await validateImport()
    console.log('\n🚀 Migration completed successfully!')
  } catch (error) {
    console.error('\n❌ Migration failed:', error)
    process.exit(1)
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Migration interrupted, cleaning up...')
  await postgres.$disconnect()
  process.exit(1)
})

main()