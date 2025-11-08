import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'

// SQLite backup
const sqlite = new PrismaClient({
  datasources: {
    db: {
      url: 'file:./prisma/dev.db',
    },
  },
})

interface BackupConfig {
  type: 'sqlite' | 'postgres'
  outputPath?: string
  includeSchema?: boolean
  includeData?: boolean
}

export class DatabaseBackupService {
  /**
   * Create a comprehensive backup of the database
   */
  static async createBackup(config: BackupConfig = { type: 'sqlite' }) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const backupsDir = path.join(__dirname, '../backups')
    
    // Create backups directory if it doesn't exist
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true })
    }

    if (config.type === 'sqlite') {
      return await this.backupSQLite(backupsDir, timestamp, config)
    } else if (config.type === 'postgres') {
      return await this.backupPostgres(backupsDir, timestamp, config)
    } else {
      throw new Error(`Unsupported backup type: ${config.type}`)
    }
  }

  /**
   * Backup SQLite database
   */
  private static async backupSQLite(
    backupsDir: string,
    timestamp: string,
    config: BackupConfig
  ) {
    console.log('🔄 Starting SQLite backup...')
    
    const backupPath = path.join(backupsDir, `sqlite-backup-${timestamp}.db`)
    const dataExportPath = path.join(backupsDir, `sqlite-data-${timestamp}.json`)
    
    try {
      // 1. Create binary backup of the database file
      const sourceDbPath = path.join(__dirname, '../prisma/dev.db')
      if (fs.existsSync(sourceDbPath)) {
        fs.copyFileSync(sourceDbPath, backupPath)
        console.log(`✅ Binary backup created: ${backupPath}`)
      }

      // 2. Export data as JSON (for migration purposes)
      const tables = ['User', 'Account', 'Business', 'Booking', 'EmailLog']
      const exportData: any = {}
      let totalRecords = 0

      for (const table of tables) {
        try {
          // @ts-ignore
          const data = await sqlite[table].findMany()
          exportData[table] = data
          totalRecords += data.length
          console.log(`✓ Exported ${data.length} records from ${table}`)
        } catch (error) {
          console.error(`Error exporting ${table}:`, error)
        }
      }

      fs.writeFileSync(dataExportPath, JSON.stringify(exportData, null, 2))
      console.log(`✅ Data export created: ${dataExportPath}`)

      // 3. Create backup metadata
      const metadata = {
        backupType: 'sqlite',
        timestamp: new Date().toISOString(),
        totalRecords,
        tableCounts: Object.keys(exportData).reduce((acc, table) => {
          acc[table] = exportData[table].length
          return acc
        }, {} as Record<string, number>),
        files: {
          binaryBackup: backupPath,
          dataExport: dataExportPath,
        },
        schemaVersion: await this.getSchemaVersion(),
      }

      const metadataPath = path.join(backupsDir, `sqlite-metadata-${timestamp}.json`)
      fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2))

      console.log(`✅ Backup metadata created: ${metadataPath}`)
      console.log(`🎉 SQLite backup completed successfully!`)
      console.log(`📊 Total records backed up: ${totalRecords}`)

      return {
        success: true,
        backupPath,
        dataExportPath,
        metadataPath,
        totalRecords,
        timestamp,
      }
    } catch (error) {
      console.error('❌ SQLite backup failed:', error)
      throw error
    } finally {
      await sqlite.$disconnect()
    }
  }

  /**
   * Backup PostgreSQL database
   */
  private static async backupPostgres(
    backupsDir: string,
    timestamp: string,
    config: BackupConfig
  ) {
    console.log('🔄 Starting PostgreSQL backup...')
    
    const backupPath = path.join(backupsDir, `postgres-backup-${timestamp}.sql`)
    
    try {
      // Get database URL from environment
      const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL_NON_POOLING
      
      if (!databaseUrl) {
        throw new Error('DATABASE_URL environment variable is required for PostgreSQL backup')
      }

      // Parse database URL to extract connection details
      const url = new URL(databaseUrl)
      const host = url.hostname
      const port = url.port || '5432'
      const database = url.pathname.substring(1) // Remove leading slash
      const username = url.username
      const password = url.password

      // Create pg_dump command
      let pgDumpCommand = `PGPASSWORD="${password}" pg_dump`
      
      if (config.includeSchema !== false) {
        pgDumpCommand += ' --schema-only'
      }
      
      if (config.includeData !== false) {
        if (config.includeSchema === false) {
          pgDumpCommand += ' --data-only'
        }
      }
      
      pgDumpCommand += ` --host="${host}" --port="${port}" --username="${username}" --no-password --verbose --format=custom --compress=9 "${database}" > "${backupPath}"`

      // Execute backup command
      console.log('🔄 Executing pg_dump command...')
      execSync(pgDumpCommand, { stdio: 'inherit' })

      console.log(`✅ PostgreSQL backup created: ${backupPath}`)

      // Create backup metadata
      const metadata = {
        backupType: 'postgres',
        timestamp: new Date().toISOString(),
        config,
        files: {
          backup: backupPath,
        },
        connectionInfo: {
          host,
          port,
          database,
          username,
        },
      }

      const metadataPath = path.join(backupsDir, `postgres-metadata-${timestamp}.json`)
      fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2))

      console.log(`✅ Backup metadata created: ${metadataPath}`)
      console.log(`🎉 PostgreSQL backup completed successfully!`)

      return {
        success: true,
        backupPath,
        metadataPath,
        timestamp,
      }
    } catch (error) {
      console.error('❌ PostgreSQL backup failed:', error)
      throw error
    }
  }

  /**
   * Restore database from backup
   */
  static async restoreBackup(backupPath: string, type: 'sqlite' | 'postgres') {
    console.log(`🔄 Restoring ${type} database from backup...`)
    
    if (type === 'sqlite') {
      return await this.restoreSQLite(backupPath)
    } else if (type === 'postgres') {
      return await this.restorePostgres(backupPath)
    } else {
      throw new Error(`Unsupported restore type: ${type}`)
    }
  }

  /**
   * Restore SQLite database
   */
  private static async restoreSQLite(backupPath: string) {
    const targetDbPath = path.join(__dirname, '../prisma/dev.db')
    
    try {
      if (!fs.existsSync(backupPath)) {
        throw new Error(`Backup file not found: ${backupPath}`)
      }

      // Create backup of current database before restore
      const currentBackupPath = path.join(
        path.dirname(backupPath),
        `pre-restore-${Date.now()}.db`
      )
      
      if (fs.existsSync(targetDbPath)) {
        fs.copyFileSync(targetDbPath, currentBackupPath)
        console.log(`✅ Created pre-restore backup: ${currentBackupPath}`)
      }

      // Restore from backup
      fs.copyFileSync(backupPath, targetDbPath)
      console.log(`✅ SQLite database restored from: ${backupPath}`)

      return {
        success: true,
        preRestoreBackup: currentBackupPath,
      }
    } catch (error) {
      console.error('❌ SQLite restore failed:', error)
      throw error
    }
  }

  /**
   * Restore PostgreSQL database
   */
  private static async restorePostgres(backupPath: string) {
    try {
      if (!fs.existsSync(backupPath)) {
        throw new Error(`Backup file not found: ${backupPath}`)
      }

      // Get database URL from environment
      const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL_NON_POOLING
      
      if (!databaseUrl) {
        throw new Error('DATABASE_URL environment variable is required for PostgreSQL restore')
      }

      // Parse database URL to extract connection details
      const url = new URL(databaseUrl)
      const host = url.hostname
      const port = url.port || '5432'
      const database = url.pathname.substring(1)
      const username = url.username
      const password = url.password

      // Create pg_restore command
      const pgRestoreCommand = `PGPASSWORD="${password}" pg_restore --host="${host}" --port="${port}" --username="${username}" --no-password --verbose --clean --if-exists --disable-triggers --dbname="${database}" "${backupPath}"`

      // Execute restore command
      console.log('🔄 Executing pg_restore command...')
      execSync(pgRestoreCommand, { stdio: 'inherit' })

      console.log(`✅ PostgreSQL database restored from: ${backupPath}`)

      return {
        success: true,
      }
    } catch (error) {
      console.error('❌ PostgreSQL restore failed:', error)
      throw error
    }
  }

  /**
   * List available backups
   */
  static listBackups(type?: 'sqlite' | 'postgres') {
    const backupsDir = path.join(__dirname, '../backups')
    
    if (!fs.existsSync(backupsDir)) {
      return []
    }

    const files = fs.readdirSync(backupsDir)
    const backups: any[] = []

    for (const file of files) {
      const filePath = path.join(backupsDir, file)
      const stats = fs.statSync(filePath)
      
      if (type && !file.includes(type)) {
        continue
      }

      if (file.endsWith('.db') || file.endsWith('.sql')) {
        backups.push({
          filename: file,
          path: filePath,
          type: file.includes('sqlite') ? 'sqlite' : 'postgres',
          size: stats.size,
          created: stats.birthtime.toISOString(),
        })
      }
    }

    return backups.sort((a, b) => new Date(b.created).getTime() - new Date(a.created).getTime())
  }

  /**
   * Get current schema version
   */
  private static async getSchemaVersion() {
    try {
      // Check for migration files
      const migrationsDir = path.join(__dirname, '../prisma/migrations')
      if (fs.existsSync(migrationsDir)) {
        const migrations = fs.readdirSync(migrationsDir)
          .filter(dir => fs.statSync(path.join(migrationsDir, dir)).isDirectory())
          .sort()
          .reverse()
        
        return migrations[0] || 'unknown'
      }
      return 'unknown'
    } catch (error) {
      return 'unknown'
    }
  }

  /**
   * Cleanup old backups (keep last 10)
   */
  static cleanupOldBackups(type?: 'sqlite' | 'postgres', keepCount: number = 10) {
    const backups = this.listBackups(type)
    
    if (backups.length <= keepCount) {
      return
    }

    const backupsToDelete = backups.slice(keepCount)
    
    for (const backup of backupsToDelete) {
      try {
        fs.unlinkSync(backup.path)
        console.log(`🗑️  Deleted old backup: ${backup.filename}`)
      } catch (error) {
        console.error(`Error deleting backup ${backup.filename}:`, error)
      }
    }

    console.log(`✅ Cleanup completed. Deleted ${backupsToDelete.length} old backups.`)
  }
}

// CLI interface
async function main() {
  const command = process.argv[2]
  const type = process.argv[3] as 'sqlite' | 'postgres' || 'sqlite'
  
  try {
    switch (command) {
      case 'backup':
        await DatabaseBackupService.createBackup({ type })
        break
        
      case 'restore':
        const backupPath = process.argv[4]
        if (!backupPath) {
          console.error('Please provide backup path for restore')
          process.exit(1)
        }
        await DatabaseBackupService.restoreBackup(backupPath, type)
        break
        
      case 'list':
        const backups = DatabaseBackupService.listBackups(type)
        console.log('Available backups:')
        backups.forEach(backup => {
          console.log(`- ${backup.filename} (${backup.type}, ${backup.size} bytes, ${backup.created})`)
        })
        break
        
      case 'cleanup':
        DatabaseBackupService.cleanupOldBackups(type)
        break
        
      default:
        console.log('Usage:')
        console.log('  backup [sqlite|postgres] - Create backup')
        console.log('  restore [sqlite|postgres] <backup-path> - Restore from backup')
        console.log('  list [sqlite|postgres] - List available backups')
        console.log('  cleanup [sqlite|postgres] - Cleanup old backups')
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

export default DatabaseBackupService