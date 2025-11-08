import { prisma } from '@/lib/db'
import { subDays, subMonths, subYears, startOfDay, endOfDay } from 'date-fns'

export class AnalyticsService {
  /**
   * Get booking metrics for a specific date range
   */
  static async getBookingMetrics(
    businessId: number,
    startDate: Date,
    endDate: Date
  ) {
    const whereClause = {
      businessId,
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
    }

    const [
      totalBookings,
      confirmedBookings,
      pendingBookings,
      cancelledBookings,
      completedBookings,
    ] = await Promise.all([
      prisma.booking.count({ where: whereClause }),
      prisma.booking.count({ where: { ...whereClause, status: 'CONFIRMED' } }),
      prisma.booking.count({ where: { ...whereClause, status: 'PENDING' } }),
      prisma.booking.count({ where: { ...whereClause, status: 'CANCELLED' } }),
      prisma.booking.count({ where: { ...whereClause, status: 'COMPLETED' } }),
    ])

    // Calculate derived metrics
    const conversionRate = totalBookings > 0 ? (confirmedBookings / totalBookings) * 100 : 0

    // Get average party size
    const partySizeStats = await prisma.booking.aggregate({
      where: { ...whereClause, status: 'COMPLETED' },
      _avg: { peopleCount: true },
    })

    // Estimate revenue (average $50 per booking)
    const revenue = confirmedBookings * 50

    return {
      totalBookings,
      confirmedBookings,
      pendingBookings,
      cancelledBookings,
      completedBookings,
      conversionRate: Math.round(conversionRate * 100) / 100,
      averagePartySize: partySizeStats._avg.peopleCount || 0,
      estimatedRevenue: revenue,
    }
  }

  /**
   * Get customer analytics
   */
  static async getCustomerMetrics(
    businessId: number,
    startDate: Date,
    endDate: Date
  ) {
    const whereClause = {
      businessId,
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
    }

    // Get total unique customers
    const uniqueCustomers = await prisma.booking.groupBy({
      by: ['customerEmail'],
      where: whereClause,
    })

    // Get top customers by booking count
    const topCustomersRaw = await prisma.booking.groupBy({
      by: ['customerEmail'],
      where: { ...whereClause, status: 'COMPLETED' },
      _count: { _all: true },
      _sum: { peopleCount: true },
    })

    const topCustomers = topCustomersRaw
      .map((group) => ({
        email: group.customerEmail,
        bookingCount: group._count as any,
        totalPeople: (group._sum?.peopleCount as any) || 0,
      }))
      .sort((a, b) => ((b.bookingCount as any) || 0) - ((a.bookingCount as any) || 0))
      .slice(0, 10)

    return {
      totalUniqueCustomers: uniqueCustomers.length,
      topCustomers,
    }
  }

