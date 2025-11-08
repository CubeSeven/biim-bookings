# 🎨 UI Component Guidelines - shadcn/ui EXCLUSIVE USAGE

## **🚨 CRITICAL: MANDATORY shadcn/ui EXCLUSIVE POLICY**

This project **MUST** use **ONLY** components, blocks, and elements from **https://ui.shadcn.com**. This is not optional - it is a strict requirement.

---

## ✅ **WHAT YOU MUST DO**

### 1. **ALWAYS** Use shadcn/ui CLI
```bash
# For ANY UI component needed, ALWAYS use:
npx shadcn@latest add [component-name]

# Examples:
npx shadcn@latest add button
npx shadcn@latest add card
npx shadcn@latest add dropdown-menu
npx shadcn@latest add table
npx shadcn@latest add dialog
```

### 2. **ALWAYS** Create Wrapper Components
```tsx
// ✅ CORRECT - Create wrapper components
// components/admin/BookingCard.tsx
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

interface BookingCardProps {
  booking: Booking
  onApprove: () => void
  onDecline: () => void
}

export function BookingCard({ booking, onApprove, onDecline }: BookingCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{booking.customerName}</CardTitle>
      </CardHeader>
      <CardContent>
        <Badge variant={booking.status === 'confirmed' ? 'default' : 'secondary'}>
          {booking.status}
        </Badge>
        <div className="flex gap-2 mt-4">
          <Button onClick={onApprove}>Approve</Button>
          <Button variant="destructive" onClick={onDecline}>Decline</Button>
        </div>
      </CardContent>
    </Card>
  )
}
```

### 3. **ALWAYS** Reference shadcn/ui Documentation
- **Components**: https://ui.shadcn.com/docs/components
- **Blocks**: https://ui.shadcn.com/blocks
- **Examples**: https://ui.shadcn.com/examples
- **Themes**: https://ui.shadcn.com/themes

### 4. **ALWAYS** Use shadcn/ui Patterns
```tsx
// ✅ CORRECT - Use dashboard-01 pattern for admin interfaces
// Reference: https://ui.shadcn.com/examples/dashboard

// ✅ CORRECT - Use shadcn/ui form patterns
// Reference: https://ui.shadcn.com/docs/components/form

// ✅ CORRECT - Use shadcn/ui data table patterns
// Reference: https://ui.shadcn.com/docs/components/data-table
```

---

## ❌ **WHAT YOU MUST NEVER DO**

### 1. **NEVER** Create Custom UI Components
```tsx
// ❌ FORBIDDEN - Custom button component
// components/ui/CustomButton.tsx (DO NOT CREATE)

// ❌ FORBIDDEN - Custom card component
// components/ui/MyCard.tsx (DO NOT CREATE)

// ❌ FORBIDDEN - Custom layout component
// components/ui/SpecialLayout.tsx (DO NOT CREATE)
```

### 2. **NEVER** Use Other UI Libraries
```bash
# ❌ FORBIDDEN - Do NOT install these:
npm install @mui/material          # Material-UI
npm install antd                  # Ant Design
npm install chakra-ui             # Chakra UI
npm install @mantine/core         # Mantine
npm install react-bootstrap       # React Bootstrap
```

### 3. **NEVER** Modify shadcn/ui Components Directly
```bash
# ❌ FORBIDDEN - Do NOT edit files in /components/ui/
# components/ui/button.tsx (NEVER MODIFY)
# components/ui/card.tsx (NEVER MODIFY)
# components/ui/dialog.tsx (NEVER MODIFY)
```

### 4. **NEVER** Write Custom CSS for Components
```css
/* ❌ FORBIDDEN - Custom CSS for UI components */
.custom-button {
  background: blue;
  padding: 10px;
}

/* ❌ FORBIDDEN - Custom layouts */
.dashboard-layout {
  display: grid;
  grid-template-columns: 250px 1fr;
}
```

---

## 🔄 **WORKFLOW: WHEN YOU NEED A UI COMPONENT**

