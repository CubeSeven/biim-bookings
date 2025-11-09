import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function HomePage() {
  return (
    <main id="main-content" className="min-h-screen">
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-primary/5 to-primary/10 py-12 sm:py-16 md:py-20 px-4 sm:px-6">
        <div className="container mx-auto text-center">
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-4 sm:mb-6 leading-tight">
            Simple Reservations,
            <span className="text-primary block sm:inline"> Smart Management</span>
          </h1>

          <p className="text-lg sm:text-xl text-muted-foreground mb-6 sm:mb-8 max-w-2xl mx-auto leading-relaxed">
            Biim Bookings helps restaurants manage reservations without payment processing complexity.
            Focus on your guests, not on booking systems.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
            <Link href="/register">
              <Button size="lg" className="text-base sm:text-lg px-6 sm:px-8 py-3 sm:py-4 w-full sm:w-auto">
                Get Started Free
              </Button>
            </Link>

            <Link href="/login">
              <Button variant="outline" size="lg" className="text-base sm:text-lg px-6 sm:px-8 py-3 sm:py-4 w-full sm:w-auto">
                Sign In
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-12 sm:py-16 md:py-20 px-4 sm:px-6 bg-background">
        <div className="container mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-4 leading-tight">
              Everything You Need to Manage Reservations
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
              Built specifically for restaurants, Biim Bookings handles complete reservation workflow
              from customer requests to table management.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {/* Feature 1 */}
            <Card className="hover:shadow-lg transition-shadow h-full">
              <CardHeader className="text-center sm:text-left">
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-primary/10 rounded-lg flex items-center justify-center mb-3 sm:mb-4 mx-auto sm:mx-0">
                  <span className="text-2xl sm:text-3xl">📅</span>
                </div>
                <CardTitle className="text-lg sm:text-xl">Smart Calendar</CardTitle>
              </CardHeader>
              <CardContent className="text-center sm:text-left">
                <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
                  90-minute sitting increments with dual capacity tracking for reservations and people
                </p>
              </CardContent>
            </Card>

            {/* Feature 2 */}
            <Card className="hover:shadow-lg transition-shadow h-full">
              <CardHeader className="text-center sm:text-left">
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-secondary rounded-lg flex items-center justify-center mb-3 sm:mb-4 mx-auto sm:mx-0">
                  <span className="text-2xl sm:text-3xl">✅</span>
                </div>
                <CardTitle className="text-lg sm:text-xl">Approval Workflow</CardTitle>
              </CardHeader>
              <CardContent className="text-center sm:text-left">
                <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
                  Review and approve booking requests before confirmation for complete control
                </p>
              </CardContent>
            </Card>

            {/* Feature 3 */}
            <Card className="hover:shadow-lg transition-shadow h-full sm:col-span-2 lg:col-span-1">
              <CardHeader className="text-center sm:text-left">
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-accent rounded-lg flex items-center justify-center mb-3 sm:mb-4 mx-auto sm:mx-0">
                  <span className="text-2xl sm:text-3xl">📊</span>
                </div>
                <CardTitle className="text-lg sm:text-xl">Capacity Management</CardTitle>
              </CardHeader>
              <CardContent className="text-center sm:text-left">
                <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
                  Track both maximum reservations and maximum people per time slot
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-card text-muted-foreground border-t py-8 sm:py-12 px-4 sm:px-6">
        <div className="container mx-auto text-center">
          <p className="text-sm sm:text-base">&copy; 2024 Biim Bookings. All rights reserved.</p>
          <p className="text-xs text-muted-foreground mt-2">Deployed with Vercel & GitHub</p>
        </div>
      </footer>
    </main>
  )
}