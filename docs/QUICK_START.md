# 🚀 Quick Start Guide

Get Biim Bookings up and running in under 30 minutes. This guide covers the essential setup for development and deployment.

## 📋 Prerequisites

### Required
- **Node.js** 18.17.0 or later
- **npm** 9.6.0 or later
- **Git** for version control
- **PostgreSQL** database (local or cloud)

### Recommended
- **Vercel CLI** for deployment
- **VS Code** with recommended extensions
- **GitHub** account for code hosting

## 🛠️ Step 1: Project Setup

### Clone Repository
```bash
# If using git clone
git clone <your-repository-url>
cd biim-bookings

# Or create new project
npx create-next-app@latest biim-bookings --typescript --tailwind --eslint --app
cd biim-bookings
```

### Install Dependencies
```bash
# Install all dependencies
npm install

# Verify installation
npm run type-check
```

### Environment Setup
```bash
# Copy environment template
cp .env.example .env.local

# Edit environment variables
# See Environment Configuration section below
```

## 🗄️ Step 2: Database Setup

### Option A: Local PostgreSQL (Development)
```bash
# Install PostgreSQL
# macOS: brew install postgresql
# Ubuntu: sudo apt-get install postgresql postgresql-contrib
# Windows: Download from postgresql.org

# Create database
createdb biim_bookings

# Update .env.local
DATABASE_URL="postgresql://username:password@localhost:5432/biim_bookings"
```

### Option B: Vercel Postgres (Recommended)
```bash
# Install Vercel CLI
npm i -g vercel@latest

# Create Postgres database
vercel postgres create

# Add to environment variables
vercel env add DATABASE_URL
```

### Option C: Supabase
```bash
# Create account at supabase.com
# Create new project
# Get connection string from Settings > Database
# Add to .env.local
```

### Initialize Database
```bash
# Generate Prisma client
npx prisma generate

# Run migrations
npx prisma migrate dev --name init

# Seed development data
npx prisma db seed
```

## 🔧 Step 3: shadcn/ui Setup (CRITICAL)

### **IMPORTANT: Exclusive shadcn/ui Usage**
This project **MUST** use **ONLY** components from **https://ui.shadcn.com**. No other UI libraries allowed.

### Initialize shadcn/ui
```bash
# Initialize shadcn/ui
npx shadcn@latest init

# Install required components using CLI ONLY
npx shadcn@latest add card button input form select table badge dropdown-menu tabs navigation-menu avatar calendar popover

# Additional components
npx shadcn@latest add dialog alert sheet progress separator textarea label checkbox radio-group

# For ANY new UI needs, ALWAYS use:
npx shadcn@latest add [component-name]
```

### Component Usage Rules
```bash
# ✅ DO - Always add components with shadcn CLI
npx shadcn@latest add button

# ✅ DO - Create wrapper components
# components/admin/BookingButton.tsx using shadcn/ui Button

# ❌ DON'T - Create custom UI components
# ❌ DON'T - Modify files in /components/ui/ directly
# ❌ DON'T - Use other UI libraries
```

### Verify Installation
```bash
# Start development server
npm run dev

# Open http://localhost:3000/admin
# You should see the dashboard with shadcn/ui components
```

## 📧 Step 4: Email Service Setup

### Option A: Resend (Recommended)
```bash
# Create account at resend.com
# Get API key from dashboard

# Add to .env.local
RESEND_API_KEY=re_your_api_key_here
EMAIL_FROM=bookings@yourdomain.com

# Test email service
curl -X POST https://api.resend.com/emails \
  -H "Authorization: Bearer $RESEND_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "from": "onboarding@resend.dev",
    "to": ["test@example.com"],
    "subject": "Test Email",
    "html": "<p>Test email from Biim Bookings</p>"
  }'
```

### Option B: SendGrid
```bash
# Create account at sendgrid.com
# Get API key from dashboard

# Add to .env.local
SENDGRID_API_KEY=SG.your_api_key_here
EMAIL_FROM=bookings@yourdomain.com
```

## 🔐 Step 5: Authentication Setup

### Google OAuth (Optional)
```bash
# Go to Google Cloud Console
# Create new project
# Enable Google+ API
# Create OAuth 2.0 credentials
# Add redirect URI: http://localhost:3000/api/auth/callback/google

# Add to .env.local
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

### GitHub OAuth (Optional)
```bash
# Go to GitHub Settings > Developer settings > OAuth Apps
# Create new OAuth App
# Set Authorization callback URL: http://localhost:3000/api/auth/callback/github

