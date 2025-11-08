# 🛠️ Development Guide

Complete guide for setting up the development environment and workflow for Biim Bookings.

## 🚀 Quick Start

### 1. Project Setup

```bash
# Create Next.js project with required configurations
npx create-next-app@latest biim-bookings --typescript --tailwind --eslint --app

# Navigate to project
cd biim-bookings

# Install shadcn/ui
npx shadcn@latest init
```

### 2. shadcn/ui Components Installation

```bash
# Required components for Dashboard-01 layout
npx shadcn@latest add card button input form select table badge dropdown-menu tabs navigation-menu avatar

# Calendar and date handling
npx shadcn@latest add calendar popover

# Additional UI components
npx shadcn@latest add dialog alert dialog sheet
npx shadcn@latest add progress separator
npx shadcn@latest add textarea label
npx shadcn@latest add checkbox radio-group
```

### 3. Database Setup

```bash
# Install Prisma
npm install prisma @prisma/client

# Initialize Prisma
npx prisma init

# Set up PostgreSQL (Vercel Postgres or Supabase)
# Add DATABASE_URL to .env.local

# Create initial migration
npx prisma migrate dev --name init

# Generate Prisma client
npx prisma generate
```

### 4. Authentication Setup

```bash
# Install NextAuth.js
npm install next-auth @auth/prisma-adapter

# Install additional providers (Google, GitHub)
npm install @next-auth/google-provider @next-auth/github-provider
```

### 5. Email Service Setup

```bash
# Install email service (Resend recommended for Vercel)
npm install react-email @react-email/components resend

# Or SendGrid alternative
npm install @sendgrid/mail
```

## 📁 Development Workflow

### Branch Strategy
- `main` - Production-ready code
- `develop` - Integration branch
- `feature/*` - Feature-specific branches
- `fix/*` - Bug fixes
- `refactor/*` - Code refactoring

### Commit Convention
```
type(scope): description

Examples:
feat(admin): add booking management table
fix(calendar): resolve timezone handling bug
docs(api): update booking endpoint documentation
refactor(database): optimize booking queries
```

### Pull Request Process
1. Create feature branch from `develop`
2. Implement functionality with tests
3. Update documentation
4. Create PR with descriptive title and description
5. Code review and approval
6. Merge to `develop`
7. Deploy to staging for testing

## 🏗️ Component Architecture

### **CRITICAL: Exclusive shadcn/ui Usage Policy**
This project **MUST** use **ONLY** components, blocks, and elements from **https://ui.shadcn.com**.

#### 🚫 **FORBIDDEN**
- ❌ Creating custom UI components from scratch
- ❌ Using other UI libraries (Material-UI, Ant Design, etc.)
- ❌ Modifying shadcn/ui components directly in `/components/ui/`
- ❌ Implementing custom CSS layouts or designs
- ❌ Copying UI patterns from external sources

#### ✅ **REQUIRED**
- ✅ Use `npx shadcn@latest add [component]` for all UI needs
- ✅ Follow shadcn/ui blocks and patterns exactly
- ✅ Create wrapper components that use shadcn/ui components
- ✅ Reference https://ui.shadcn.com for all design decisions
- ✅ Use dashboard-01 as base for all admin interfaces

### Directory Structure
```
components/
├── admin/
│   ├── DashboardLayout.tsx      # Wrapper using shadcn/ui components
│   ├── BookingTable.tsx         # Built with shadcn/ui Table, Card, etc.
│   ├── BookingForm.tsx          # Built with shadcn/ui Form components
│   └── AnalyticsCards.tsx       # Built with shadcn/ui Card components
├── client/
│   ├── BookingPage.tsx          # Public interface using shadcn/ui
│   └── BookingForm.tsx          # Customer form with shadcn/ui components
├── shared/
│   ├── Layout.tsx               # Layout using shadcn/ui patterns
│   └── StatusBadge.tsx          # Wrapper around shadcn/ui Badge
└── ui/                          # shadcn/ui components (NEVER MODIFY DIRECTLY)
```

