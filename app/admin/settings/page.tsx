'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useSession } from '@/components/auth/AuthProvider'
import { useRouter } from 'next/navigation'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'

import {
  Clock,
  Users,
  Settings,
  Calendar,
  Save,
  AlertCircle,
  Mail,
  Phone,
  MapPin,
  Globe,
  Building,
  Check,
} from 'lucide-react'

interface Business {
  id: number
  name: string
  businessType: string
  timezone: string
  contactEmail: string
  contactPhone?: string
  description?: string
  address?: string
  website?: string
  settingsCapacityJson?: {
    maxReservations: number
    maxPeople: number
  }
  settingsHoursJson?: {
    [key: string]: {
      open: string
      close: string
      closed: boolean
    }
  }
  settingsRemindersJson?: {
    reminderHours: number
    gracePeriodMinutes: number
  }
  settingsBookingJson?: {
    slotDurationMinutes: number
    advanceBookingDays: number
    minPartySize: number
    maxPartySize: number
    autoConfirm: boolean
  }
  settingsUiJson?: {
    primaryColor: string
    theme: 'light' | 'dark' | 'auto'
  }
}

const weekDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
const timezones = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Tokyo',
  'Australia/Sydney',
]

export default function SettingsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [business, setBusiness] = useState<Business | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    name: '',
    timezone: '',
    contactEmail: '',
    contactPhone: '',
    description: '',
    address: '',
    website: '',
    settingsCapacityJson: {
      maxReservations: 20,
      maxPeople: 50,
    },
    settingsHoursJson: {
      monday: { open: '09:00', close: '22:00', closed: false },
      tuesday: { open: '09:00', close: '22:00', closed: false },
      wednesday: { open: '09:00', close: '22:00', closed: false },
      thursday: { open: '09:00', close: '22:00', closed: false },
      friday: { open: '09:00', close: '22:00', closed: false },
      saturday: { open: '10:00', close: '23:00', closed: false },
      sunday: { open: '10:00', close: '21:00', closed: false },
    },
    settingsRemindersJson: {
      reminderHours: 24,
      gracePeriodMinutes: 15,
    },
    settingsBookingJson: {
      slotDurationMinutes: 90,
      advanceBookingDays: 30,
      minPartySize: 1,
      maxPartySize: 10,
      autoConfirm: false,
    },
    settingsUiJson: {
      primaryColor: '#000000',
      theme: 'auto' as 'light' | 'dark' | 'auto',
    },
  })

  const fetchBusinessSettings = async () => {
    try {
      const response = await fetch('/api/admin/settings')
      if (!response.ok) {
        if (response.status === 404) {
          setError('No business found. Please create a business first.')
          return
        }
        throw new Error('Failed to fetch settings')
      }

      const data = await response.json()
      const businessData = data.data

      setBusiness(businessData)
      setFormData({
        name: businessData.name || '',
        timezone: businessData.timezone || '',
        contactEmail: businessData.contactEmail || '',
        contactPhone: businessData.contactPhone || '',
        description: businessData.description || '',
        address: businessData.address || '',
        website: businessData.website || '',
        settingsCapacityJson: businessData.settingsCapacityJson || {
          maxReservations: 20,
          maxPeople: 50,
        },
        settingsHoursJson: businessData.settingsHoursJson || {
          monday: { open: '09:00', close: '22:00', closed: false },
          tuesday: { open: '09:00', close: '22:00', closed: false },
          wednesday: { open: '09:00', close: '22:00', closed: false },
          thursday: { open: '09:00', close: '22:00', closed: false },
          friday: { open: '09:00', close: '22:00', closed: false },
          saturday: { open: '10:00', close: '23:00', closed: false },
          sunday: { open: '10:00', close: '21:00', closed: false },
        },
        settingsRemindersJson: businessData.settingsRemindersJson || {
          reminderHours: 24,
          gracePeriodMinutes: 15,
        },
        settingsBookingJson: businessData.settingsBookingJson || {
          slotDurationMinutes: 90,
          advanceBookingDays: 30,
          minPartySize: 1,
          maxPartySize: 10,
          autoConfirm: false,
        },
        settingsUiJson: businessData.settingsUiJson || {
          primaryColor: '#000000',
          theme: 'auto',
        },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings')
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = useCallback((field: string, value: string | number | boolean) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }))
  }, [])

  const handleNestedChange = useCallback((parent: string, field: string, value: string | number | boolean) => {
    setFormData(prev => ({
      ...prev,
      [parent]: {
        ...(prev[parent as keyof typeof prev] as Record<string, string | number | boolean>),
        [field]: value,
      },
    }))
  }, [])

  const handleHoursChange = useCallback((day: string, field: string, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      settingsHoursJson: {
        ...prev.settingsHoursJson,
        [day]: {
          ...(prev.settingsHoursJson[day as keyof typeof prev.settingsHoursJson] || {}),
          [field]: value,
        },
      },
    }))
  }, [])

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    if (!business) return

    setSaving(true)
    setError(null)
    setSuccess(null)

    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: business.id,
          ...formData,
          // Ensure all required nested objects have defaults
          settingsRemindersJson: {
            reminderHours: formData.settingsRemindersJson?.reminderHours || 24,
            gracePeriodMinutes: formData.settingsRemindersJson?.gracePeriodMinutes || 15,
          },
          settingsBookingJson: {
            slotDurationMinutes: formData.settingsBookingJson?.slotDurationMinutes || 90,
            advanceBookingDays: formData.settingsBookingJson?.advanceBookingDays || 30,
            minPartySize: formData.settingsBookingJson?.minPartySize || 1,
            maxPartySize: formData.settingsBookingJson?.maxPartySize || 10,
            autoConfirm: formData.settingsBookingJson?.autoConfirm || false,
          },
          settingsUiJson: {
            primaryColor: formData.settingsUiJson?.primaryColor || '#000000',
            theme: formData.settingsUiJson?.theme || 'auto',
          },
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to update settings')
      }

      setSuccess('Settings updated successfully!')
      await fetchBusinessSettings() // Refresh data
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update settings')
    } finally {
      setSaving(false)
    }
  }, [business, formData])

  // Simple useEffect to fetch data on mount
  useEffect(() => {
    if (status === 'loading') return
    if (!session) {
      router.push('/auth/signin')
      return
    }

    fetchBusinessSettings()
  }, [status, session]) // Run when session or status changes

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (error && !business) {
    return (
      <div className="flex items-center justify-center h-64">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              <span>{error}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Settings</h2>
          <p className="text-muted-foreground">Manage your business configuration and preferences</p>
        </div>
        <div className="flex items-center space-x-2">
          {business && (
            <Badge variant="secondary" className="capitalize">
              {business.businessType.replace('_', ' ')}
            </Badge>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
          <AlertCircle className="h-5 w-5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-4 bg-primary/10 border border-primary/20 rounded-lg text-primary">
          <Check className="h-5 w-5" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name" className="flex items-center gap-2 mb-2">
                  <Building className="h-4 w-4" />
                  Business Name
                </Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="timezone" className="flex items-center gap-2 mb-2">
                  <Globe className="h-4 w-4" />
                  Timezone
                </Label>
                <Select value={formData.timezone} onValueChange={(value) => handleInputChange('timezone', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select timezone" />
                  </SelectTrigger>
                  <SelectContent>
                    {timezones.map((tz) => (
                      <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="contactEmail" className="flex items-center gap-2 mb-2">
                  <Mail className="h-4 w-4" />
                  Contact Email
                </Label>
                <Input
                  id="contactEmail"
                  type="email"
                  value={formData.contactEmail}
                  onChange={(e) => handleInputChange('contactEmail', e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="contactPhone" className="flex items-center gap-2 mb-2">
                  <Phone className="h-4 w-4" />
                  Contact Phone
                </Label>
                <Input
                  id="contactPhone"
                  value={formData.contactPhone}
                  onChange={(e) => handleInputChange('contactPhone', e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="address" className="flex items-center gap-2 mb-2">
                <MapPin className="h-4 w-4" />
                Address
              </Label>
              <Input
                id="address"
                value={formData.address}
                onChange={(e) => handleInputChange('address', e.target.value)}
                placeholder="123 Main St, City, State 12345"
              />
            </div>

            <div>
              <Label htmlFor="website" className="flex items-center gap-2 mb-2">
                <Globe className="h-4 w-4" />
                Website
              </Label>
              <Input
                id="website"
                type="url"
                value={formData.website}
                onChange={(e) => handleInputChange('website', e.target.value)}
                placeholder="https://yourrestaurant.com"
              />
            </div>

                      </CardContent>
        </Card>

        {/* Capacity Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Capacity Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="maxReservations" className="flex items-center gap-2 mb-2">
                  <Calendar className="h-4 w-4" />
                  Max Reservations per Time Slot
                </Label>
                <Input
                  id="maxReservations"
                  type="number"
                  min="1"
                  max="100"
                  value={formData.settingsCapacityJson.maxReservations}
                  onChange={(e) => handleNestedChange('settingsCapacityJson', 'maxReservations', parseInt(e.target.value))}
                />
                <p className="text-sm text-muted-foreground">Maximum number of simultaneous reservations</p>
              </div>
              <div>
                <Label htmlFor="maxPeople" className="flex items-center gap-2 mb-2">
                  <Users className="h-4 w-4" />
                  Max People per Time Slot (sitting)
                </Label>
                <Input
                  id="maxPeople"
                  type="number"
                  min="1"
                  max="500"
                  value={formData.settingsCapacityJson.maxPeople}
                  onChange={(e) => handleNestedChange('settingsCapacityJson', 'maxPeople', parseInt(e.target.value))}
                />
                <p className="text-sm text-muted-foreground">Total people capacity per time slot</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Business Hours */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Business Hours
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {weekDays.map((day) => (
                  <div key={day} className="space-y-2 sm:space-y-0">
                    {/* Mobile layout - vertical */}
                    <div className="sm:hidden flex flex-col space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="capitalize font-medium">
                          {day}
                        </div>
                        <Switch
                          checked={!formData.settingsHoursJson[day as keyof typeof formData.settingsHoursJson]?.closed}
                          onCheckedChange={(checked) => handleHoursChange(day, 'closed', !checked)}
                        />
                      </div>
                      {!formData.settingsHoursJson[day as keyof typeof formData.settingsHoursJson]?.closed ? (
                        <div className="flex items-center gap-2 pl-4">
                          <Input
                            type="time"
                            value={formData.settingsHoursJson[day as keyof typeof formData.settingsHoursJson]?.open}
                            onChange={(e) => handleHoursChange(day, 'open', e.target.value)}
                            className="flex-1"
                          />
                          <span className="text-sm">to</span>
                          <Input
                            type="time"
                            value={formData.settingsHoursJson[day as keyof typeof formData.settingsHoursJson]?.close}
                            onChange={(e) => handleHoursChange(day, 'close', e.target.value)}
                            className="flex-1"
                          />
                        </div>
                      ) : (
                        <div className="text-sm text-muted-foreground pl-4">Closed</div>
                      )}
                    </div>

                    {/* Desktop layout - horizontal */}
                    <div className="hidden sm:flex items-center gap-4">
                      <div className="w-20 lg:w-24 capitalize font-medium text-sm">
                        {day}
                      </div>
                      <Switch
                        checked={!formData.settingsHoursJson[day as keyof typeof formData.settingsHoursJson]?.closed}
                        onCheckedChange={(checked) => handleHoursChange(day, 'closed', !checked)}
                      />
                      {!formData.settingsHoursJson[day as keyof typeof formData.settingsHoursJson]?.closed && (
                        <>
                          <Input
                            type="time"
                            value={formData.settingsHoursJson[day as keyof typeof formData.settingsHoursJson]?.open}
                            onChange={(e) => handleHoursChange(day, 'open', e.target.value)}
                            className="w-24 lg:w-28"
                          />
                          <span className="text-sm text-muted-foreground">to</span>
                          <Input
                            type="time"
                            value={formData.settingsHoursJson[day as keyof typeof formData.settingsHoursJson]?.close}
                            onChange={(e) => handleHoursChange(day, 'close', e.target.value)}
                            className="w-24 lg:w-28"
                          />
                        </>
                      )}
                      {formData.settingsHoursJson[day as keyof typeof formData.settingsHoursJson]?.closed && (
                        <span className="text-sm text-muted-foreground">Closed</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => {
                    // Find a day that's not closed to use as template
                    const templateDay = weekDays.find(day => !formData.settingsHoursJson[day as keyof typeof formData.settingsHoursJson]?.closed)
                    if (templateDay) {
                      const templateHours = formData.settingsHoursJson[templateDay as keyof typeof formData.settingsHoursJson]
                      weekDays.forEach(day => {
                        if (day !== templateDay) {
                          handleHoursChange(day, 'open', templateHours?.open || '09:00')
                          handleHoursChange(day, 'close', templateHours?.close || '22:00')
                          handleHoursChange(day, 'closed', false)
                        }
                      })
                    }
                  }}
                  className="w-full"
                >
                  Apply to all days
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Booking Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Booking Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="slotDurationMinutes" className="flex items-center gap-2 mb-2">
                    <Clock className="h-4 w-4" />
                    Slot Duration (minutes)
                  </Label>
                  <Select
                    value={formData.settingsBookingJson.slotDurationMinutes.toString()}
                    onValueChange={(value) => handleNestedChange('settingsBookingJson', 'slotDurationMinutes', parseInt(value))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="60">60 minutes</SelectItem>
                      <SelectItem value="90">90 minutes</SelectItem>
                      <SelectItem value="120">120 minutes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="advanceBookingDays" className="flex items-center gap-2 mb-2">
                    <Calendar className="h-4 w-4" />
                    Advance Booking (days)
                  </Label>
                  <Input
                    id="advanceBookingDays"
                    type="number"
                    min="1"
                    max="365"
                    value={formData.settingsBookingJson.advanceBookingDays}
                    onChange={(e) => handleNestedChange('settingsBookingJson', 'advanceBookingDays', parseInt(e.target.value))}
                  />
                </div>
              </div>

              </CardContent>
          </Card>
        </div>

        {/* Save Button */}
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => window.history.back()}
            disabled={saving}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto min-w-32"
          >
            {saving ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Settings
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}