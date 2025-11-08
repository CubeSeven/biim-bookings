import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '@/components/auth/AuthProvider'
import { ThemeProvider } from '@/components/theme-provider'
import { ReactDevToolsHelper } from '@/components/dev/react-devtools'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: {
    default: 'Biim Bookings - Restaurant Reservation Management',
    template: '%s | Biim Bookings'
  },
  description: 'Simple, affordable reservation management platform for restaurants and service-based businesses. Bookings, capacity management, and notifications - all in one place.',
  keywords: [
    'restaurant reservations',
    'booking management',
    'reservation system',
    'capacity management',
    'restaurant software',
    'booking platform',
    'table reservations'
  ],
  authors: [{ name: 'Biim Bookings Team' }],
  creator: 'Biim Bookings',
  publisher: 'Biim Bookings',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://biimbookings.com',
    siteName: 'Biim Bookings',
    title: 'Biim Bookings - Restaurant Reservation Management',
    description: 'Simple, affordable reservation management platform for restaurants.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Biim Bookings - Restaurant Reservation Management',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Biim Bookings - Restaurant Reservation Management',
    description: 'Simple, affordable reservation management platform for restaurants.',
    images: ['/og-image.png'],
  },
    manifest: '/site.webmanifest',
  metadataBase: new URL('https://biimbookings.com'),
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="dns-prefetch" href="//fonts.googleapis.com" />
        <link rel="dns-prefetch" href="//avatars.githubusercontent.com" />
        <link rel="dns-prefetch" href="//lh3.googleusercontent.com" />

        
        {/* Theme color */}
        <meta name="theme-color" content="#241a31" />

        {/* Viewport */}
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />

        {/* Security headers */}
        <meta httpEquiv="X-Content-Type-Options" content="nosniff" />
        <meta httpEquiv="Referrer-Policy" content="origin-when-cross-origin" />

        {/* Performance optimizations */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      </head>
      <body className={inter.className}>
        {/* Skip to main content for accessibility */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 bg-primary text-primary-foreground px-4 py-2 rounded-md"
        >
          Skip to main content
        </a>

        {/* Main content wrapper */}
        <div id="root" className="min-h-screen bg-background font-sans antialiased">
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
          >
            <AuthProvider>
              {children}
              {process.env.NODE_ENV === 'development' && <ReactDevToolsHelper />}
            </AuthProvider>
          </ThemeProvider>
        </div>
      </body>
    </html>
  )
}