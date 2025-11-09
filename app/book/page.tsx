"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { format, addDays, isSameDay, isAfter, isBefore } from "date-fns";
import { Calendar as CalendarIcon, Clock, Users, Check, ArrowLeft, ArrowRight, Building, MapPin, Phone, AlertTriangle, RefreshCw } from "lucide-react";
import { useSearchParams } from "next/navigation";

// Define types for availability
interface TimeSlot {
  timeString: string;
  available: boolean;
  startTime: string;
  endTime: string;
  status?: string;
  canAccommodateParty?: boolean;
}

interface DayAvailability {
  date: Date;
  available: boolean;
  timeSlots: TimeSlot[];
}

interface BusinessDetails {
  id: number;
  name: string;
  description?: string;
  address?: string;
  contactPhone?: string;
  contactEmail?: string;
  website?: string;
  timezone?: string;
  businessType?: string;
  settingsHoursJson?: Record<string, any>;
}

type BookingStep = 1 | 2 | 3;

function BookPage() {
  const searchParams = useSearchParams();
  const urlBusinessId = searchParams.get('business') || searchParams.get('businessId') || "3";
  
  // State for step navigation
  const [currentStep, setCurrentStep] = useState<BookingStep>(1);
  
  // State for booking data
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedTime, setSelectedTime] = useState<string | undefined>(undefined);
  const [partySize, setPartySize] = useState<string>("2");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");
  const [businessId, setBusinessId] = useState<string>(urlBusinessId);
  
  // State for data fetching
  const [availability, setAvailability] = useState<DayAvailability[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [businessDetails, setBusinessDetails] = useState<BusinessDetails | null>(null);
  
  // Error and loading states
  const [businessDetailsError, setBusinessDetailsError] = useState<string | null>(null);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [timeSlotsLoading, setTimeSlotsLoading] = useState(false);
  const [partySizeLoading, setPartySizeLoading] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  
  // Cache for availability data to avoid repeated requests
  const availabilityCache = useRef<Map<string, { data: any, timestamp: number }>>(new Map());
  const CACHE_TTL = 5 * 60 * 1000; // 5 minutes cache

  // Fetch business details
  useEffect(() => {
    const fetchBusinessDetails = async () => {
      try {
        setBusinessDetailsError(null);
        const res = await fetch(`/api/public/business/${businessId}`);
        if (res.ok) {
          const data = await res.json();
          setBusinessDetails(data.data);
        } else {
          throw new Error(`Failed to fetch business details: ${res.status}`);
        }
      } catch (error) {
        console.error("Error fetching business details:", error);
        setBusinessDetailsError("Unable to load restaurant information. Please try again later.");
      }
    };

    fetchBusinessDetails();
  }, [businessId]);

  // Fetch availability for the next 30 days using batch API with caching
  useEffect(() => {
    const fetchAvailability = async () => {
      setLoading(true);
      setAvailabilityError(null);
      try {
        const today = new Date();
        const endDate = addDays(today, 30);
        
        // Generate array of date strings for the next 30 days
        const dateStrings: string[] = [];
        const dates: Date[] = [];
        for (let d = new Date(today); d <= endDate; d.setDate(d.getDate() + 1)) {
          const dateStr = format(d, "yyyy-MM-dd");
          dateStrings.push(dateStr);
          dates.push(new Date(d));
        }
        
        // Create cache key
        const cacheKey = `${businessId}-${partySize}-${dateStrings.join(',')}`;
        const now = Date.now();
        
        // Check cache first
        const cached = availabilityCache.current.get(cacheKey);
        if (cached && (now - cached.timestamp) < CACHE_TTL) {
          // Transform cached data into the expected format
          const results = dates.map((date) => {
            const dateStr = format(date, "yyyy-MM-dd");
            const dayData = cached.data.results.find((r: any) => r.date === dateStr);
            
            return {
              date,
              available: dayData?.isAvailable || false,
              timeSlots: dayData?.timeSlots || []
            };
          });
          
          setAvailability(results);
          setLoading(false);
          return;
        }
        
        // Fetch availability for all dates in a single batch request
        const res = await fetch(
          `/api/public/availability/batch/${businessId}?dates=${dateStrings.join(',')}&partySize=${partySize}`
        );
        
        if (!res.ok) {
          throw new Error(`Failed to fetch availability: ${res.status}`);
        }
        
        const data = await res.json();
        
        // Store in cache
        availabilityCache.current.set(cacheKey, {
          data,
          timestamp: now
        });
        
        // Transform the batch response into the expected format
        const results = dates.map((date, index) => {
          const dateStr = format(date, "yyyy-MM-dd");
          const dayData = data.results.find((r: any) => r.date === dateStr);
          
          return {
            date,
            available: dayData?.isAvailable || false,
            timeSlots: dayData?.timeSlots || []
          };
        });
        
        setAvailability(results);
      } catch (error) {
        console.error("Error fetching availability:", error);
        setAvailabilityError("Unable to load availability. Please check your connection and try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchAvailability();
  }, [businessId, partySize]);

  // Get time slots for selected date
  const getTimeSlotsForSelectedDate = (): TimeSlot[] => {
    if (!selectedDate) return [];
    
    const dayAvailability = availability.find(
      (day) => isSameDay(day.date, selectedDate)
    );
    
    return dayAvailability?.timeSlots || [];
  };

  // Handle time slot selection with proper validation
  const handleTimeSlotSelection = (slot: TimeSlot) => {
    if (!slot.available) {
      // Show feedback for unavailable slots
      return;
    }
    
    // Clear any previously selected time that might not be available
    setSelectedTime(slot.timeString);
  };

  // Reset selected time when date changes or becomes unavailable
  useEffect(() => {
    if (selectedDate) {
      setTimeSlotsLoading(true);
      
      // Check if currently selected time is still available
      const availableSlots = getTimeSlotsForSelectedDate();
      const isCurrentSelectionStillAvailable = selectedTime &&
        availableSlots.some(slot => slot.timeString === selectedTime && slot.available);
      
      // Clear selected time if it's no longer available
      if (selectedTime && !isCurrentSelectionStillAvailable) {
        setSelectedTime(undefined);
      }
      
      // Simulate a brief loading state for better UX
      const timer = setTimeout(() => {
        setTimeSlotsLoading(false);
      }, 300);
      return () => clearTimeout(timer);
    } else {
      // Clear selected time when no date is selected
      setSelectedTime(undefined);
    }
  }, [selectedDate, availability, selectedTime]);

  // Check if a date has availability
  const isDateAvailable = (date: Date): boolean => {
    const dayAvailability = availability.find(
      (day) => isSameDay(day.date, date)
    );
    
    return dayAvailability?.available || false;
  };

  // Handle booking submission
  const handleBooking = async () => {
    if (!selectedDate || !selectedTime || !customerName || !customerEmail || !customerPhone) {
      setBookingError("Please fill in all required fields");
      return;
    }

    setSubmitting(true);
    setBookingError(null);
    try {
      // Find the selected time slot to get the full ISO datetime
      const selectedSlot = getTimeSlotsForSelectedDate().find(
        slot => slot.timeString === selectedTime
      );
      
      const response = await fetch("/api/public/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          businessId: parseInt(businessId),
          startTime: selectedSlot?.startTime || new Date(
            format(selectedDate, "yyyy-MM-dd") + "T" + selectedTime
          ).toISOString(),
          peopleCount: parseInt(partySize),
          customerName,
          customerEmail,
          customerPhone,
          specialRequests,
          clientData: {
            source: "PUBLIC_BOOKING_PAGE"
          }
        }),
      });

      if (response.ok) {
        setBookingSuccess(true);
      } else {
        const errorData = await response.json();
        setBookingError(errorData.error || "Failed to create booking");
      }
    } catch (error) {
      console.error("Error creating booking:", error);
      setBookingError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // Retry functions
  const retryBusinessDetails = () => {
    setRetryCount(prev => prev + 1);
    setBusinessDetailsError(null);
    const fetchBusinessDetails = async () => {
      try {
        const res = await fetch(`/api/public/business/${businessId}`);
        if (res.ok) {
          const data = await res.json();
          setBusinessDetails(data.data);
        } else {
          throw new Error(`Failed to fetch business details: ${res.status}`);
        }
      } catch (error) {
        console.error("Error fetching business details:", error);
        setBusinessDetailsError("Unable to load restaurant information. Please try again later.");
      }
    };
    fetchBusinessDetails();
  };

  const retryAvailability = () => {
    setRetryCount(prev => prev + 1);
    setAvailabilityError(null);
    
    // Clear cache for this business and party size combination
    const keysToDelete: string[] = [];
    availabilityCache.current.forEach((value, key) => {
      if (key.startsWith(`${businessId}-${partySize}-`)) {
        keysToDelete.push(key);
      }
    });
    keysToDelete.forEach(key => availabilityCache.current.delete(key));
    
    const fetchAvailability = async () => {
      setLoading(true);
      try {
        const today = new Date();
        const endDate = addDays(today, 30);
        
        // Generate array of date strings for the next 30 days
        const dateStrings: string[] = [];
        const dates: Date[] = [];
        for (let d = new Date(today); d <= endDate; d.setDate(d.getDate() + 1)) {
          const dateStr = format(d, "yyyy-MM-dd");
          dateStrings.push(dateStr);
          dates.push(new Date(d));
        }
        
        // Fetch availability for all dates in a single batch request
        const res = await fetch(
          `/api/public/availability/batch/${businessId}?dates=${dateStrings.join(',')}&partySize=${partySize}`
        );
        
        if (!res.ok) {
          throw new Error(`Failed to fetch availability: ${res.status}`);
        }
        
        const data = await res.json();
        
        // Store in cache
        const cacheKey = `${businessId}-${partySize}-${dateStrings.join(',')}`;
        availabilityCache.current.set(cacheKey, {
          data,
          timestamp: Date.now()
        });
        
        // Transform batch response into the expected format
        const results = dates.map((date, index) => {
          const dateStr = format(date, "yyyy-MM-dd");
          const dayData = data.results.find((r: any) => r.date === dateStr);
          
          return {
            date,
            available: dayData?.isAvailable || false,
            timeSlots: dayData?.timeSlots || []
          };
        });
        
        setAvailability(results);
      } catch (error) {
        console.error("Error fetching availability:", error);
        setAvailabilityError("Unable to load availability. Please check your connection and try again.");
      } finally {
        setLoading(false);
      }
    };
    fetchAvailability();
  };

  // Handle party size change with loading state
  const handlePartySizeChange = (value: string) => {
    setPartySizeLoading(true);
    setPartySize(value);
    // Simulate loading state for better UX
    setTimeout(() => {
      setPartySizeLoading(false);
    }, 500);
  };

  // Get missing fields for continue button
  const getMissingFieldsForStep1 = () => {
    const missing = [];
    if (!selectedDate) missing.push("date");
    if (!selectedTime) missing.push("time");
    return missing;
  };

  const getMissingFieldsForStep2 = () => {
    const missing = [];
    if (!customerName) missing.push("name");
    if (!customerEmail) missing.push("email");
    if (!customerPhone) missing.push("phone");
    return missing;
  };

  // Reset form after successful booking
  useEffect(() => {
    if (bookingSuccess) {
      // Reset form after 5 seconds
      const timer = setTimeout(() => {
        setBookingSuccess(false);
        setCurrentStep(1);
        setSelectedDate(undefined);
        setSelectedTime(undefined);
        setCustomerName("");
        setCustomerEmail("");
        setCustomerPhone("");
        setSpecialRequests("");
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [bookingSuccess]);

  // Navigation functions
  const canProceedToStep2 = () => {
    return selectedDate && selectedTime;
  };

  const canProceedToStep3 = () => {
    return selectedDate && selectedTime && customerName && customerEmail && customerPhone;
  };

  const goToNextStep = () => {
    if (currentStep === 1 && canProceedToStep2()) {
      setCurrentStep(2);
    } else if (currentStep === 2 && canProceedToStep3()) {
      setCurrentStep(3);
    }
  };

  const goToPreviousStep = () => {
    if (currentStep > 1) {
      setCurrentStep((currentStep - 1) as BookingStep);
    }
  };

  // Get operating hours for today
  const getTodayOperatingHours = () => {
    if (!businessDetails?.settingsHoursJson) return null;
    
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    const todayHours = businessDetails.settingsHoursJson[today];
    
    if (!todayHours || todayHours.closed) return null;
    
    return `${todayHours.open} - ${todayHours.close}`;
  };

  // Step 1: Calendar and Time Selection
  const renderStep1 = () => (
    <div className="space-y-6">
      <div className="grid md:grid-cols-3 gap-4 md:gap-6 max-w-4xl mx-auto">
        {/* Business Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building className="h-5 w-5" />
              {businessDetails?.name || "Restaurant"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {businessDetailsError ? (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Loading Error</AlertTitle>
                <AlertDescription>{businessDetailsError}</AlertDescription>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={retryBusinessDetails}
                  className="mt-2"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Retry
                </Button>
              </Alert>
            ) : (
              <>
                {businessDetails?.address && (
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="h-4 w-4 mt-0.5 text-gray-500" />
                    <span className="text-gray-600">{businessDetails.address}</span>
                  </div>
                )}
                {businessDetails?.contactPhone && (
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 text-gray-500" />
                    <span className="text-gray-600">{businessDetails.contactPhone}</span>
                  </div>
                )}
                <div className="pt-2 border-t">
                  <p className="text-sm font-medium text-gray-900">Today's Hours</p>
                  <p className="text-sm text-gray-600">
                    {getTodayOperatingHours() || "Closed today"}
                  </p>
                </div>
              </>
            )}
            <div>
              <Label htmlFor="partySize-step1" className="text-sm font-medium">Party Size</Label>
              <Select value={partySize} onValueChange={handlePartySizeChange} disabled={partySizeLoading}>
                <SelectTrigger id="partySize-step1" className="mt-1">
                  <SelectValue placeholder="Select party size" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem key="1" value="1">1 Person</SelectItem>
                  <SelectItem key="2" value="2">2 People</SelectItem>
                  <SelectItem key="3" value="3">3 People</SelectItem>
                  <SelectItem key="4" value="4">4 People</SelectItem>
                  <SelectItem key="5" value="5">5 People</SelectItem>
                  <SelectItem key="6" value="6">6 People</SelectItem>
                  <SelectItem key="7" value="7">7 People</SelectItem>
                  <SelectItem key="8" value="8">8 People</SelectItem>
                  <SelectItem key="9" value="9">9 People</SelectItem>
                  <SelectItem key="10" value="10">10+ People</SelectItem>
                </SelectContent>
              </Select>
              {partySizeLoading && (
                <div className="flex items-center gap-2 mt-2 text-sm text-gray-500">
                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-primary"></div>
                  Updating availability...
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Calendar */}
        <Card className="md:col-span-2 gap-0 p-0">
          <CardContent className="relative p-0 md:pr-48">
            {availabilityError ? (
              <div className="p-6">
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Availability Error</AlertTitle>
                  <AlertDescription>{availabilityError}</AlertDescription>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={retryAvailability}
                    className="mt-2"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Retry
                  </Button>
                </Alert>
              </div>
            ) : loading ? (
              <div className="flex flex-col items-center justify-center py-8 space-y-4">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                <p className="text-sm text-gray-600">Loading availability...</p>
              </div>
            ) : (
              <>
                <div className="p-4 md:p-6">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    defaultMonth={selectedDate || new Date()}
                    disabled={(date: Date) =>
                      isBefore(date, new Date()) ||
                      !isDateAvailable(date)
                    }
                    showOutsideDays={false}
                    modifiers={{
                      available: availability
                        .filter(day => day.available)
                        .map(day => day.date)
                    }}
                    className="bg-transparent p-0 [--cell-size:1.75rem] sm:[--cell-size:2rem] md:[--cell-size:2.5rem] lg:[--cell-size:3rem]"
                    formatters={{
                      formatWeekdayName: (date) => {
                        return date.toLocaleString("en-US", { weekday: "short" })
                      },
                    }}
                  />
                </div>
                <div className="time-slots-scrollbar no-scrollbar time-slots-panel flex max-h-72 w-full scroll-pb-6 flex-col gap-4 overflow-y-auto border-t p-4 md:absolute md:inset-y-0 md:right-0 md:max-h-none md:w-48 md:border-l md:border-t-0 md:p-6">
                  <div className="grid gap-2">
                    {timeSlotsLoading ? (
                      <div className="flex flex-col items-center justify-center py-4 space-y-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                        <p className="text-xs text-gray-500">Loading times...</p>
                      </div>
                    ) : (
                      <>
                        {getTimeSlotsForSelectedDate().map((slot, index) => (
                          <Button
                            key={`${slot.timeString}-${index}`}
                            variant={selectedTime === slot.timeString ? "default" : slot.available ? "outline" : "ghost"}
                            onClick={() => handleTimeSlotSelection(slot)}
                            className={`w-full shadow-none transition-all min-h-[44px] ${
                              slot.available
                                ? selectedTime === slot.timeString
                                  ? "bg-primary text-primary-foreground"
                                  : "hover:bg-primary/10"
                                : "text-gray-400 cursor-not-allowed opacity-60"
                            }`}
                            disabled={!slot.available}
                          >
                            <div className="flex items-center justify-between w-full">
                              <span>{slot.timeString}</span>
                              {!slot.available && (
                                <span className="text-xs">Unavailable</span>
                              )}
                            </div>
                          </Button>
                        ))}
                        {getTimeSlotsForSelectedDate().length === 0 && selectedDate && (
                          <div className="text-center py-4">
                            <AlertTriangle className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                            <p className="text-gray-500 text-sm">
                              No available times for this date
                            </p>
                            <p className="text-gray-400 text-xs mt-1">
                              Try selecting a different date
                            </p>
                          </div>
                        )}
                        {!selectedDate && (
                          <div className="text-center py-4">
                            <CalendarIcon className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                            <p className="text-gray-500 text-sm">
                              Select a date to view available times
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </CardContent>
          <CardFooter className="flex flex-col gap-4 border-t !py-4 px-4 md:!py-5 md:px-6 md:flex-row">
            <div className="text-xs md:text-sm">
              {selectedDate && selectedTime ? (
                <>
                  Your reservation is for{" "}
                  <span className="font-medium">
                    {" "}
                    {selectedDate?.toLocaleDateString("en-US", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}{" "}
                  </span>
                  at <span className="font-medium">{selectedTime}</span>.
                </>
              ) : (
                <>
                  Select a date and time for your reservation.
                  {!selectedDate && !selectedTime && (
                    <p className="text-xs text-gray-500 mt-1">
                      Missing: date, time
                    </p>
                  )}
                  {selectedDate && !selectedTime && (
                    <p className="text-xs text-gray-500 mt-1">
                      Missing: time
                    </p>
                  )}
                </>
              )}
            </div>
            <Button
              disabled={!selectedDate || !selectedTime}
              className="w-full md:ml-auto md:w-auto min-h-[44px]"
              onClick={goToNextStep}
            >
              Continue
            </Button>
          </CardFooter>
        </Card>
      </div>

    </div>
  );

  // Step 2: Personal Information
  const renderStep2 = () => (
    <div className="space-y-6">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Contact Information</CardTitle>
            <CardDescription>
              We'll use this information to confirm your reservation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-4 md:p-6">
            <div>
              <Label htmlFor="name" className="text-sm md:text-base">Name *</Label>
              <Input
                id="name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your full name"
                className="min-h-[44px] text-base"
              />
            </div>
            <div>
              <Label htmlFor="email" className="text-sm md:text-base">Email *</Label>
              <Input
                id="email"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="your.email@example.com"
                className="min-h-[44px] text-base"
              />
            </div>
            <div>
              <Label htmlFor="phone" className="text-sm md:text-base">Phone *</Label>
              <Input
                id="phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+1 (555) 123-4567"
                className="min-h-[44px] text-base"
              />
            </div>
            <div>
              <Label htmlFor="specialRequests" className="text-sm md:text-base">Special Requests (Optional)</Label>
              <textarea
                id="specialRequests"
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Any special requests or dietary requirements?"
                className="mt-1 min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Navigation */}
      <div className="flex flex-col sm:flex-row justify-between gap-4 max-w-2xl mx-auto px-4">
        <Button
          variant="outline"
          onClick={goToPreviousStep}
          className="flex items-center gap-2 min-h-[44px] w-full sm:w-auto"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>
        <div className="flex flex-col items-end gap-2 w-full sm:w-auto">
          {!canProceedToStep3() && (
            <p className="text-xs text-gray-500">
              Missing: {getMissingFieldsForStep2().join(", ")}
            </p>
          )}
          <Button
            onClick={goToNextStep}
            disabled={!canProceedToStep3()}
            className="flex items-center gap-2 min-h-[44px] w-full sm:w-auto"
          >
            Continue
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  // Step 3: Booking Preview and Confirmation
  const renderStep3 = () => (
    <div className="space-y-6">
      <div className="max-w-2xl mx-auto space-y-6 px-4">
        {/* Booking Details */}
        <Card>
          <CardHeader>
            <CardTitle>Booking Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-4 md:p-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">Date</p>
                <p className="font-medium text-sm md:text-base">
                  {selectedDate && format(selectedDate, "EEEE, MMMM d, yyyy")}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Time</p>
                <p className="font-medium text-sm md:text-base">{selectedTime}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Party Size</p>
                <p className="font-medium text-sm md:text-base">{partySize} {partySize === "1" ? "Person" : "People"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Restaurant</p>
                <p className="font-medium text-sm md:text-base">{businessDetails?.name || "Restaurant"}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Customer Information */}
        <Card>
          <CardHeader>
            <CardTitle>Contact Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-4 md:p-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">Name</p>
                <p className="font-medium text-sm md:text-base">{customerName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Email</p>
                <p className="font-medium text-sm md:text-base">{customerEmail}</p>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-gray-600">Phone</p>
                <p className="font-medium text-sm md:text-base">{customerPhone}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Error Display */}
        {bookingError && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Booking Error</AlertTitle>
            <AlertDescription>{bookingError}</AlertDescription>
          </Alert>
        )}
        
        {/* Confirmation Button */}
        <Button
          className="w-full min-h-[44px] text-base"
          onClick={handleBooking}
          disabled={submitting}
          size="lg"
        >
          {submitting ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              Processing...
            </>
          ) : (
            "Confirm Booking"
          )}
        </Button>
      </div>

      {/* Navigation */}
      <div className="flex justify-center max-w-2xl mx-auto px-4">
        <Button
          variant="outline"
          onClick={goToPreviousStep}
          className="flex items-center gap-2 min-h-[44px] w-full sm:w-auto"
        >
          <ArrowLeft className="h-4 w-4" />
          Edit Details
        </Button>
      </div>
    </div>
  );

  // Success Message
  if (bookingSuccess) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-8 pb-8 text-center">
            <div className="flex justify-center mb-4">
              <div className="rounded-full bg-green-100 p-3">
                <Check className="h-8 w-8 text-green-600" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-green-800 mb-2">Reservation Confirmed!</h2>
            <p className="text-green-700 mb-4">
              Your reservation for {partySize} {partySize === "1" ? "person" : "people"} on{" "}
              {selectedDate && format(selectedDate, "MMMM d, yyyy")} at {selectedTime} has been confirmed.
            </p>
            <p className="text-green-700">
              A confirmation email has been sent to {customerEmail}.
            </p>
            <p className="text-sm text-green-600 mt-4">
              You will be redirected to the booking page in a few seconds...
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Progress Indicator
  const renderProgressIndicator = () => {
    const progressValue = (currentStep / 3) * 100;
    const stepTexts = {
      1: "Select Date & Time",
      2: "Your Information",
      3: "Confirm Booking"
    };
    
    return (
      <div className="sticky top-0 z-10 bg-background py-4 mb-6 md:mb-8 px-4">
        <div className="max-w-md mx-auto">
          <Progress value={progressValue} className="mb-2" />
          <p className="text-center text-sm font-medium text-foreground">
            {stepTexts[currentStep]}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="container mx-auto px-4 py-6 md:py-8 max-w-6xl">
      {renderProgressIndicator()}
      {currentStep === 1 && renderStep1()}
      {currentStep === 2 && renderStep2()}
      {currentStep === 3 && renderStep3()}
    </div>
  );
}

// Wrapper component to handle Suspense boundary
function BookPageWrapper() {
  return (
    <Suspense fallback={
      <div className="container mx-auto px-4 py-6 md:py-8 max-w-6xl">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    }>
      <BookPage />
    </Suspense>
  );
}

export default BookPageWrapper;