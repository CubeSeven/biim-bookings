'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

import {
  QrCode,
  Code,
  Globe,
  Smartphone,
  Copy,
  CheckCircle,
  Download,
  ExternalLink,
} from 'lucide-react'

import { useBusinessSettings } from '@/lib/use-business-settings'

function IntegrationsPageContent() {
  const { business, loading } = useBusinessSettings()
  const [qrData, setQrData] = useState<{
    qrCodeUrl: string
    bookingUrl: string
    embedUrl: string
    businessName: string
  } | null>(null)
  const [copied, setCopied] = useState<string>('')

  const fetchQrCode = useCallback(async () => {
    if (!business?.id) return
    
    // Skip during build time
    if (typeof window === 'undefined' && process.env.NEXT_PHASE === 'phase-production-build') {
      return
    }
    
    try {
      const response = await fetch(`/api/public/qr/${business.id}`)
      if (response.ok) {
        let data
        try {
          data = await response.json()
        } catch (e) {
          console.error('Failed to parse QR response:', e)
          // Set default data on parse error
          const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
          setQrData({
            qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${baseUrl}/book?business=${business.id}`)}`,
            bookingUrl: `${baseUrl}/book?business=${business.id}`,
            embedUrl: `${baseUrl}/embed/${business.id}`,
            businessName: business.name || 'Business'
          })
          return
        }
        
        // Check if data is valid before setting
        if (data && typeof data === 'object') {
          setQrData(data)
        } else {
          // Invalid response, set default data
          const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
          setQrData({
            qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${baseUrl}/book?business=${business.id}`)}`,
            bookingUrl: `${baseUrl}/book?business=${business.id}`,
            embedUrl: `${baseUrl}/embed/${business.id}`,
            businessName: business.name || 'Business'
          })
        }
      } else {
        // QR endpoint might not exist yet, set default data
        const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
        setQrData({
          qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${baseUrl}/book?business=${business.id}`)}`,
          bookingUrl: `${baseUrl}/book?business=${business.id}`,
          embedUrl: `${baseUrl}/embed/${business.id}`,
          businessName: business.name || 'Business'
        })
      }
    } catch (error) {
      console.error('Failed to fetch QR code:', error)
      // Set default data on error
      const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
      setQrData({
        qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${baseUrl}/book?business=${business.id}`)}`,
        bookingUrl: `${baseUrl}/book?business=${business.id}`,
        embedUrl: `${baseUrl}/embed/${business.id}`,
        businessName: business.name || 'Business'
      })
    }
  }, [business?.id, business?.name])

  useEffect(() => {
    if (business) {
      fetchQrCode()
    }
  }, [business, fetchQrCode])

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(type)
      setTimeout(() => setCopied(''), 2000)
    } catch (error) {
      console.error('Failed to copy:', error)
    }
  }

  const getEmbedCode = (options: {
    theme?: string
    color?: string
    compact?: boolean
    showInfo?: boolean
    width?: string
    height?: string
  } = {}) => {
    const baseUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/embed/${business?.id}`
    const params = new URLSearchParams()

    if (options.theme && options.theme !== 'auto') params.append('theme', options.theme)
    if (options.color) params.append('color', options.color)
    if (options.compact) params.append('compact', 'true')
    if (options.showInfo === false) params.append('showInfo', 'false')

    const embedUrl = params.toString() ? `${baseUrl}?${params.toString()}` : baseUrl

    return `<iframe
  src="${embedUrl}"
  width="${options.width || '400'}"
  height="${options.height || '600'}"
  frameborder="0"
  style="border-radius: 8px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);"
></iframe>`
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!business) {
    return (
      <div className="text-center py-12">
        <p>Business information not available</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Integrations</h1>
        <p className="text-gray-600">
          Embed your booking widget and generate QR codes for easy access
        </p>
      </div>

      <Tabs defaultValue="embed" className="space-y-6">
        <TabsList>
          <TabsTrigger value="embed">Embed Widget</TabsTrigger>
          <TabsTrigger value="qr">QR Codes</TabsTrigger>
          <TabsTrigger value="links">Direct Links</TabsTrigger>
        </TabsList>

        {/* Embed Widget */}
        <TabsContent value="embed" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Code className="h-5 w-5" />
                Booking Widget Embed
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label>Widget Preview</Label>
                  <div className="mt-2 p-4 border rounded-lg bg-gray-50">
                    <div className="text-center text-sm text-gray-600">
                      <Smartphone className="h-12 w-12 mx-auto mb-2" />
                      <p>Booking widget preview</p>
                      <Button
                        size="sm"
                        className="mt-2"
                        onClick={() => {
                          window.open(`/embed/${business.id}`, '_blank')
                        }}
                      >
                        Preview Widget
                      </Button>
                    </div>
                  </div>
                </div>

                <div>
                  <Label>Default Embed Code</Label>
                  <div className="mt-2">
                    <Textarea
                      value={getEmbedCode()}
                      readOnly
                      rows={8}
                      className="font-mono text-xs"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => copyToClipboard(getEmbedCode(), 'default')}
                    >
                      {copied === 'default' ? (
                        <>
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4 mr-1" />
                          Copy Code
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Customization Options */}
              <div>
                <h3 className="font-semibold mb-3">Customization Options</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <Label>Theme</Label>
                    <select className="w-full mt-1 p-2 border rounded-md text-sm">
                      <option value="auto">Auto</option>
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </div>
                  <div>
                    <Label>Primary Color</Label>
                    <Input
                      type="color"
                      defaultValue={(business.settingsUiJson as { primaryColor?: string })?.primaryColor || '#000000'}
                      className="mt-1 h-10"
                    />
                  </div>
                  <div>
                    <Label>Width</Label>
                    <Input
                      defaultValue="400"
                      placeholder="400"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label>Height</Label>
                    <Input
                      defaultValue="600"
                      placeholder="600"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <Textarea
                    value={getEmbedCode({
                      theme: 'light',
                      color: (business.settingsUiJson as { primaryColor?: string })?.primaryColor,
                      width: '400',
                      height: '600',
                    })}
                    readOnly
                    rows={8}
                    className="font-mono text-xs"
                    placeholder="Customized embed code will appear here..."
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* QR Codes */}
        <TabsContent value="qr" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <QrCode className="h-5 w-5" />
                QR Codes
              </CardTitle>
            </CardHeader>
            <CardContent>
              {qrData ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="text-center">
                    <Label>Booking QR Code</Label>
                    <div className="mt-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrData.qrCodeUrl}
                        alt="Booking QR Code"
                        className="w-48 h-48 mx-auto border rounded-lg shadow-lg"
                      />
                    </div>
                    <p className="text-sm text-gray-600 mt-2">
                      Customers can scan this to make reservations
                    </p>
                    <div className="flex gap-2 mt-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const link = document.createElement('a')
                          link.href = qrData.qrCodeUrl
                          link.download = `${qrData.businessName}-booking-qr.png`
                          link.click()
                        }}
                      >
                        <Download className="h-4 w-4 mr-1" />
                        Download
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyToClipboard(qrData.bookingUrl, 'qr-booking')}
                      >
                        {copied === 'qr-booking' ? (
                          <>
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4 mr-1" />
                            Copy URL
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <Label>Direct Booking URL</Label>
                      <Input
                        value={qrData.bookingUrl}
                        readOnly
                        className="mt-1 font-mono text-sm"
                      />
                    </div>

                    <div>
                      <Label>Embed URL</Label>
                      <Input
                        value={qrData.embedUrl}
                        readOnly
                        className="mt-1 font-mono text-sm"
                      />
                    </div>

                    <div className="p-4 bg-blue-50 rounded-lg">
                      <h4 className="font-semibold mb-2">Usage Ideas</h4>
                      <ul className="text-sm space-y-1 text-gray-700">
                        <li>• Display at your front desk or reception</li>
                        <li>• Include on marketing materials</li>
                        <li>• Add to table tents or menus</li>
                        <li>• Share on social media profiles</li>
                        <li>• Include in email signatures</li>
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Direct Links */}
        <TabsContent value="links" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Direct Links
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Public Booking Page</Label>
                <div className="mt-1 flex gap-2">
                  <Input
                    value={`${typeof window !== 'undefined' ? window.location.origin : ''}/book?business=${business.id}`}
                    readOnly
                    className="font-mono text-sm"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      copyToClipboard(`${typeof window !== 'undefined' ? window.location.origin : ''}/book?business=${business.id}`, 'booking-page')
                      window.open(`/book?business=${business.id}`, '_blank')
                    }}
                  >
                    <ExternalLink className="h-4 w-4 mr-1" />
                    Open
                  </Button>
                </div>
              </div>

              <div>
                <Label>Business Directory</Label>
                <div className="mt-1 flex gap-2">
                  <Input
                    value={`${typeof window !== 'undefined' ? window.location.origin : ''}/businesses`}
                    readOnly
                    className="font-mono text-sm"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      window.open('/businesses', '_blank')
                    }}
                  >
                    <ExternalLink className="h-4 w-4 mr-1" />
                    Open
                  </Button>
                </div>
              </div>

              <div className="p-4 bg-green-50 rounded-lg">
                <h4 className="font-semibold mb-2">Link Sharing Tips</h4>
                <ul className="text-sm space-y-1 text-gray-700">
                  <li>• Add booking link to your website navigation</li>
                  <li>• Include in Google My Business profile</li>
                  <li>• Share on social media platforms</li>
                  <li>• Add to email newsletters</li>
                  <li>• Include in directory listings</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default function IntegrationsPage() {
  // Skip during build time
  if (typeof window === 'undefined' && process.env.NEXT_PHASE === 'phase-production-build') {
    return (
      <div className="container mx-auto px-4 py-6 md:py-8 max-w-6xl">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    )
  }
  
  return <IntegrationsPageContent />
}