### Component Guidelines

#### 1. Adding New Components (MANDATORY PROCESS)
```bash
# ALWAYS use shadcn CLI to add components
npx shadcn@latest add button
npx shadcn@latest add card
npx shadcn@latest add dropdown-menu

# Then create wrapper components
```

#### 2. Wrapper Components (REQUIRED)
```tsx
// ❌ DON'T - Create custom UI components
// components/custom/MyButton.tsx (FORBIDDEN)

// ✅ DO - Create wrapper components using shadcn/ui
// components/admin/BookingButton.tsx
import { Button } from "@/components/ui/button"

interface BookingButtonProps {
  variant: "approve" | "decline" | "cancel"
  onAction: () => void
  disabled?: boolean
}

export function BookingButton({ variant, onAction, disabled }: BookingButtonProps) {
  const variants = {
    approve: "default",
    decline: "destructive",
    cancel: "outline"
  }

  const labels = {
    approve: "Approve",
    decline: "Decline",
    cancel: "Cancel"
  }

  return (
    <Button
      variant={variants[variant]}
      onClick={onAction}
      disabled={disabled}
      size="sm"
    >
      {labels[variant]}
    </Button>
  )
}
```

#### 3. Layout Components (shadcn/ui Patterns Only)
```tsx
// ✅ DO - Use shadcn/ui dashboard-01 pattern
// components/admin/DashboardLayout.tsx
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Build layout using ONLY shadcn/ui components
  // Reference: https://ui.shadcn.com/examples/dashboard
}
```

#### 2. Form Components
```tsx
// components/shared/FormFields.tsx
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { UseFormReturn } from "react-hook-form"

interface FormInputProps {
  form: UseFormReturn<any>
  name: string
  label: string
  placeholder?: string
  type?: string
  required?: boolean
}

export function FormInput({ form, name, label, placeholder, type = "text", required }: FormInputProps) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label} {required && <span className="text-red-500">*</span>}</FormLabel>
          <FormControl>
            <Input
              placeholder={placeholder}
              type={type}
              {...field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
```

#### 3. Layout Components
```tsx
// components/admin/DashboardLayout.tsx
import { MainNav } from "./MainNav"
import { HeaderBar } from "./HeaderBar"

interface DashboardLayoutProps {
  children: React.ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <div className="grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
      <MainNav />
      <div className="flex flex-col">
        <HeaderBar />
        <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
```

## 🎨 Styling Guidelines

### Tailwind CSS Usage
```tsx
// ✅ DO - Use utility classes for styling
<div className="p-6 border rounded-lg bg-card">
  <h2 className="text-xl font-semibold mb-4">Booking Details</h2>
</div>

// ❌ DON'T - Use inline styles or custom CSS
<div style={{ padding: '24px', border: '1px solid #e5e7eb' }}>
```

### Responsive Design
```tsx
// Mobile-first approach
<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
  {/* Cards */}
</div>

// Responsive utilities
<div className="hidden md:block lg:hidden">
  {/* Content shown only on tablets */}
</div>
```

### Dark Mode Support
```tsx
// Use shadcn/ui dark mode classes
<Card className="dark:bg-gray-800 dark:border-gray-700">
  <CardTitle className="dark:text-white">
    Booking Management
  </CardTitle>
</Card>
```

## 🔧 Development Scripts

### Package.json Scripts
```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "type-check": "tsc --noEmit",
    "db:generate": "prisma generate",
    "db:migrate": "prisma migrate dev",
    "db:push": "prisma db push",
    "db:seed": "tsx prisma/seed.ts",
    "db:studio": "prisma studio",
    "test": "jest",
    "test:watch": "jest --watch",
    "test:e2e": "playwright test",
    "email:dev": "react-email dev"
  }
}
```

