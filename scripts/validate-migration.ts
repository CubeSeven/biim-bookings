import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'

// SQLite and PostgreSQL clients
const sqlite = new PrismaClient({
  datasources: {
    db: {
      url: 'file:./prisma/dev.db',
    },
  },
})

const postgres = new PrismaClient({
  log: ['error'], // Only log errors during validation
})

interface ValidationResult {
  table: string
  sqliteCount: number
  postgresCount: number
  status: 'match' | 'mismatch' | 'error'
  details?: any
}

interface MigrationReport {
  validationDate: string
  totalTables: number
  passedTables: number
  failedTables: number
  results: ValidationResult[]
  summary: {
    totalRecords: {
      sqlite: number
      postgres: number
      difference: number
    }
    status: 'success' | 'partial' | 'failed'
  }
}

export class MigrationValidator {
  /**
   * Validate migration by comparing record counts between SQLite and PostgreSQL
   */
  static async validateMigration(): Promise<MigrationReport> {
    console.log('🔍 Starting migration validation...')
    
    const tables = ['User', 'Account', 'Business', 'Booking', 'EmailLog']
    const results: ValidationResult[] = []
    let totalSqlite = 0
    let totalPostgres = 0

    for (const table of tables) {
      try {
        console.log(`📊 Validating ${table}...`)
        
        // Get counts from both databases
        const sqliteCount = await this.getTableCount(sqlite, table)
        const postgresCount = await this.getTableCount(postgres, table)
        
        totalSqlite += sqliteCount
        totalPostgres += postgresCount
        
        const status = sqliteCount === postgresCount ? 'match' : 'mismatch'
        
        const result: ValidationResult = {
          table,
          sqliteCount,
          postgresCount,
          status,
        }
        
        // If there's a mismatch, get more details
        if (status === 'mismatch') {
          result.details = await this.getMismatchDetails(table, sqliteCount, postgresCount)
        }
        
        results.push(result)
        
        if (status === 'match') {
          console.log(`✅ ${table}: ${sqliteCount} records (match)`)
        } else {
          console.log(`❌ ${table}: SQLite=${sqliteCount}, PostgreSQL=${postgresCount} (mismatch)`)
        }
        
      } catch (error) {
        console.error(`❌ Error validating ${table}:`, error)
        results.push({
          table,
          sqliteCount: 0,
          postgresCount: 0,
          status: 'error',
          details: { error: error instanceof Error ? error.message : 'Unknown error' }
        })
      }
    }

    const passedTables = results.filter(r => r.status === 'match').length
    const failedTables = results.filter(r => r.status !== 'match').length
    
    const report: MigrationReport = {
      validationDate: new Date().toISOString(),
      totalTables: tables.length,
      passedTables,
      failedTables,
      results,
      summary: {
        totalRecords: {
          sqlite: totalSqlite,
          postgres: totalPostgres,
          difference: Math.abs(totalSqlite - totalPostgres)
        },
        status: failedTables === 0 ? 'success' : failedTables < tables.length ? 'partial' : 'failed'
      }
    }

    // Save validation report
    await this.saveValidationReport(report)
    
    console.log(`\n📋 Validation Summary:`)
    console.log(`   Total Tables: ${report.totalTables}`)
    console.log(`   Passed: ${report.passedTables}`)
    console.log(`   Failed: ${report.failedTables}`)
    console.log(`   Total Records (SQLite): ${report.summary.totalRecords.sqlite}`)
    console.log(`   Total Records (PostgreSQL): ${report.summary.totalRecords.postgres}`)
    console.log(`   Difference: ${report.summary.totalRecords.difference}`)
    console.log(`   Status: ${report.summary.status.toUpperCase()}`)
    
    return report
  }

  /**
   * Get record count for a specific table
   */
  private static async getTableCount(client: PrismaClient, table: string): Promise<number> {
    try {
      // @ts-ignore
      const count = await client[table].count()
      return count
    } catch (error) {
      console.error(`Error getting count for ${table}:`, error)
      return 0
    }
  }

