import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Users,
  Star,
  ExternalLink,
} from 'lucide-react'

// Mock data for demonstration
const businesses = [
  {
    id: 1,
    name: "The Garden Restaurant",
    cuisine: "Italian",
    rating: 4.5,
    address: "123 Main St, City",
    phone: "(555) 123-4567",
    email: "info@gardenrestaurant.com",
    hours: "11:00 AM - 10:00 PM",
    priceRange: "$$",
    features: ["Outdoor Seating", "Vegetarian Options", "WiFi"]
  },
  {
    id: 2,
    name: "Sushi Paradise",
    cuisine: "Japanese",
    rating: 4.8,
    address: "456 Oak Ave, City",
    phone: "(555) 987-6543",
    email: "hello@sushiparadise.com",
    hours: "12:00 PM - 11:00 PM",
    priceRange: "$$$",
    features: ["Sushi Bar", "Private Rooms", "Sake Selection"]
  },
  {
    id: 3,
    name: "Burger Joint",
    cuisine: "American",
    rating: 4.2,
    address: "789 Market St, City",
    phone: "(555) 456-7890",
    email: "orders@burgerjoint.com",
    hours: "10:00 AM - 12:00 AM",
    priceRange: "$",
    features: ["Kids Menu", "Late Night", "Delivery"]
  }
]

export default function BusinessesPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Featured Restaurants</h1>
              <p className="mt-2 text-gray-600">
                Discover great dining options in your area
              </p>
            </div>
            <Link href="/">
              <Button variant="outline">
                Back to Home
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Business List */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {businesses.map((business) => (
            <Card key={business.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-xl mb-1">{business.name}</CardTitle>
                    <p className="text-gray-600">{business.cuisine} • {business.priceRange}</p>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                    <span className="text-sm font-medium">{business.rating}</span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Contact Info */}
                <div className="space-y-2">
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <MapPin className="h-4 w-4" />
                    <span>{business.address}</span>
                  </div>
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <Phone className="h-4 w-4" />
                    <span>{business.phone}</span>
                  </div>
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <Mail className="h-4 w-4" />
                    <span>{business.email}</span>
                  </div>
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <Clock className="h-4 w-4" />
                    <span>{business.hours}</span>
                  </div>
                </div>

                {/* Features */}
                <div>
                  <div className="flex flex-wrap gap-2">
                    {business.features.map((feature, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                      >
                        {feature}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex space-x-3 pt-4">
                  <Button className="flex-1">
                    <Users className="mr-2 h-4 w-4" />
                    Make Reservation
                  </Button>
                  <Button variant="outline" size="icon">
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Call to Action */}
        <div className="mt-16 text-center bg-blue-50 rounded-lg p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Own a Restaurant?
          </h2>
          <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
            Join Biim Bookings and start managing your reservations with ease.
            Get access to powerful tools to streamline your operations.
          </p>
          <Link href="/admin">
            <Button size="lg">
              List Your Restaurant
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}