### Development Commands
```bash
# Start development server
npm run dev

# Database operations
npm run db:generate    # Generate Prisma client
npm run db:migrate     # Run migrations
npm run db:push        # Push schema changes (dev only)
npm run db:seed        # Seed development data
npm run db:studio      # Open Prisma Studio

# Code quality
npm run lint           # ESLint check
npm run type-check     # TypeScript check
npm run test           # Run tests
npm run test:e2e       # E2E tests

# Email development
npm run email:dev      # Email template development
```

## 🧪 Testing Strategy

### Unit Tests
```tsx
// __tests__/lib/booking-calculator.test.ts
import { calculateCapacity } from '@/lib/booking-calculator'

describe('calculateCapacity', () => {
  test('calculates available slots correctly', () => {
    const result = calculateCapacity({
      maxReservations: 20,
      maxPeople: 50,
      currentReservations: 15,
      currentPeople: 35
    })

    expect(result.availableReservations).toBe(5)
    expect(result.availablePeople).toBe(15)
  })
})
```

### Integration Tests
```tsx
// __tests__/api/bookings.test.ts
import { POST } from '@/app/api/bookings/route'

describe('/api/bookings', () => {
  test('creates booking successfully', async () => {
    const request = new Request('http://localhost:3000/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        businessId: 1,
        startTime: '2024-01-01T19:00:00Z',
        peopleCount: 4,
        customerName: 'John Doe',
        customerEmail: 'john@example.com'
      })
    })

    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.success).toBe(true)
    expect(data.bookingId).toBeDefined()
  })
})
```

### E2E Tests
```tsx
// tests/e2e/booking-flow.spec.ts
import { test, expect } from '@playwright/test'

test('complete booking flow', async ({ page }) => {
  // Navigate to booking page
  await page.goto('/')

  // Select date and time
  await page.click('[data-testid="calendar-date"]')
  await page.click('[data-testid="time-slot"]')

  // Fill customer details
  await page.fill('[data-testid="customer-name"]', 'John Doe')
  await page.fill('[data-testid="customer-email"]', 'john@example.com')

  // Submit booking
  await page.click('[data-testid="submit-booking"]')

  // Verify success
  await expect(page.locator('[data-testid="booking-success"]')).toBeVisible()
})
```

## 🐛 Debugging

### VS Code Configuration
```json
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Next.js: debug server-side",
      "type": "node-terminal",
      "request": "launch",
      "command": "npm run dev"
    },
    {
      "name": "Next.js: debug client-side",
      "type": "chrome",
      "request": "launch",
      "url": "http://localhost:3000"
    }
  ]
}
```

### Common Issues

#### 1. Database Connection Issues
```bash
# Check database URL
echo $DATABASE_URL

# Test connection
npx prisma db pull

# Reset database (dev only)
npx prisma migrate reset
```

#### 2. shadcn/ui Component Issues
```bash
# ALWAYS use shadcn CLI to add/fix components
npx shadcn@latest add button card input dropdown-menu

# NEVER modify components in /components/ui/ directly
# ALWAYS create wrapper components instead

# Check if proper shadcn/ui component is being used
npx shadcn@latest list

# For missing components, check https://ui.shadcn.com/docs/components
```

#### 3. Email Issues
```bash
# Test email service
npm run email:dev

# Check environment variables
cat .env.local
```

## 📚 Useful Resources

### Documentation
- [Next.js Documentation](https://nextjs.org/docs)
- [shadcn/ui Documentation](https://ui.shadcn.com)
- [Prisma Documentation](https://www.prisma.io/docs)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)

### Tools & Extensions
- VS Code Extensions:
  - Prisma
  - Tailwind CSS IntelliSense
  - ES7+ React/Redux/React-Native snippets
  - TypeScript Importer
  - Auto Rename Tag

### Browser DevTools
- React Developer Tools
- Redux DevTools (if using state management)
- Prisma Studio for database inspection

---

**Happy coding! 🎉**