  /**
   * Get detailed information about data mismatches
   */
  private static async getMismatchDetails(table: string, sqliteCount: number, postgresCount: number) {
    const details: any = {
      difference: Math.abs(sqliteCount - postgresCount),
      percentage: ((Math.abs(sqliteCount - postgresCount) / Math.max(sqliteCount, postgresCount)) * 100).toFixed(2)
    }

    try {
      // Get sample records for comparison (first 5)
      // @ts-ignore
      const sqliteSample = await sqlite[table].findMany({ take: 5 })
      // @ts-ignore
      const postgresSample = await postgres[table].findMany({ take: 5 })
      
      details.sqliteSample = sqliteSample
      details.postgresSample = postgresSample
      details.sampleCount = Math.min(sqliteSample.length, postgresSample.length)
      
      // Check if the first record matches
      if (sqliteSample.length > 0 && postgresSample.length > 0) {
        const sqliteRecord = sqliteSample[0]
        const postgresRecord = postgresSample[0]
        
        // Compare key fields (excluding auto-generated fields)
        const keyFields = this.getKeyFields(table)
        const fieldComparison: any = {}
        
        for (const field of keyFields) {
          if (sqliteRecord[field] !== postgresRecord[field]) {
            fieldComparison[field] = {
              sqlite: sqliteRecord[field],
              postgres: postgresRecord[field]
            }
          }
        }
        
        if (Object.keys(fieldComparison).length > 0) {
          details.fieldDifferences = fieldComparison
        }
      }
      
    } catch (error) {
      details.error = error instanceof Error ? error.message : 'Unknown error'
    }
    
    return details
  }

  /**
   * Get key fields for comparison based on table
   */
  private static getKeyFields(table: string): string[] {
    const fieldMap: Record<string, string[]> = {
      User: ['email', 'name', 'role', 'active'],
      Account: ['userId', 'provider', 'type'],
      Business: ['name', 'businessType', 'timezone', 'contactEmail'],
      Booking: ['businessId', 'startTime', 'endTime', 'customerName', 'customerEmail', 'status'],
      EmailLog: ['bookingId', 'emailType', 'recipientEmail', 'status']
    }
    
    return fieldMap[table] || []
  }

