# Testing and Quality Assurance

This document covers the comprehensive testing strategy for Biim Bookings.

## Table of Contents

1. [Testing Philosophy](#testing-philosophy)
2. [Testing Stack](#testing-stack)
3. [Local Development Testing](#local-development-testing)
4. [Automated Testing](#automated-testing)
5. [End-to-End Testing](#end-to-end-testing)
6. [Performance Testing](#performance-testing)
7. [Security Testing](#security-testing)
8. [Continuous Integration](#continuous-integration)
9. [Test Coverage](#test-coverage)
10. [Debugging Tests](#debugging-tests)

## Testing Philosophy

We follow the **Testing Pyramid** approach:

```
    E2E Tests (5%)
        ▲
   Integration Tests (15%)
        ▲
   Unit Tests (80%)
```

### Principles:
- **Fast feedback:** Unit tests should run in < 100ms
- **Reliable:** Tests should be deterministic and flake-free
- **Comprehensive:** Test happy paths, edge cases, and error conditions
- **Maintainable:** Tests should be easy to read and modify

## Testing Stack

### Unit Testing
- **Framework:** Jest + React Testing Library
- **Mocking:** Jest Mock Functions + MSW
- **Assertions:** Jest + Testing Library Matchers
- **Coverage:** Jest Coverage + Istanbul

### Integration Testing
- **API Testing:** Supertest
- **Database Testing:** Prisma Test Client
- **Authentication:** NextAuth.js Test Utils

### End-to-End Testing
- **Framework:** Playwright
- **Browsers:** Chrome, Firefox, Safari, Mobile
- **Reporting:** HTML Reports + Screenshots

## Local Development Testing

### Setup

```bash
# Install dependencies
npm install

# Setup test database
export DATABASE_URL="postgresql://test:test@localhost:5432/biim_bookings_test"
npm run db:migrate
npm run db:seed

# Run tests
npm test
```

### Running Tests

```bash
# Run all tests
npm test

# Watch mode (development)
npm run test:watch

# Coverage report
npm run test:coverage

# Specific test file
npm test -- BookingAPI.test.ts

# Pattern matching
npm test -- --testPathPattern=auth
```

### Debugging Tests

```bash
# Run tests in debug mode
node --inspect-brk node_modules/.bin/jest --runInBand

# VS Code integration
# Add to .vscode/launch.json:
{
  "type": "node",
  "request": "launch",
  "name": "Jest Debug",
  "program": "${workspaceFolder}/node_modules/.bin/jest",
  "args": ["--runInBand", "--no-cache"],
  "console": "integratedTerminal",
  "internalConsoleOptions": "neverOpen"
}
```

## Automated Testing

### Unit Tests Structure

```
__tests__/
├── lib/
│   ├── db.test.ts
│   ├── validations.test.ts
│   └── analytics-service.test.ts
├── app/api/
│   ├── auth/
│   │   └── register.test.ts
│   └── bookings.test.ts
└── components/
    ├── ui/
    │   ├── Button.test.tsx
    │   └── Input.test.tsx
    └── admin/
        └── DashboardLayout.test.tsx
```

### Test Writing Guidelines

1. **Arrange, Act, Assert Pattern:**
   ```typescript
   test('should create booking successfully', async () => {
     // Arrange
     const bookingData = { /* test data */ }

     // Act
     const result = await createBooking(bookingData)

     // Assert
     expect(result).toBeDefined()
     expect(result.status).toBe('PENDING')
   })
   ```

2. **Use Descriptive Test Names:**
   ```typescript
   test('should reject bookings with invalid email format', async () => {
     // Clear what the test does
   })
   ```

3. **Test Data Factories:**
   ```typescript
   // test-utils/factories.ts
   export const createTestBooking = (overrides = {}) => ({
     customerName: 'John Doe',
     customerEmail: 'john@example.com',
     peopleCount: 4,
     ...overrides
   })
   ```

### Mocking Strategy

```typescript
// jest.setup.js
jest.mock('next-auth', () => ({
  useSession: () => ({
    data: { user: { id: '1', email: 'test@example.com' } },
    status: 'authenticated'
  })
}))

// Test-specific mocks
jest.mock('@/lib/email-sender', () => ({
  EmailSender: {
    sendEmail: jest.fn().mockResolvedValue(true)
  }
}))
```

## End-to-End Testing

### Running E2E Tests

```bash
# Install Playwright browsers
npm run test:e2e:install

# Run all E2E tests
npm run test:e2e

# Run with UI (for debugging)
npm run test:e2e:ui

# Debug mode
npm run test:e2e:debug

# Run specific test
npm run test:e2e -- tests/auth.spec.ts
```

### E2E Test Structure

```typescript
test.describe('User Authentication', () => {
  test.beforeEach(async ({ page }) => {
    // Clean up test data
    await page.context().clearCookies()
  })

  test('should register new user', async ({ page }) => {
    await page.goto('/register')

    // Fill registration form
    await page.fill('[data-testid="name-input"]', 'Test User')
    await page.fill('[data-testid="email-input"]', 'test@example.com')

    // Submit form
    await page.click('[data-testid="register-button"]')

    // Verify success
    await expect(page).toHaveURL('/admin')
  })
})
```

### Best Practices

1. **Use data-testid attributes** for reliable element selection
2. **Wait for elements** using Playwright's auto-waiting
3. **Avoid fixed timeouts** - use conditional waits
4. **Clean up test data** after each test
5. **Test across multiple viewports** and devices

## Performance Testing

### Lighthouse CI

```bash
# Install LHCI
npm install -g @lhci/cli@0.12.x

# Run Lighthouse tests
lhci autorun

# View results
open .lighthouseci/results.html
```

### Load Testing

```bash
# Using artillery (example)
artillery run load-test-config.yml

# Configuration (load-test-config.yml)
config:
  target: 'https://yourdomain.com'
  phases:
    - duration: 60
      arrivalRate: 10
scenarios:
  - name: "Load homepage"
    requests:
      - get("/")
```

## Security Testing

### Automated Security Scans

```bash
# npm audit for dependencies
npm audit

# OWASP ZAP integration
docker run -t owasp/zap2docker-stable zap-baseline.py -t http://localhost:3000

# SAST with Semgrep
semgrep --config=auto .
```

### Security Test Cases

1. **Authentication:**
   - SQL injection in login forms
   - Session fixation
   - Logout functionality

2. **Authorization:**
   - Access control bypasses
   - Privilege escalation
   - Resource ownership

3. **Input Validation:**
   - XSS vulnerabilities
   - CSRF protection
   - File upload security

## Continuous Integration

### GitHub Actions Workflow

The CI pipeline (`/.github/workflows/ci.yml`) includes:

1. **Lint and Format Check**
2. **TypeScript Compilation**
3. **Unit Tests with Coverage**
4. **E2E Tests**
5. **Security Scanning**
6. **Build Verification**
7. **Deployment to Staging/Production**

### Quality Gates

- **No failing tests** allowed
- **Minimum 70% test coverage**
- **No high-severity security issues**
- **Performance score > 80** (Lighthouse)

## Test Coverage

### Coverage Requirements

```javascript
// jest.config.js
coverageThreshold: {
  global: {
    branches: 70,
    functions: 70,
    lines: 70,
    statements: 70,
  },
  // Per-file thresholds
  './app/api/': {
    branches: 80,
    functions: 80,
    lines: 80,
    statements: 80,
  },
}
```

### Coverage Reports

```bash
# Generate coverage report
npm run test:coverage

# View detailed HTML report
open coverage/lcov-report/index.html

# Upload to Codecov (automated in CI)
codecov
```

### Improving Coverage

1. **Identify uncovered lines:**
   ```bash
   npm run test:coverage -- --coverageReporters=text
   ```

2. **Add tests for critical paths first**
3. **Focus on error handling code**
4. **Test edge cases and boundaries**

## Debugging Tests

### Common Issues

1. **Flaky Tests:**
   - Use `await expect(element).toBeVisible()` instead of timeouts
   - Ensure test isolation
   - Check for race conditions

2. **Mock Issues:**
   ```typescript
   // Clear mocks between tests
   afterEach(() => {
     jest.clearAllMocks()
   })
   ```

3. **Async Test Issues:**
   ```typescript
   // Use proper async/await
   test('async test', async () => {
     const result = await asyncFunction()
     expect(result).toBeDefined()
   })
   ```

### Debug Tools

1. **VS Code Jest Extension**
2. **Playwright Inspector**
3. **Chrome DevTools**
4. **Console.log debugging**

## Test Data Management

### Test Database

```typescript
// test-setup.ts
export const setupTestDatabase = async () => {
  const testDb = new PrismaClient({
    datasources: {
      db: {
        url: process.env.TEST_DATABASE_URL
      }
    }
  })

  await testDb.$connect()
  return testDb
}

export const cleanupTestDatabase = async (testDb: PrismaClient) => {
  await testDb.booking.deleteMany()
  await testDb.business.deleteMany()
  await testDb.user.deleteMany()
  await testDb.$disconnect()
}
```

### Fixtures

```typescript
// fixtures/user.ts
export const testUser = {
  name: 'Test User',
  email: 'test@example.com',
  role: 'BUSINESS_OWNER',
}

// fixtures/business.ts
export const testBusiness = {
  name: 'Test Restaurant',
  businessType: 'RESTAURANT',
  isActive: true,
}
```

## Troubleshooting

### Common Test Issues

1. **"Cannot find module" errors:**
   - Check jest.moduleNameMapping
   - Verify tsconfig.json paths
   - Restart Jest with --no-cache

2. **Timeout errors:**
   - Increase test timeout
   - Check for infinite loops
   - Review async handling

3. **Memory issues:**
   - Use --runInBand for Jest
   - Limit concurrent tests
   - Check for memory leaks

### Getting Help

1. **Review test output** for specific error messages
2. **Check browser console** for client-side errors
3. **Use debug mode** to step through tests
4. **Consult documentation** for testing tools
5. **Review similar test files** for patterns

---

**Last Updated:** January 2025
**Maintainers:** Biim Bookings Development Team