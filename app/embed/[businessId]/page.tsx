'use client'

import { useState, useEffect } from 'react'
import { BookingWidget } from '@/components/booking/BookingWidget'

interface EmbedPageProps {
  params: Promise<{
    businessId: string
  }>
  searchParams: Promise<{
    theme?: 'light' | 'dark'
    color?: string
    compact?: 'true' | 'false'
    showInfo?: 'true' | 'false'
  }>
}

export default function EmbedPage({ params, searchParams }: EmbedPageProps) {
  const [businessId, setBusinessId] = useState<number | null>(null)
  const [resolvedSearchParams, setResolvedSearchParams] = useState<any>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const resolveParams = async () => {
      try {
        const resolvedParams = await params
        const resolvedSearchParams = await searchParams
        const id = parseInt(resolvedParams.businessId)
        
        setBusinessId(id)
        setResolvedSearchParams(resolvedSearchParams)
      } catch (error) {
        console.error('Error resolving params:', error)
      } finally {
        setLoading(false)
      }
    }

    resolveParams()
  }, [params, searchParams])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!businessId || isNaN(businessId)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-2">Invalid Business ID</h1>
          <p className="text-gray-600">Please check the URL and try again.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-6xl mx-auto px-4">
        {/* Embed Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Book Your Table
          </h1>
          <p className="text-gray-600">
            Select your preferred date and time to make a reservation
          </p>
        </div>

        {/* Booking Widget */}
        <div className="flex justify-center">
          <BookingWidget
            businessId={businessId}
            theme={resolvedSearchParams.theme}
            primaryColor={resolvedSearchParams.color}
            compact={resolvedSearchParams.compact === 'true'}
            showBusinessInfo={resolvedSearchParams.showInfo !== 'false'}
            onSuccess={(booking) => {
              console.log('Booking created:', booking)
              // You could trigger analytics or other actions here
            }}
            onError={(error) => {
              console.error('Booking error:', error)
              // You could trigger error reporting here
            }}
          />
        </div>

        {/* Embed Instructions */}
        <div className="mt-12 max-w-3xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-xl font-semibold mb-4">Embed This Widget</h2>
            <p className="text-gray-600 mb-4">
              Copy and paste the following code to embed this booking widget on your website:
            </p>

            <div className="bg-gray-50 rounded-md p-4 font-mono text-sm mb-4">
              <pre>
{`<!-- Biim Bookings Widget -->
<iframe
  src="${process.env.NODE_ENV === 'development' ? 'http://localhost:3000' : 'https://yourdomain.com'}/embed/${businessId}"
  width="400"
  height="600"
  frameborder="0"
  style="border-radius: 8px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);"
></iframe>`}
              </pre>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-semibold mb-2">Customization Options</h3>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li><code className="bg-gray-100 px-1 rounded">theme=light|dark</code> - Color theme</li>
                  <li><code className="bg-gray-100 px-1 rounded">color=%23FF5733</code> - Primary color (hex)</li>
                  <li><code className="bg-gray-100 px-1 rounded">compact=true|false</code> - Compact mode</li>
                  <li><code className="bg-gray-100 px-1 rounded">showInfo=true|false</code> - Show business info</li>
                </ul>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Example URLs</h3>
                <ul className="text-sm text-gray-600 space-y-1 font-mono">
                  <li>Default: <span className="bg-gray-100 px-1 rounded">/embed/{businessId}</span></li>
                  <li>Dark theme: <span className="bg-gray-100 px-1 rounded">/embed/{businessId}?theme=dark</span></li>
                  <li>Custom color: <span className="bg-gray-100 px-1 rounded">/embed/{businessId}?color=%23FF5733</span></li>
                  <li>Compact: <span className="bg-gray-100 px-1 rounded">/embed/{businessId}?compact=true</span></li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}