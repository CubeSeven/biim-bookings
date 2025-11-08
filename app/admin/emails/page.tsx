'use client'

import { useState, useEffect, useCallback } from 'react'
import { format } from 'date-fns'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

import {
  Mail,
  Send,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  Settings,
  Search,
} from 'lucide-react'

interface EmailLog {
  id: number
  emailType: string
  recipientEmail: string
  recipientName: string
  subject: string
  status: 'PENDING' | 'SENT' | 'FAILED'
  sentAt?: string
  scheduledFor?: string
  lastRetryAt?: string
  retryCount: number
  errorMessage?: string
  createdAt: string
  metadata?: Record<string, unknown>
}

interface EmailSettings {
  enabled: boolean
  provider: string
  fromEmail: string
  fromName: string
  apiKey?: string
  smtpHost?: string
  smtpPort?: number
  smtpUser?: string
  smtpPassword?: string
}

export default function EmailsPage() {
  const [emails, setEmails] = useState<EmailLog[]>([])
  const [loading, setLoading] = useState(true)
  const [testing, setTesting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [filter, setFilter] = useState({
    status: '',
    type: '',
    search: '',
  })

  const [settings, setSettings] = useState<EmailSettings>({
    enabled: true,
    provider: 'mock',
    fromEmail: 'noreply@biimbookings.com',
    fromName: 'Biim Bookings',
  })

  const fetchSettings = useCallback(async () => {
    try {
      const response = await fetch('/api/emails/settings')
      if (response.ok) {
        const data = await response.json()
        setSettings(data.data || settings)
      }
    } catch (err) {
      console.error('Failed to fetch email settings:', err)
    }
  }, [settings])

  useEffect(() => {
    fetchEmails()
    fetchSettings()
  }, [fetchSettings])

  const fetchEmails = async () => {
    try {
      const response = await fetch('/api/emails/logs')
      if (response.ok) {
        const data = await response.json()
        setEmails(data.data || [])
      }
    } catch {
      setError('Failed to fetch email logs')
    } finally {
      setLoading(false)
    }
  }


  const testEmailConnection = async () => {
    setTesting(true)
    setError(null)
    setSuccess(null)

    try {
      const response = await fetch('/api/test-email', {
        method: 'POST',
      })

      const data = await response.json()
      if (data.success) {
        setSuccess(`Connection test successful using ${data.provider}`)
      } else {
        setError(`Connection test failed: ${data.error}`)
      }
    } catch {
      setError('Failed to test email connection')
    } finally {
      setTesting(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'SENT':
        return <Badge className="bg-green-100 text-green-800">Sent</Badge>
      case 'PENDING':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>
      case 'FAILED':
        return <Badge className="bg-red-100 text-red-800">Failed</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const getEmailIcon = (status: string) => {
    switch (status) {
      case 'SENT':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'PENDING':
        return <Clock className="h-4 w-4 text-yellow-500" />
      case 'FAILED':
        return <XCircle className="h-4 w-4 text-red-500" />
      default:
        return <Mail className="h-4 w-4 text-gray-500" />
    }
  }

  const filteredEmails = emails.filter(email => {
    if (filter.status && email.status !== filter.status) return false
    if (filter.type && !email.emailType.toLowerCase().includes(filter.type.toLowerCase())) return false
    if (filter.search) {
      const search = filter.search.toLowerCase()
      return (
        email.recipientEmail.toLowerCase().includes(search) ||
        email.subject.toLowerCase().includes(search) ||
        email.recipientName.toLowerCase().includes(search)
      )
    }
    return true
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Email Management</h1>
          <p className="text-gray-600">Manage email settings and view email logs</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={testEmailConnection}
            disabled={testing}
          >
            {testing ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Testing...
              </>
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                Test Connection
              </>
            )}
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="h-5 w-5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
          <CheckCircle className="h-5 w-5" />
          <span>{success}</span>
        </div>
      )}

      <Tabs defaultValue="logs" className="space-y-6">
        <TabsList>
          <TabsTrigger value="logs">Email Logs</TabsTrigger>
          <TabsTrigger value="settings">Email Settings</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
        </TabsList>

        {/* Email Logs */}
        <TabsContent value="logs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Email Logs
              </CardTitle>
              <div className="flex gap-2">
                <div className="flex items-center gap-2">
                  <Label htmlFor="status-filter">Status:</Label>
                  <Select value={filter.status} onValueChange={(value) => setFilter(prev => ({ ...prev, status: value }))}>
                    <SelectTrigger className="w-32">
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All Statuses</SelectItem>
                      <SelectItem value="SENT">Sent</SelectItem>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="FAILED">Failed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2">
                  <Label htmlFor="type-filter">Type:</Label>
                  <Input
                    id="type-filter"
                    placeholder="Filter by type..."
                    value={filter.type}
                    onChange={(e) => setFilter(prev => ({ ...prev, type: e.target.value }))}
                    className="w-48"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <Label htmlFor="search">Search:</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="search"
                      placeholder="Search emails..."
                      value={filter.search}
                      onChange={(e) => setFilter(prev => ({ ...prev, search: e.target.value }))}
                      className="pl-10 w-64"
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredEmails.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      <Mail className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No emails found matching your criteria</p>
                    </div>
                  ) : (
                    filteredEmails.map((email) => (
                      <div
                        key={email.id}
                        className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            {getEmailIcon(email.status)}
                            <span className="font-medium">{email.recipientName}</span>
                            <span className="text-gray-500">&lt;{email.recipientEmail}&gt;</span>
                            {getStatusBadge(email.status)}
                          </div>
                          <div className="text-sm text-gray-600">
                            {email.subject}
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            Type: {email.emailType.replace('_', ' ')} •
                            Created: {format(new Date(email.createdAt), 'MMM d, yyyy HH:mm')}
                            {email.sentAt && ` • Sent: ${format(new Date(email.sentAt), 'MMM d, yyyy HH:mm')}`}
                            {email.retryCount > 0 && ` • Retries: ${email.retryCount}`}
                          </div>
                        </div>
                        {email.errorMessage && (
                          <div className="text-xs text-red-600 max-w-48">
                            {email.errorMessage}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Email Settings */}
        <TabsContent value="settings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Email Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="provider">Email Provider</Label>
                  <Select value={settings.provider} onValueChange={(value) => setSettings(prev => ({ ...prev, provider: value }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mock">Mock (Development)</SelectItem>
                      <SelectItem value="resend">Resend (Vercel)</SelectItem>
                      <SelectItem value="sendgrid">SendGrid</SelectItem>
                      <SelectItem value="smtp">Custom SMTP</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="status">Status</Label>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge className={settings.enabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                      {settings.enabled ? 'Enabled' : 'Disabled'}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSettings(prev => ({ ...prev, enabled: !prev.enabled }))}
                    >
                      {settings.enabled ? 'Disable' : 'Enable'}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="fromEmail">From Email</Label>
                  <Input
                    id="fromEmail"
                    type="email"
                    value={settings.fromEmail}
                    onChange={(e) => setSettings(prev => ({ ...prev, fromEmail: e.target.value }))}
                    placeholder="noreply@yourdomain.com"
                  />
                </div>

                <div>
                  <Label htmlFor="fromName">From Name</Label>
                  <Input
                    id="fromName"
                    value={settings.fromName}
                    onChange={(e) => setSettings(prev => ({ ...prev, fromName: e.target.value }))}
                    placeholder="Biim Bookings"
                  />
                </div>
              </div>

              <div className="text-right">
                <Button>Save Settings</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Email Templates */}
        <TabsContent value="templates" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Email Templates Preview</CardTitle>
              <p className="text-sm text-gray-600">
                Preview of email templates used in the system
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="p-4 border rounded-lg">
                  <h4 className="font-semibold mb-2">Booking Confirmation</h4>
                  <p className="text-sm text-gray-600">
                    Sent when bookings are auto-confirmed
                  </p>
                </div>

                <div className="p-4 border rounded-lg">
                  <h4 className="font-semibold mb-2">Booking Pending</h4>
                  <p className="text-sm text-gray-600">
                    Sent for bookings requiring manual approval
                  </p>
                </div>

                <div className="p-4 border rounded-lg">
                  <h4 className="font-semibold mb-2">Booking Reminder</h4>
                  <p className="text-sm text-gray-600">
                    Sent before scheduled booking time
                  </p>
                </div>

                <div className="p-4 border rounded-lg">
                  <h4 className="font-semibold mb-2">Owner Notification</h4>
                  <p className="text-sm text-gray-600">
                    Sent to business owners for new bookings
                  </p>
                </div>

                <div className="p-4 border rounded-lg">
                  <h4 className="font-semibold mb-2">Cancellation Notice</h4>
                  <p className="text-sm text-gray-600">
                    Sent when bookings are cancelled
                  </p>
                </div>

                <div className="p-4 border rounded-lg">
                  <h4 className="font-semibold mb-2">Review Request</h4>
                  <p className="text-sm text-gray-600">
                    Sent after completed bookings
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}