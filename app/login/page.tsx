"use client"

import { LoginForm } from "@/components/auth/LoginForm"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            Biim Bookings
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground mt-2">
            Restaurant Reservation Platform
          </p>
        </div>

        <LoginForm />
      </div>
    </div>
  )
}