  /**
   * Get time slot analytics
   */
  static async getTimeSlotMetrics(
    businessId: number,
    startDate: Date,
    endDate: Date
  ) {
    const bookings = await prisma.booking.findMany({
      where: {
        businessId,
        startTime: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: {
        startTime: 'asc',
      },
    })

    // Group bookings by hour
    const hourlyBookings = new Array(24).fill(0)
    bookings.forEach((booking) => {
      const hour = new Date(booking.startTime).getHours()
      hourlyBookings[hour]++
    })

    // Find peak hours
    const maxBookings = Math.max(...hourlyBookings)
    const peakHours = hourlyBookings
      .map((count, hour) => ({ hour, count }))
      .filter(({ count }) => count === maxBookings)
      .map(({ hour }) => hour)

    return {
      hourlyDistribution: hourlyBookings,
      peakHours,
      totalBookings: bookings.length,
    }
  }

  /**
   * Get revenue analytics
   */
  static async getRevenueMetrics(
    businessId: number,
    startDate: Date,
    endDate: Date
  ) {
    const whereClause = {
      businessId,
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
    }

    // Get revenue by day
    const dailyRevenue = await prisma.booking.groupBy({
      by: ['createdAt'],
      where: { ...whereClause, status: 'CONFIRMED' },
      _count: { _all: true },
    })

    // Estimate daily revenue (assuming $50 per booking)
    const revenueByDay = dailyRevenue.map((day) => ({
      date: day.createdAt,
      revenue: (day._count as any || 0) * 50,
      bookings: day._count,
    }))

    const totalRevenue = revenueByDay.reduce((sum, day) => sum + day.revenue, 0)
    const totalBookings = revenueByDay.reduce((sum: number, day) => sum + (day.bookings as any || 0), 0)

    return {
      totalRevenue,
      totalBookings,
      averageRevenuePerDay: revenueByDay.length > 0 ? totalRevenue / revenueByDay.length : 0,
      revenueByDay,
    }
  }

  /**
   * Get performance metrics
   */
  static async getPerformanceMetrics(businessId: number) {
    const now = new Date()
    const last24Hours = subDays(now, 1)
    const last7Days = subDays(now, 7)
    const last30Days = subDays(now, 30)

    const [
      last24hBookings,
      last7dBookings,
      last30dBookings,
      avgResponseTime,
    ] = await Promise.all([
      prisma.booking.count({
        where: {
          businessId,
          createdAt: { gte: last24Hours },
        },
      }),
      prisma.booking.count({
        where: {
          businessId,
          createdAt: { gte: last7Days },
        },
      }),
      prisma.booking.count({
        where: {
          businessId,
          createdAt: { gte: last30Days },
        },
      }),
      // For now, return a mock response time
      Promise.resolve(15), // 15 minutes average response time
    ])

    return {
      bookingsLast24h: last24hBookings,
      bookingsLast7d: last7dBookings,
      bookingsLast30d: last30dBookings,
      averageResponseTime: avgResponseTime,
    }
  }

  /**
   * Get comprehensive analytics for a business
   */
  static async getComprehensiveAnalytics(
    businessId: number,
    startDate?: Date,
    endDate?: Date
  ) {
    // Default to last 30 days if no dates provided
    const end = endDate || new Date()
    const start = startDate || subDays(end, 30)

    const [
      bookingMetrics,
      customerMetrics,
      timeSlotMetrics,
      revenueMetrics,
      performanceMetrics,
    ] = await Promise.all([
      this.getBookingMetrics(businessId, start, end),
      this.getCustomerMetrics(businessId, start, end),
      this.getTimeSlotMetrics(businessId, start, end),
      this.getRevenueMetrics(businessId, start, end),
      this.getPerformanceMetrics(businessId),
    ])

    return {
      dateRange: {
        startDate: start,
        endDate: end,
      },
      bookingMetrics,
      customerMetrics,
      timeSlotMetrics,
      revenueMetrics,
      performanceMetrics,
      generatedAt: new Date(),
    }
  }

  /**
   * Get advanced insights based on metrics
   */
  static async getAdvancedInsights(
    businessId: number,
    metrics: any
  ) {
    const insights = []

    // Booking trends insight
    if (metrics.bookingMetrics.conversionRate > 80) {
      insights.push({
        type: 'positive',
        title: 'High Conversion Rate',
        description: `Your booking conversion rate is ${metrics.bookingMetrics.conversionRate}%, which is excellent!`,
        action: 'Consider maintaining current pricing and availability settings.',
      })
    } else if (metrics.bookingMetrics.conversionRate < 50) {
      insights.push({
        type: 'warning',
        title: 'Low Conversion Rate',
        description: `Your booking conversion rate is ${metrics.bookingMetrics.conversionRate}%, which could be improved.`,
        action: 'Review pricing, availability, or booking process to improve conversions.',
      })
    }

    // Peak hours insight
    if (metrics.timeSlotMetrics.peakHours.length > 0) {
      const peakHoursStr = metrics.timeSlotMetrics.peakHours.join(', ')
      insights.push({
        type: 'info',
        title: 'Peak Booking Hours',
        description: `Your busiest hours are: ${peakHoursStr}`,
        action: 'Ensure you have adequate staff coverage during peak hours.',
      })
    }

    // Customer loyalty insight
    if (metrics.customerMetrics.totalUniqueCustomers > 0) {
      const repeatRate = (metrics.customerMetrics.topCustomers.length / metrics.customerMetrics.totalUniqueCustomers) * 100
      if (repeatRate > 20) {
        insights.push({
          type: 'positive',
          title: 'Strong Customer Loyalty',
          description: 'You have a good number of repeat customers.',
          action: 'Consider implementing a loyalty program to reward regular customers.',
        })
      }
    }

    return insights
  }
}

export default AnalyticsService