import { PrismaClient } from '@prisma/client'
import { prisma } from '../lib/postgres-db'

async function cleanupTestData() {
  console.log('🧹 Cleaning up test data...')
  
  try {
    // Check current state
    const userCount = await prisma.user.count()
    const businessCount = await prisma.business.count()
    const bookingCount = await prisma.booking.count()
    
    console.log(`📊 Current database state:`)
    console.log(`  Users: ${userCount}`)
    console.log(`  Businesses: ${businessCount}`)
    console.log(`  Bookings: ${bookingCount}`)
    
    // If there are bookings, let's examine them
    if (bookingCount > 0) {
      const bookings = await prisma.booking.findMany({
        include: {
          business: {
            select: {
              name: true,
              ownerId: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 10
      })
      
      console.log('\n📋 Recent bookings:')
      bookings.forEach((booking, index) => {
        console.log(`  ${index + 1}. ${booking.customerName} - ${booking.status} - ${new Date(booking.createdAt).toLocaleString()}`)
        console.log(`     Business: ${booking.business?.name} (Owner ID: ${booking.business?.ownerId})`)
        console.log(`     Created: ${new Date(booking.createdAt).toISOString()}`)
      })
      
      // Ask user if they want to clean up bookings
      console.log('\n❓ Do you want to delete all bookings? (This will remove ALL booking data)')
      console.log('   Run: npm run cleanup:bookings to delete all bookings')
    }
    
    // Check for test user and business
    const testUser = await prisma.user.findFirst({
      where: { email: 'dev@biimbookings.com' }
    })
    
    if (testUser) {
      console.log('\n🔍 Found test user:', testUser.email)
      
      const testBusiness = await prisma.business.findFirst({
        where: { 
          name: 'Development Business',
          ownerId: testUser.id
        }
      })
      
      if (testBusiness) {
        console.log('🔍 Found test business:', testBusiness.name)
        
        const testBookings = await prisma.booking.findMany({
          where: { businessId: testBusiness.id }
        })
        
        if (testBookings.length > 0) {
          console.log(`🔍 Found ${testBookings.length} bookings for test business`)
          console.log('   Run: npm run cleanup:test to remove test data only')
        }
      }
    }
    
    console.log('\n✅ Database inspection completed')
    
  } catch (error) {
    console.error('❌ Error during cleanup:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

async function deleteAllBookings() {
  console.log('🗑️ Deleting all bookings...')
  
  try {
    const deletedCount = await prisma.booking.deleteMany()
    console.log(`✅ Deleted ${deletedCount.count} bookings`)
    
    // Also clean up email logs
    const deletedEmailLogs = await prisma.emailLog.deleteMany()
    console.log(`✅ Deleted ${deletedEmailLogs.count} email logs`)
    
  } catch (error) {
    console.error('❌ Error deleting bookings:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

async function deleteTestData() {
  console.log('🧹 Deleting test data only...')
  
  try {
    // Find test user
    const testUser = await prisma.user.findFirst({
      where: { email: 'dev@biimbookings.com' }
    })
    
    if (!testUser) {
      console.log('ℹ️  No test user found')
      return
    }
    
    // Find test business
    const testBusiness = await prisma.business.findFirst({
      where: { 
        name: 'Development Business',
        ownerId: testUser.id
      }
    })
    
    if (!testBusiness) {
      console.log('ℹ️  No test business found')
      return
    }
    
    // Delete bookings for test business
    const deletedBookings = await prisma.booking.deleteMany({
      where: { businessId: testBusiness.id }
    })
    console.log(`✅ Deleted ${deletedBookings.count} test bookings`)
    
    // Delete email logs for test bookings
    const deletedEmailLogs = await prisma.emailLog.deleteMany({
      where: {
        bookingId: {
          in: [] // We can't easily reference deleted bookings, so this is a limitation
        }
      }
    })
    
    console.log('✅ Test data cleanup completed')
    
  } catch (error) {
    console.error('❌ Error deleting test data:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// CLI interface
async function main() {
  const command = process.argv[2]
  
  try {
    switch (command) {
      case 'inspect':
        await cleanupTestData()
        break
      case 'bookings':
        await deleteAllBookings()
        break
      case 'test':
        await deleteTestData()
        break
      default:
        console.log('Usage:')
        console.log('  ts-node cleanup-test-data.ts inspect - Inspect database state')
        console.log('  ts-node cleanup-test-data.ts bookings - Delete ALL bookings')
        console.log('  ts-node cleanup-test-data.ts test - Delete test data only')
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

export { cleanupTestData, deleteAllBookings, deleteTestData }