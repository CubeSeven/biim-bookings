# Manual Testing Guide

The Biim Bookings application is now running locally at **http://localhost:3000**

## 🚀 Quick Access

- **Main Application**: http://localhost:3000
- **Admin Panel**: http://localhost:3000/admin
- **Health Check**: http://localhost:3000/api/health/postgres
- **API Documentation**: http://localhost:3000/api/health

## 🧪 Testing Checklist

### 1. Basic Application Functionality

#### ✅ Homepage Access
- Visit: http://localhost:3000
- Verify page loads without errors
- Check navigation menu works
- Test responsive design (mobile/desktop)

#### ✅ User Authentication
- **Registration**: http://localhost:3000/register
  - Test user registration flow
  - Verify email validation
  - Check password requirements
  
- **Login**: http://localhost:3000/login
  - Test login with valid credentials
  - Test login with invalid credentials
  - Verify session management

#### ✅ Admin Panel
- Visit: http://localhost:3000/admin
- Test admin dashboard functionality
- Verify business management
- Test booking management
- Check settings pages

### 2. Core Business Features

#### ✅ Business Management
- Create a new business
- Edit business details
- Configure business settings
- Test business hours setup
- Verify capacity settings

#### ✅ Booking System
- Create a new booking
- Test availability checking
- Verify booking confirmation
- Test booking modification
- Check cancellation flow

#### ✅ Customer Management
- Test customer search
- Verify customer details
- Test customer communication
- Check booking history

### 3. Database Operations

#### ✅ Health Check
- Visit: http://localhost:3000/api/health/postgres
- Verify response shows "healthy" status
- Check database connection metrics
- Monitor performance indicators

#### ✅ Database Connectivity
```bash
# Test database health
curl http://localhost:3000/api/health/postgres

# Test database connection
curl -X POST http://localhost:3000/api/health/postgres \
  -H 'Content-Type: application/json' \
  -d '{"action":"test-connection"}'
```

### 4. Email Functionality

#### ✅ Email Notifications
- Test booking confirmation emails
- Verify owner notifications
- Test reminder emails
- Check email templates

#### ✅ Email Service Integration
- Verify Resend API integration
- Test email delivery
- Check email logging

### 5. API Endpoints

#### ✅ Public APIs
- **Business List**: http://localhost:3000/api/public/businesses
- **Business Details**: http://localhost:3000/api/public/business/[id]
- **Availability Check**: http://localhost:3000/api/public/availability/[businessId]
- **Booking Creation**: http://localhost:3000/api/public/bookings

#### ✅ Admin APIs
- **Business Management**: http://localhost:3000/api/business
- **Booking Management**: http://localhost:3000/api/bookings
- **User Management**: http://localhost:3000/api/admin/profile

## 🔍 Testing Data

### Sample Test Data

You can use these sample credentials for testing:

#### Test Business
- **Name**: Test Restaurant
- **Type**: RESTAURANT
- **Email**: test@restaurant.com
- **Phone**: +1-555-0123
- **Hours**: 9:00 AM - 10:00 PM
- **Capacity**: 50 people, 20 reservations

#### Test Booking
- **Customer**: John Doe
- **Email**: john.doe@test.com
- **Phone**: +1-555-0456
- **Party Size**: 4 people
- **Date**: Tomorrow
- **Time**: 7:00 PM

## 🐛 Troubleshooting

### Common Issues

#### Database Connection Issues
```bash
# Check database status
curl http://localhost:3000/api/health/postgres

# Restart development server
npm run dev
```

#### Port Conflicts
```bash
# Check what's running on port 3000
lsof -i :3000

# Kill process if needed
kill -9 <PID>
```

#### Cache Issues
```bash
# Clear Next.js cache
rm -rf .next

# Restart server
npm run dev
```

## 📊 Performance Testing

### Load Testing
```bash
# Install artillery for load testing
npm install -g artillery

# Run load test
artillery run load-test-config.yml
```

### Database Performance
```bash
# Monitor database queries
curl http://localhost:3000/api/health/postgres

# Check response times
curl -w "@curl-format.txt" -o /dev/null -s http://localhost:3000/api/public/businesses
```

## 📱 Mobile Testing

### Responsive Design
- Test on mobile devices
- Verify touch interactions
- Check mobile navigation
- Test mobile booking flow

### Browser Compatibility
- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## 🔧 Development Tools

### Database Studio
```bash
# Open Prisma Studio
npm run db:studio
# Access at: http://localhost:5555
```

### Code Quality
```bash
# Type checking
npm run type-check

# Linting
npm run lint

# Build test
npm run build
```

## 📋 Testing Report Template

### Test Results
- [ ] Homepage loads correctly
- [ ] User registration works
- [ ] User login functions
- [ ] Admin panel accessible
- [ ] Business creation works
- [ ] Booking system functional
- [ ] Email notifications sent
- [ ] Health endpoint responding
- [ ] Mobile responsive design
- [ ] Database operations working

### Issues Found
1. **Issue Description**: 
   - **Steps to Reproduce**: 
   - **Expected Behavior**: 
   - **Actual Behavior**: 
   - **Severity**: 

## 🎯 Success Criteria

The application is considered fully functional when:

✅ **All core features work** without errors
✅ **Database operations** complete successfully  
✅ **Email notifications** are sent and received
✅ **Health monitoring** reports optimal status
✅ **Mobile experience** is fully functional
✅ **Performance** meets expected standards

## 📞 Support

If you encounter issues during testing:

1. **Check the console** for JavaScript errors
2. **Review network tab** for API failures
3. **Verify database** health endpoint
4. **Check server logs** in terminal
5. **Consult documentation** in `/docs` folder

## 🚀 Next Steps

After successful testing:

1. **Prepare for migration** to PostgreSQL
2. **Set up staging environment** 
3. **Execute production migration**
4. **Monitor performance** in production

---

**Happy Testing! 🎉**

The application is ready for comprehensive manual testing. Please report any issues found during testing.