# Add to .env.local
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
```

## 🚀 Step 6: Start Development

### Development Server
```bash
# Start Next.js development server
npm run dev

# Open browser
# http://localhost:3000
```

### Database Studio
```bash
# Open Prisma Studio
npm run db:studio

# Open http://localhost:5555
# View and edit database data
```

### Email Template Development
```bash
# Start email development server
npm run email:dev

# Open http://localhost:3001
# Design and test email templates
```

## 📁 Step 7: Project Structure

After setup, your project structure should look like:

```
biim-bookings/
├── components/
│   ├── admin/          # Admin dashboard components
│   ├── client/         # Public booking interface
│   ├── shared/         # Reusable components
│   └── ui/             # shadcn/ui components
├── lib/
│   ├── db/             # Prisma setup
│   ├── email/          # Email utilities
│   ├── validations/    # Zod schemas
│   └── utils/          # Helper functions
├── app/
│   ├── admin/          # Protected admin routes
│   ├── api/            # Backend endpoints
│   ├── (booking)/      # Public booking pages
│   └── globals.css     # Global styles
├── prisma/
│   ├── schema.prisma   # Database schema
│   ├── seed.ts         # Seed data
│   └── migrations/     # Database migrations
├── docs/               # Documentation
├── public/             # Static assets
└── vercel.json         # Vercel configuration
```

## 🧪 Step 8: Testing Setup

### Run Tests
```bash
# Run all tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run E2E tests
npm run test:e2e
```

### Test Database
```bash
# Reset test database
npx prisma migrate reset --skip-seed

# Seed test data
npm run db:seed
```

## 📦 Step 9: Build for Production

### Build Check
```bash
# Type check
npm run type-check

# Lint code
npm run lint

# Build project
npm run build

# Analyze bundle size (optional)
npm run build:analyze
```

### Local Production Test
```bash
# Start production server
npm start

# Open http://localhost:3000
```

## 🌍 Step 10: Vercel Deployment

### Install Vercel CLI
```bash
npm i -g vercel@latest
```

### Deploy to Vercel
```bash
# Login to Vercel
vercel login

# Link project
vercel link

# Deploy to preview
vercel

# Deploy to production
vercel --prod
```

### Configure Environment Variables
```bash
# Set production environment variables
vercel env add NEXTAUTH_SECRET production
vercel env add DATABASE_URL production
vercel env add RESEND_API_KEY production
vercel env add CRON_SECRET production
```

## 🔍 Troubleshooting

### Common Issues

#### Database Connection Errors
```bash
# Check database URL
echo $DATABASE_URL

# Test connection
npx prisma db pull

# Reset database
npx prisma migrate reset
```

#### shadcn/ui Issues (CRITICAL)
```bash
# ALWAYS use shadcn CLI to add/fix components
npx shadcn@latest add button card input dropdown-menu

# NEVER modify components in /components/ui/ directly
# ALWAYS create wrapper components instead

# Check if proper shadcn/ui component is being used
npx shadcn@latest list

# For missing components, check https://ui.shadcn.com/docs/components
# NEVER create custom UI components

# Clear Next.js cache if components don't appear
rm -rf .next
npm run dev
```

#### Email Service Issues
```bash
# Test API key
curl -X POST https://api.resend.com/emails \
  -H "Authorization: Bearer $RESEND_API_KEY" \
  -H "Content-Type: application/json"

# Check environment variables
cat .env.local
```

#### Build Errors
```bash
# Clear Next.js cache
rm -rf .next

# Clear npm cache
npm cache clean --force

# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

### Getting Help

1. **Documentation**: Check `/docs` folder
2. **Issues**: Search GitHub issues
3. **Community**: Join Discord/Slack channels
4. **Support**: Contact development team

## 🎯 Next Steps

1. **Complete Setup**: Follow this guide completely
2. **Read Documentation**: Check `/docs/DEVELOPMENT_GUIDE.md`
3. **Review Schema**: See `/docs/DATABASE_SCHEMA.md`
4. **Start Development**: Begin with Phase 1 tasks
5. **Test Application**: Verify all features work
6. **Deploy to Production**: Follow deployment guide

## 📞 Support

If you encounter any issues during setup:

1. Check the troubleshooting section above
2. Review the complete documentation in `/docs`
3. Create an issue in the project repository
4. Contact the development team

---

**Welcome to Biim Bookings! 🎉 You're all set up and ready to build!**