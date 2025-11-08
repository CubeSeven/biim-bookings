const { PrismaClient } = require('@prisma/client');

// Create a new Prisma client
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
});

async function verifyEmail() {
  try {
    const result = await prisma.user.update({
      where: { email: 'testuser2@example.com' },
      data: { 
        emailVerified: true,
        emailVerifiedAt: new Date()
      }
    });
    
    console.log('Email verified successfully:', result);
  } catch (error) {
    console.error('Error verifying email:', error);
  } finally {
    await prisma.$disconnect();
  }
}

verifyEmail();