### Step 1: Check shadcn/ui Documentation
```bash
# Go to https://ui.shadcn.com/docs/components
# Search for the component you need
```

### Step 2: Install with CLI
```bash
# Always use the shadcn CLI
npx shadcn@latest add [component-name]
```

### Step 3: Create Wrapper Component
```tsx
// Create wrapper in appropriate directory:
// components/admin/ for admin features
// components/client/ for public features
// components/shared/ for reusable features

import { Component } from "@/components/ui/component"

export function WrapperComponent(props) {
  return (
    <Component {...props}>
      {/* Your custom logic and content */}
    </Component>
  )
}
```

### Step 4: Use in Your Application
```tsx
import { WrapperComponent } from "@/components/admin/WrapperComponent"

export function MyPage() {
  return (
    <div>
      <WrapperComponent prop="value" />
    </div>
  )
}
```

---

## 📋 **CHECKLIST: BEFORE CREATING UI**

- [ ] Have I checked https://ui.shadcn.com/docs/components?
- [ ] Have I searched for the component on https://ui.shadcn.com?
- [ ] Have I used `npx shadcn@latest add [component]`?
- [ ] Am I creating a wrapper component (not a custom UI)?
- [ ] Am I importing from `@/components/ui/`?
- [ ] Am I following shadcn/ui patterns and examples?

---

## 🎯 **EXAMPLES: CORRECT IMPLEMENTATIONS**

### Dashboard Layout
```tsx
// ✅ CORRECT - Using shadcn/ui dashboard pattern
// Reference: https://ui.shadcn.com/examples/dashboard
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

export function DashboardLayout() {
  return (
    <div className="flex min-h-screen">
      <aside className="w-64 border-r">
        {/* Use shadcn/ui navigation components */}
      </aside>
      <main className="flex-1">
        <Card>
          <CardHeader>
            <CardTitle>Dashboard</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Dashboard content using shadcn/ui components */}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
```

### Form Component
```tsx
// ✅ CORRECT - Using shadcn/ui form pattern
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

export function BookingForm() {
  return (
    <Form>
      <FormField>
        <FormItem>
          <FormLabel>Customer Name</FormLabel>
          <FormControl>
            <Input placeholder="Enter customer name" />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
      <Button type="submit">Submit</Button>
    </Form>
  )
}
```

---

## 🚨 **ENFORCEMENT**

### Code Review Checklist
- Does this component use only shadcn/ui components?
- Are all imports from `@/components/ui/`?
- Is this a wrapper component, not custom UI?
- Does it follow shadcn/ui patterns?

### Automatic Verification
```bash
# List all installed shadcn/ui components
npx shadcn@latest list

# Verify only shadcn/ui components are used
grep -r "from.*components/ui" components/
```

---

## 📞 **GETTING HELP**

1. **Primary Resource**: https://ui.shadcn.com
2. **Components**: https://ui.shadcn.com/docs/components
3. **Examples**: https://ui.shadcn.com/examples
4. **Blocks**: https://ui.shadcn.com/blocks
5. **GitHub Issues**: https://github.com/shadcn/ui/issues

---

## ⚖️ **WHY THIS POLICY EXISTS**

1. **Consistency**: Uniform design system across the application
2. **Accessibility**: All components are fully accessible out of the box
3. **Maintainability**: Single source of truth for UI components
4. **Performance**: Optimized components with minimal bundle size
5. **Quality**: Battle-tested components used by thousands of projects
6. **Developer Experience**: Excellent TypeScript support and documentation

---

**🎉 REMEMBER: shadcn/ui ONLY! No exceptions, no workarounds, no custom UI components.**

If you need a UI component that doesn't exist in shadcn/ui:
1. Check if you can achieve it with existing components
2. Request it on the shadcn/ui GitHub issues
3. Create a wrapper that combines existing components
4. **NEVER** create a custom UI component from scratch

---

*Last updated: 2025-10-25*