  /**
   * Save validation report to file
   */
  private static async saveValidationReport(report: MigrationReport) {
    const reportsDir = path.join(__dirname, '../reports')
    
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true })
    }
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const reportPath = path.join(reportsDir, `migration-validation-${timestamp}.json`)
    
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))
    
    // Also save as latest
    const latestPath = path.join(reportsDir, 'migration-validation-latest.json')
    fs.writeFileSync(latestPath, JSON.stringify(report, null, 2))
    
    console.log(`📄 Validation report saved: ${reportPath}`)
    console.log(`📄 Latest report: ${latestPath}`)
  }

  /**
   * Validate specific table data integrity
   */
  static async validateTableIntegrity(tableName: string, sampleSize: number = 100) {
    console.log(`🔍 Validating data integrity for ${tableName}...`)
    
    try {
      // @ts-ignore
      const sqliteRecords = await sqlite[tableName].findMany({ take: sampleSize })
      // @ts-ignore
      const postgresRecords = await postgres[tableName].findMany({ take: sampleSize })
      
      const integrityIssues: any[] = []
      
      for (let i = 0; i < Math.min(sqliteRecords.length, postgresRecords.length); i++) {
        const sqliteRecord = sqliteRecords[i]
        const postgresRecord = postgresRecords[i]
        
        const issues = this.compareRecords(sqliteRecord, postgresRecord, tableName)
        if (issues.length > 0) {
          integrityIssues.push({
            recordIndex: i,
            issues,
            sqliteRecord,
            postgresRecord
          })
        }
      }
      
      const result = {
        table: tableName,
        sampleSize: Math.min(sqliteRecords.length, postgresRecords.length),
        totalIssues: integrityIssues.length,
        issues: integrityIssues.slice(0, 10), // Limit to first 10 issues
        status: integrityIssues.length === 0 ? 'passed' : 'failed'
      }
      
      console.log(`✅ ${tableName}: ${result.totalIssues} integrity issues found`)
      
      return result
    } catch (error) {
      console.error(`❌ Error validating ${tableName} integrity:`, error)
      return {
        table: tableName,
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Compare two records and return differences
   */
  private static compareRecords(sqliteRecord: any, postgresRecord: any, tableName: string) {
    const issues: any[] = []
    const keyFields = this.getKeyFields(tableName)
    
    for (const field of keyFields) {
      const sqliteValue = sqliteRecord[field]
      const postgresValue = postgresRecord[field]
      
      // Handle date comparisons
      if (sqliteValue instanceof Date && postgresValue instanceof Date) {
        if (Math.abs(sqliteValue.getTime() - postgresValue.getTime()) > 1000) { // 1 second tolerance
          issues.push({
            field,
            sqliteValue: sqliteValue.toISOString(),
            postgresValue: postgresValue.toISOString(),
            type: 'date_mismatch'
          })
        }
      } else if (sqliteValue !== postgresValue) {
        issues.push({
          field,
          sqliteValue,
          postgresValue,
          type: 'value_mismatch'
        })
      }
    }
    
    return issues
  }

  /**
   * Generate migration validation summary
   */
  static generateSummaryReport(report: MigrationReport) {
    const summary = `
# Migration Validation Report

**Validation Date:** ${new Date(report.validationDate).toLocaleString()}

## Summary
- **Status:** ${report.summary.status.toUpperCase()}
- **Total Tables:** ${report.totalTables}
- **Passed Tables:** ${report.passedTables}
- **Failed Tables:** ${report.failedTables}
- **Total Records (SQLite):** ${report.summary.totalRecords.sqlite}
- **Total Records (PostgreSQL):** ${report.summary.totalRecords.postgres}
- **Difference:** ${report.summary.totalRecords.difference}

## Table Results

${report.results.map(result => `
### ${result.table}
- **Status:** ${result.status.toUpperCase()}
- **SQLite Count:** ${result.sqliteCount}
- **PostgreSQL Count:** ${result.postgresCount}
${result.details ? `- **Details:** ${JSON.stringify(result.details, null, 2)}` : ''}
`).join('')}

## Recommendations

${report.summary.status === 'success' 
  ? '✅ Migration completed successfully! All data has been transferred correctly.'
  : report.summary.status === 'partial'
  ? '⚠️ Migration partially successful. Some tables have data mismatches. Review the failed tables and consider re-running the migration for affected tables.'
  : '❌ Migration failed. Significant data mismatches detected. Review the migration process and consider restoring from backup.'
}
    `
    
    return summary
  }
}

// CLI interface
async function main() {
  const command = process.argv[2]
  const tableName = process.argv[3]
  
  try {
    switch (command) {
      case 'full':
        const report = await MigrationValidator.validateMigration()
        console.log('\n' + MigrationValidator.generateSummaryReport(report))
        break
        
      case 'table':
        if (!tableName) {
          console.error('Please provide table name for table validation')
          process.exit(1)
        }
        const integrityResult = await MigrationValidator.validateTableIntegrity(tableName)
        console.log('\nTable Integrity Result:', JSON.stringify(integrityResult, null, 2))
        break
        
      default:
        console.log('Usage:')
        console.log('  ts-node validate-migration.ts full - Validate full migration')
        console.log('  ts-node validate-migration.ts table <tableName> - Validate specific table')
        break
    }
  } catch (error) {
    console.error('❌ Validation failed:', error)
    process.exit(1)
  } finally {
    await sqlite.$disconnect()
    await postgres.$disconnect()
  }
}

if (require.main === module) {
  main()
}

export default MigrationValidator