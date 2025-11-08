"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth/AuthProvider"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Form, FormControl, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface BusinessSetupData {
  businessName: string
  businessType: string
  description: string
  address: string
  phone: string
  email: string
  website: string
  timezone: string
  maxReservationsPerSlot: number
  maxPeoplePerSlot: number
  sittingDuration: number
}

export default function BusinessSetupPage() {
  const { user, isLoading: authLoading, completeBusinessSetup } = useAuth()
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState(1)
  const [formData, setFormData] = useState<BusinessSetupData>({
    businessName: "",
    businessType: "RESTAURANT",
    description: "",
    address: "",
    phone: "",
    email: user?.email || "",
    website: "",
    timezone: "UTC",
    maxReservationsPerSlot: 4,
    maxPeoplePerSlot: 16,
    sittingDuration: 90
  })
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const totalSteps = 4

  const businessTypes = [
    { value: "RESTAURANT", label: "Restaurant" },
    { value: "VEHICLE_RENTAL", label: "Vehicle Rental" },
    { value: "BOAT_RENTAL", label: "Boat Rental" },
    { value: "MEETING", label: "Meeting Room" }
  ]

  const commonTimezones = [
    { value: "UTC", label: "UTC" },
    { value: "America/New_York", label: "Eastern Time" },
    { value: "America/Chicago", label: "Central Time" },
    { value: "America/Denver", label: "Mountain Time" },
    { value: "America/Los_Angeles", label: "Pacific Time" },
    { value: "Europe/London", label: "London" },
    { value: "Europe/Paris", label: "Paris" },
    { value: "Asia/Tokyo", label: "Tokyo" }
  ]

  useEffect(() => {
    // Only redirect if loading is complete
    if (!authLoading) {
      if (!user) {
        router.push("/login")
        return
      }

      if (user.businessSetupComplete) {
        router.push("/admin")
        return
      }

      // Restore saved progress if exists and user has no business
      if (typeof window !== 'undefined') {
        const savedProgress = localStorage.getItem('businessSetupProgress')
        if (savedProgress) {
          try {
            const progress = JSON.parse(savedProgress)
            const savedTime = new Date(progress.timestamp)
            const now = new Date()
            
            // Only restore if saved within last 24 hours
            if (now.getTime() - savedTime.getTime() < 24 * 60 * 60 * 1000) {
              setCurrentStep(progress.currentStep)
              setFormData(progress.formData)
            }
          } catch (error) {
            console.error('Failed to restore progress:', error)
          }
        }
      }
    }
  }, [user, authLoading, router])

  const handleInputChange = (field: keyof BusinessSetupData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    setError(null)
  }

  const validateCurrentStep = () => {
    switch (currentStep) {
      case 1:
        if (!formData.businessName.trim()) {
          setError("Business name is required")
          return false
        }
        if (!formData.businessType) {
          setError("Business type is required")
          return false
        }
        break
      case 2:
        if (!formData.description.trim()) {
          setError("Business description is required")
          return false
        }
        if (!formData.address.trim()) {
          setError("Business address is required")
          return false
        }
        break
      case 3:
        if (!formData.phone.trim() && !formData.email.trim()) {
          setError("At least one contact method (phone or email) is required")
          return false
        }
        break
      case 4:
        if (formData.maxReservationsPerSlot < 1) {
          setError("Maximum reservations per slot must be at least 1")
          return false
        }
        if (formData.maxPeoplePerSlot < 1) {
          setError("Maximum people per slot must be at least 1")
          return false
        }
        if (formData.sittingDuration < 15) {
          setError("Sitting duration must be at least 15 minutes")
          return false
        }
        break
    }
    return true
  }

  const handleNext = () => {
    if (!validateCurrentStep()) return

    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1)
    }
  }

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateCurrentStep()) return

    setIsSubmitting(true)
    setError(null)

    try {
      // Save progress to localStorage for resuming later
      if (typeof window !== 'undefined') {
        localStorage.setItem('businessSetupProgress', JSON.stringify({
          currentStep,
          formData,
          timestamp: new Date().toISOString()
        }))
      }

      // Create business via API
      const response = await fetch('/api/business', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.businessName,
          businessType: formData.businessType,
          description: formData.description,
          address: formData.address,
          contactEmail: formData.email,
          contactPhone: formData.phone,
          website: formData.website,
          timezone: formData.timezone,
          settingsCapacityJson: {
            maxReservations: formData.maxReservationsPerSlot,
            maxPeople: formData.maxPeoplePerSlot,
          },
          settingsBookingJson: {
            slotDurationMinutes: formData.sittingDuration,
            advanceBookingDays: 30,
            minPartySize: 1,
            maxPartySize: 12,
            autoConfirm: false,
          },
          settingsHoursJson: {
            monday: { open: '17:00', close: '23:00', closed: false },
            tuesday: { open: '17:00', close: '23:00', closed: false },
            wednesday: { open: '17:00', close: '23:00', closed: false },
            thursday: { open: '17:00', close: '23:00', closed: false },
            friday: { open: '17:00', close: '23:30', closed: false },
            saturday: { open: '17:00', close: '23:30', closed: false },
            sunday: { open: null, close: null, closed: true },
          },
          settingsRemindersJson: {
            reminderHours: 4,
            gracePeriodMinutes: 15,
          },
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to create business')
      }

      // Clear saved progress on successful completion
      if (typeof window !== 'undefined') {
        localStorage.removeItem('businessSetupProgress')
      }

      completeBusinessSetup()
      router.push("/admin")
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to save business settings. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">Basic Information</h2>
              <p className="text-muted-foreground mt-2">Let's start with the basics about your business</p>
            </div>

            <FormItem>
              <FormLabel htmlFor="businessName">Business Name *</FormLabel>
              <FormControl>
                <Input
                  id="businessName"
                  value={formData.businessName}
                  onChange={(e) => handleInputChange("businessName", e.target.value)}
                  placeholder="Enter your business name"
                  disabled={isSubmitting}
                />
              </FormControl>
            </FormItem>

            <FormItem>
              <FormLabel htmlFor="businessType">Business Type *</FormLabel>
              <select
                id="businessType"
                value={formData.businessType}
                onChange={(e) => handleInputChange("businessType", e.target.value)}
                className="w-full p-3 border rounded-md"
                disabled={isSubmitting}
              >
                {businessTypes.map(type => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </FormItem>

            <FormItem>
              <FormLabel htmlFor="timezone">Timezone</FormLabel>
              <select
                id="timezone"
                value={formData.timezone}
                onChange={(e) => handleInputChange("timezone", e.target.value)}
                className="w-full p-3 border rounded-md"
                disabled={isSubmitting}
              >
                {commonTimezones.map(tz => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </FormItem>
          </div>
        )

      case 2:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">Business Details</h2>
              <p className="text-muted-foreground mt-2">Tell customers more about your business</p>
            </div>

            <FormItem>
              <FormLabel htmlFor="description">Business Description *</FormLabel>
              <FormControl>
                <textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => handleInputChange("description", e.target.value)}
                  placeholder="Describe your business, cuisine, atmosphere, etc."
                  rows={4}
                  className="w-full p-3 border rounded-md resize-none"
                  disabled={isSubmitting}
                />
              </FormControl>
            </FormItem>

            <FormItem>
              <FormLabel htmlFor="address">Address *</FormLabel>
              <FormControl>
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => handleInputChange("address", e.target.value)}
                  placeholder="123 Main St, City, State 12345"
                  disabled={isSubmitting}
                />
              </FormControl>
            </FormItem>
          </div>
        )

      case 3:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">Contact Information</h2>
              <p className="text-muted-foreground mt-2">How customers can reach your business</p>
            </div>

            <FormItem>
              <FormLabel htmlFor="email">Business Email</FormLabel>
              <FormControl>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  placeholder="contact@yourbusiness.com"
                  disabled={isSubmitting}
                />
              </FormControl>
            </FormItem>

            <FormItem>
              <FormLabel htmlFor="phone">Business Phone</FormLabel>
              <FormControl>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => handleInputChange("phone", e.target.value)}
                  placeholder="+1 (555) 123-4567"
                  disabled={isSubmitting}
                />
              </FormControl>
            </FormItem>

            <FormItem>
              <FormLabel htmlFor="website">Website (Optional)</FormLabel>
              <FormControl>
                <Input
                  id="website"
                  value={formData.website}
                  onChange={(e) => handleInputChange("website", e.target.value)}
                  placeholder="https://yourbusiness.com"
                  disabled={isSubmitting}
                />
              </FormControl>
            </FormItem>
          </div>
        )

      case 4:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">Booking Settings</h2>
              <p className="text-muted-foreground mt-2">Configure how reservations work at your business</p>
            </div>

            <FormItem>
              <FormLabel htmlFor="maxReservationsPerSlot">Max Reservations Per Time Slot</FormLabel>
              <FormControl>
                <Input
                  id="maxReservationsPerSlot"
                  type="number"
                  min="1"
                  value={formData.maxReservationsPerSlot}
                  onChange={(e) => handleInputChange("maxReservationsPerSlot", parseInt(e.target.value) || 1)}
                  disabled={isSubmitting}
                />
              </FormControl>
            </FormItem>

            <FormItem>
              <FormLabel htmlFor="maxPeoplePerSlot">Max People Per Time Slot</FormLabel>
              <FormControl>
                <Input
                  id="maxPeoplePerSlot"
                  type="number"
                  min="1"
                  value={formData.maxPeoplePerSlot}
                  onChange={(e) => handleInputChange("maxPeoplePerSlot", parseInt(e.target.value) || 1)}
                  disabled={isSubmitting}
                />
              </FormControl>
            </FormItem>

            <FormItem>
              <FormLabel htmlFor="sittingDuration">Sitting Duration (minutes)</FormLabel>
              <FormControl>
                <Input
                  id="sittingDuration"
                  type="number"
                  min="15"
                  step="15"
                  value={formData.sittingDuration}
                  onChange={(e) => handleInputChange("sittingDuration", parseInt(e.target.value) || 90)}
                  disabled={isSubmitting}
                />
              </FormControl>
            </FormItem>

            <div className="bg-muted p-4 rounded-lg">
              <h3 className="font-semibold text-foreground mb-2">Recommended Settings for Restaurants</h3>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• 90-minute sittings for fine dining</li>
                <li>• 60-minute sittings for casual dining</li>
                <li>• Max reservations based on table count</li>
                <li>• Max people based on total seating capacity</li>
              </ul>
            </div>
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container mx-auto px-4 max-w-2xl">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-3xl font-bold">Business Setup</h1>
            <span className="text-sm text-muted-foreground">
              Step {currentStep} of {totalSteps}
            </span>
          </div>

          <div className="w-full bg-muted rounded-full h-2">
            <div
              className="bg-primary h-2 rounded-full transition-all duration-300"
              style={{ width: `${(currentStep / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Complete Your Business Profile</CardTitle>
            <CardDescription>
              This information will help customers find and book with your business
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form onSubmit={handleSubmit} className="space-y-6">
              {renderStepContent()}

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="flex justify-between pt-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrevious}
                  disabled={currentStep === 1 || isSubmitting}
                >
                  Previous
                </Button>

                {currentStep === totalSteps ? (
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? "Completing Setup..." : "Complete Setup"}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={handleNext}
                    disabled={isSubmitting}
                  >
                    Next
                  </Button>
                )}
              </div>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}